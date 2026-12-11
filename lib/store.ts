import postgres from "postgres";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

type Row = { body: string; rev: number };
type Edit<T> = (row: Row | undefined, save: (body: string | null) => void) => T;
type Storage = {
  read: (id: string) => Promise<Row | undefined>;
  insert: (id: string, body: string) => Promise<boolean>;
  change: <T>(id: string, edit: Edit<T>) => Promise<T>;
  hit: (key: string, slot: number) => Promise<number>;
};
const tables = [
  "CREATE TABLE IF NOT EXISTS gl_groups(id TEXT PRIMARY KEY,body TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 1)",
  "CREATE TABLE IF NOT EXISTS gl_limits(keyhash TEXT PRIMARY KEY,slot BIGINT NOT NULL,hits INTEGER NOT NULL)",
];
async function openStore(): Promise<Storage> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const sql = postgres(url, {
      max: 3,
      idle_timeout: 15,
      connect_timeout: 8,
      prepare: false,
      onnotice: () => {},
    });
    await sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(73296714)`;
      for (const statement of tables) await tx.unsafe(statement);
      await tx`REVOKE ALL ON gl_groups,gl_limits FROM PUBLIC`;
      // Supabase projects may grant API roles access to new tables by default.
      for (const role of ["anon", "authenticated"]) {
        if ((await tx`SELECT 1 FROM pg_roles WHERE rolname=${role}`).length)
          await tx`REVOKE ALL ON gl_groups,gl_limits FROM ${tx(role)}`;
      }
      await tx`ALTER TABLE gl_groups ENABLE ROW LEVEL SECURITY`;
      await tx`ALTER TABLE gl_limits ENABLE ROW LEVEL SECURITY`;
    });
    return {
      async read(id) {
        return (
          await sql<Row[]>`SELECT body,rev FROM gl_groups WHERE id=${id}`
        )[0];
      },
      async insert(id, body) {
        return (
          (
            await sql`INSERT INTO gl_groups(id,body) VALUES(${id},${body}) ON CONFLICT DO NOTHING`
          ).count === 1
        );
      },
      async change<T>(id: string, edit: Edit<T>): Promise<T> {
        const committed = await sql.begin(async (tx) => {
          const [row] = await tx<
            Row[]
          >`SELECT body,rev FROM gl_groups WHERE id=${id} FOR UPDATE`;
          let updated: string | null | undefined;
          const result = edit(row, (body) => {
            updated = body;
          });
          if (updated === null) await tx`DELETE FROM gl_groups WHERE id=${id}`;
          else if (updated !== undefined)
            await tx`UPDATE gl_groups SET body=${updated},rev=rev+1 WHERE id=${id}`;
          return { result };
        });
        return committed.result;
      },
      async hit(key, slot) {
        if (Math.random() < 0.015)
          await sql`DELETE FROM gl_limits WHERE slot<${slot - 2}`;
        return (
          await sql`INSERT INTO gl_limits VALUES(${key},${slot},1) ON CONFLICT(keyhash) DO UPDATE SET hits=gl_limits.hits+1 RETURNING hits`
        )[0].hits;
      },
    };
  }
  if (
    process.env.VERCEL ||
    (process.env.NODE_ENV === "production" &&
      process.env.GROUPLORE_LOCAL !== "1")
  )
    throw Error("Missing PostgreSQL connection");
  const { DatabaseSync } = process.getBuiltinModule(
    "node:sqlite",
  ) as typeof import("node:sqlite");
  const folder = process.env.GROUPLORE_DATA || join(process.cwd(), ".data");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db: DatabaseSync = new DatabaseSync(join(folder, "groups.db"));
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
  for (const statement of tables) db.exec(statement);
  return {
    async read(id) {
      return db.prepare("SELECT body,rev FROM gl_groups WHERE id=?").get(id) as
        Row | undefined;
    },
    async insert(id, body) {
      return (
        db
          .prepare("INSERT OR IGNORE INTO gl_groups(id,body) VALUES(?,?)")
          .run(id, body).changes === 1
      );
    },
    async change<T>(id: string, edit: Edit<T>) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const row = db
          .prepare("SELECT body,rev FROM gl_groups WHERE id=?")
          .get(id) as Row | undefined;
        const result = edit(row, (body) => {
          if (body === null)
            db.prepare("DELETE FROM gl_groups WHERE id=?").run(id);
          else
            db.prepare("UPDATE gl_groups SET body=?,rev=rev+1 WHERE id=?").run(
              body,
              id,
            );
        });
        db.exec("COMMIT");
        return result;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    async hit(key, slot) {
      if (Math.random() < 0.015)
        db.prepare("DELETE FROM gl_limits WHERE slot<?").run(slot - 2);
      return Number(
        db
          .prepare(
            "INSERT INTO gl_limits VALUES(?,?,1) ON CONFLICT(keyhash) DO UPDATE SET hits=hits+1 RETURNING hits",
          )
          .get(key, slot)?.hits,
      );
    },
  };
}
const pool = globalThis as typeof globalThis & { glStore?: Promise<Storage> };
export function store() {
  return (pool.glStore ??= openStore().catch((error) => {
    delete pool.glStore;
    throw error;
  }));
}
