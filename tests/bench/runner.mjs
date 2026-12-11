import EmbeddedPostgres from "embedded-postgres";
import { mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { seed, measure } from "../capacity.mjs";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
const user = "gl_bench",
  password = randomBytes(24).toString("hex");
const pg = new EmbeddedPostgres({
  databaseDir: mkdtempSync(resolve(tmpdir(), "plot-twist-pg-")),
  user,
  password,
  port: 55439,
  persistent: false,
  authMethod: "scram-sha-256",
  autoRehydrateSymlinks: true,
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: () => {},
  onError: () => {},
});
await pg.initialise();
await pg.start();
await pg.createDatabase("grouplore_capacity");
const db = pg.getPgClient("grouplore_capacity");
await db.connect();
const env = {
  ...process.env,
  DATABASE_URL:
    "postgres://" +
    user +
    ":" +
    password +
    "@127.0.0.1:55439/grouplore_capacity",
  GROUPLORE_LOCAL: "1",
  NODE_ENV: "production",
};
delete env.VERCEL;
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3197",
  ],
  { stdio: ["ignore", "pipe", "pipe"], env },
);
server.stdout.on("data", () => {});
server.stderr.on("data", () => {});
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  server.kill("SIGTERM");
  await db.end();
  await pg.stop();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      ready = (await fetch("http://127.0.0.1:3197")).ok;
    } catch {}
    if (server.exitCode !== null) throw Error("Local test server exited");
    if (ready) break;
    await delay(300);
  }
  if (!ready) throw Error("Test server failed to start");
  const setup = await fetch("http://127.0.0.1:3197/api/group", {
    method: "POST",
    headers: {
      origin: "http://127.0.0.1:3197",
      "content-type": "application/json",
    },
    body: JSON.stringify({ action: "read", id: "g".repeat(22) }),
  });
  if (setup.status !== 404)
    throw Error("Test database not ready: " + setup.status);

  await seed(db);
  await measure(db);
} finally {
  await stop();
}
