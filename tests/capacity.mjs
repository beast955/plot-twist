// Fixture-only benchmark. The runner starts a disposable local cluster and a production build.
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";

const rooms = 40000,
  seats = 25,
  origin = "http://127.0.0.1:3197";
const sha = (s) => createHash("sha256").update(s).digest("hex");
const id = (i) =>
  Buffer.from("room" + i.toString(36).padStart(12, "0")).toString("base64url");
const member = (r, m) =>
  Buffer.from(
    "seat" + r.toString(36).padStart(8, "0") + m.toString(36).padStart(4, "0"),
  ).toString("base64url");
const token = (r, m) => sha("local-fixture:" + r + ":" + m);
async function localOnly(db) {
  const {
    rows: [info],
  } = await db.query(
    "select current_database() as db,inet_server_addr()::text as ip,inet_server_port() as port",
  );
  assert.equal(info.db, "grouplore_capacity");
  assert.equal(info.ip, "127.0.0.1/32");
  assert.equal(info.port, 55439);
}
export async function seed(db) {
  await localOnly(db);
  for (let i = 0; i < rooms; i += 160) {
    const ids = [],
      docs = [];
    for (let j = i; j < Math.min(i + 160, rooms); j++) {
      ids.push(id(j));
      docs.push(
        JSON.stringify({
          id: id(j),
          name: "Fixture " + j,
          closed: false,
          locked: false,
          sharing: true,
          people: Array.from({ length: seats }, (_, k) => ({
            id: member(j, k),
            name: "Seat " + k,
            key: sha("session:" + token(j, k)),
          })),
          ballots: {},
          notes: {},
        }),
      );
    }
    await db.query(
      "insert into gl_groups(id,body) select * from unnest($1::text[], $2::text[])",
      [ids, docs],
    );
  }
  await db.query("analyze gl_groups");
  const {
    rows: [check],
  } = await db.query(
    "select count(*) groups, sum(jsonb_array_length((body::jsonb)->'people')) members, pg_total_relation_size('gl_groups') bytes from gl_groups",
  );
  console.log("Fixture", JSON.stringify(check));
  assert.equal(+check.members, 1_000_000);
}
async function action(r, m, act, fields = {}) {
  const start = performance.now();
  try {
    const res = await fetch(origin + "/api/group", {
      method: "POST",
      redirect: "error",
      headers: {
        origin,
        "content-type": "application/json",
        cookie: "gl_" + id(r) + "=" + token(r, m),
      },
      body: JSON.stringify({ action: act, id: id(r), ...fields }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json();
    if (res.status === 200 && act !== "delete")
      assert.equal(body.member?.id, member(r, m));
    return { status: res.status, ms: performance.now() - start, body };
  } catch (e) {
    return {
      status: "client_error",
      ms: performance.now() - start,
      body: { error: e.message, code: e.cause?.code },
    };
  }
}
async function stage(name, total, width, op) {
  let next = 0;
  const results = [];
  const start = performance.now();
  await Promise.all(
    Array.from({ length: width }, async () => {
      while (true) {
        const i = next++;
        if (i >= total) return;
        results.push(await op(i));
      }
    }),
  );
  const duration = (performance.now() - start) / 1000;
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  const statuses = {};
  for (const r of results) statuses[r.status] = (statuses[r.status] || 0) + 1;
  console.log(
    JSON.stringify({
      name,
      total,
      concurrency: width,
      seconds: +duration.toFixed(2),
      completedPerSecond: Math.round(total / duration),
      p50ms: Math.round(times[Math.ceil(total * 0.5) - 1]),
      p95ms: Math.round(times[Math.ceil(total * 0.95) - 1]),
      p99ms: Math.round(times[Math.ceil(total * 0.99) - 1]),
      statuses,
    }),
  );
  const failure = results.find((r) => r.status === "client_error");
  if (failure) console.log("Request failure", failure.body);
  if (name !== "same-network request burst") assert.equal(failure, undefined);
  return results;
}
export async function measure(db) {
  await localOnly(db);
  const distributed = (i) => (i * 7919) % rooms;
  if (Date.now() % 60000 > 50000)
    await new Promise((r) => setTimeout(r, 61000 - (Date.now() % 60000)));
  const healthy = await stage("distributed reads", 200, 32, (i) =>
    action(distributed(i), i % seats, "read"),
  );
  assert.ok(healthy.every((r) => r.status === 200));
  const mixed = await stage("distributed reads and votes", 200, 64, (i) =>
    i % 5
      ? action(distributed(i), i % seats, "read")
      : action(distributed(i), i % seats, "giveTitle", {
          title: "The Hype Machine",
          target: member(distributed(i), (i + 1) % seats),
        }),
  );
  assert.ok(mixed.every((r) => r.status === 200));
  const votes = await stage("one room voting at once", 25, 25, (i) =>
    action(rooms - 1, i, "giveTitle", {
      title: "The Big Heart",
      target: member(rooms - 1, (i + 1) % seats),
    }),
  );
  const room = await action(rooms - 1, 0, "read");
  assert.equal(room.body.entries, votes.filter((r) => r.status === 200).length);
  assert.equal(room.body.entries, 25);
  console.log("Confirmed ballots persisted:", room.body.entries);
  const burst = await stage("same-network request burst", 400, 256, (i) =>
    action(distributed(i), i % seats, "read"),
  );
  assert.ok(burst.some((r) => r.status === 429));
  assert.ok(
    burst.every(
      (r) => r.status === 429 || r.status === 200 || r.status === 503,
    ),
  );
  // A minute boundary can split a quota window. Wait until the next full window for recovery.
  const wait = 61000 - (Date.now() % 60000);
  await new Promise((r) => setTimeout(r, wait));
  const recovered = await stage("post-burst recovery", 25, 5, (i) =>
    action(rooms - 1, i, "read"),
  );
  assert.ok(recovered.every((r) => r.status === 200));
}
