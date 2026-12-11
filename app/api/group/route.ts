import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { store } from "../../../lib/store";
import {
  awards,
  groupAwards,
  maxCustomAwards,
  type AwardDeck,
  codePattern,
  type Group,
  type Member,
} from "../../../lib/shared";

export const runtime = "nodejs";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const random = (n = 16) => randomBytes(n).toString("base64url");
const clean = (max: number) =>
  z
    .string()
    .normalize("NFKC")
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]+$/u)
    .regex(/[^\p{C}\p{Z}\p{M}]/u);
const nickname = clean(24),
  id = z.string().regex(codePattern);
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create"),
    name: clean(40),
    nickname,
    sharing: z.boolean(),
  }),
  z.strictObject({ action: z.literal("join"), id, nickname }),
  z.strictObject({ action: z.literal("read"), id }),
  z.strictObject({
    action: z.literal("addAward"),
    id,
    title: clean(40),
    prompt: clean(90),
  }),
  z.strictObject({
    action: z.literal("vote"),
    id,
    index: z.number().int().min(0),
    target: id,
  }),
  z.strictObject({
    action: z.literal("memory"),
    id,
    text: z.union([z.literal(""), clean(180)]),
  }),
  z.strictObject({
    action: z.literal("settings"),
    id,
    locked: z.boolean(),
    sharing: z.boolean(),
  }),
  z.strictObject({ action: z.literal("reveal"), id }),
  z.strictObject({ action: z.literal("delete"), id }),
]);
type Room = Pick<
  Group,
  "id" | "name" | "closed" | "locked" | "sharing" | "results" | "memories"
> &
  AwardDeck & {
    people: (Member & { key: string })[];
    ballots: Record<string, Record<string, string>>;
    notes: Record<string, string>;
  };
function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(status === 429
        ? { "Retry-After": String(60 - (Math.floor(Date.now() / 1000) % 60)) }
        : status === 503
          ? { "Retry-After": "5" }
          : {}),
    },
  });
}
const error = (message: string, status = 400) =>
  reply({ error: message }, status);
const match = (room: Room, token: string) =>
  room.people.find((p) => p.key === hash("session:" + token));
const ballot = (token: string) => hash("vote:" + token);
const note = (token: string) => hash("note:" + token);
function add(room: Room, name: string, token: string) {
  room.people.push({ name, id: random(), key: hash("session:" + token) });
}
function view(r: Room, token: string, set = false) {
  const me = match(r, token);
  const { id, name, closed, locked, sharing } = r;
  const data: Group = { id, name, closed, locked, sharing };
  if (me) {
    data.awardDeck = [...groupAwards(r)];
    data.customCount = r.customCount ?? 0;
    data.host = me === r.people[0];
    data.member = { id: me.id, name: me.name };
    data.members = r.people.map(({ name, id }) => ({ name, id }));
    if (closed) {
      data.results = r.results;
      data.memories = r.memories;
    } else {
      data.votes = r.ballots[ballot(token)] || {};
      data.memory = r.notes[note(token)] || "";
      data.entries = Object.keys(r.ballots).length;
    }
  }
  const response = reply(data);
  if (set)
    response.cookies.set("gl_" + id, token, {
      httpOnly: true,
      sameSite: "lax",
      secure:
        !!process.env.VERCEL ||
        (process.env.NODE_ENV === "production" &&
          process.env.GROUPLORE_LOCAL !== "1"),
      maxAge: 86400 * 180,
      path: "/api/group",
    });
  return response;
}
function close(room: Room) {
  room.results = groupAwards(room).flatMap((_, index) => {
    const counts = new Map<string, number>();
    for (const votes of Object.values(room.ballots)) {
      const key = votes[index];
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    const high = Math.max(0, ...counts.values());
    const winners = room.people
      .filter((p) => counts.get(p.id) === high)
      .map((p) => p.name);
    return high ? [{ index, winners }] : [];
  });
  const notes = Object.values(room.notes);
  for (let i = notes.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [notes[i], notes[j]] = [notes[j], notes[i]];
  }
  room.memories = notes;
  room.ballots = {};
  room.notes = {};
  room.closed = room.locked = true;
}
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      origin !==
        (process.env.VERCEL ? "https:" : req.nextUrl.protocol) +
          "//" +
          req.headers.get("host") ||
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
        "application/json"
    )
      return error("Use the Plot Twist website for this request.", 403);
    if (Number(req.headers.get("content-length")) > 4096)
      return error("Request too large.", 413);
    const db = await store(),
      slot = Math.floor(Date.now() / 60000);
    const addr = process.env.VERCEL
      ? (
          req.headers.get("x-vercel-forwarded-for") ||
          req.headers.get("x-forwarded-for") ||
          "unknown"
        ).split(",")[0]
      : "local";
    const hits = (kind: string) =>
      db.hit(hash(slot + ":" + kind + ":" + addr), slot);
    if ((await hits("all")) > 600)
      return error("Too many requests. Try again in a minute.", 429);
    const reader = req.body?.getReader();
    if (!reader) return error("Missing data.");
    const buffer = new Uint8Array(4096);
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > buffer.length) {
        await reader.cancel();
        return error("Request too large.", 413);
      }
      buffer.set(value, size);
      size += value.length;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(new TextDecoder().decode(buffer.subarray(0, size)));
    } catch {
      return error("Invalid request.");
    }
    const parsed = command.safeParse(raw);
    if (!parsed.success)
      return error("Check the length and characters in each field.");
    const c = parsed.data;
    if (c.action !== "read" && (await hits("write")) > 90)
      return error("Please wait a minute before trying again.", 429);
    if (c.action === "create") {
      if ((await hits("create")) > 8)
        return error("Group limit reached. Try again in a minute.", 429);
      const token = random(32);
      const room: Room = {
        id: random(),
        name: c.name,
        sharing: c.sharing,
        closed: false,
        locked: false,
        people: [],
        awardDeck: [...awards],
        ballots: {},
        notes: {},
      };
      add(room, c.nickname, token);
      if (!(await db.insert(room.id, JSON.stringify(room))))
        return error("Try creating your group again.", 409);
      return view(room, token, true);
    }
    if (c.action === "join" && (await hits("join")) > 35)
      return error("Please wait a minute before joining.", 429);
    const session = req.cookies.get("gl_" + c.id)?.value || "";
    if (c.action === "read") {
      const row = await db.read(c.id);
      return row
        ? view(JSON.parse(row.body) as Room, session)
        : error("This group no longer exists or the invite is invalid.", 404);
    }
    // Lock just this room until the validated change commits.
    return await db.change(c.id, (row, save) => {
      if (!row)
        return error(
          "This group no longer exists or the invite is invalid.",
          404,
        );
      const room = JSON.parse(row.body) as Room;
      let token = session;
      const me = match(room, token);

      if (c.action === "join") {
        if (me) return view(room, token);
        if (room.locked || room.closed)
          return error("This group is closed to new members.", 403);
        if (room.people.length >= 30) return error("This group is full.", 409);
        if (
          room.people.some(
            (p) => p.name.toLowerCase() === c.nickname.toLowerCase(),
          )
        )
          return error("That nickname is taken. Pick another one.", 409);
        token = random(32);
        add(room, c.nickname, token);
      } else {
        if (!me) return error("Join this group first.", 403);
        if (
          ["settings", "delete", "reveal"].includes(c.action) &&
          me !== room.people[0]
        )
          return error("Only the host can do that.", 403);
        if (c.action === "delete") {
          save(null);
          const res = reply({ deleted: true });
          res.cookies.set("gl_" + room.id, "", {
            maxAge: 0,
            path: "/api/group",
          });
          return res;
        }
        if (room.closed) return error("The recap has been revealed.", 409);
        if (c.action === "settings") {
          room.locked = c.locked;
          room.sharing = c.sharing;
        }
        if (c.action === "addAward") {
          const deck = groupAwards(room);
          if ((room.customCount ?? 0) >= maxCustomAwards)
            return error("This group has filled its custom award slots.", 409);
          if (
            deck.some(
              ([title]) => title.toLowerCase() === c.title.toLowerCase(),
            )
          )
            return error("That award is already on the ballot.", 409);
          room.awardDeck = [...deck, [c.title, c.prompt]];
          room.customCount = (room.customCount ?? 0) + 1;
        }
        if (c.action === "vote") {
          if (c.index >= groupAwards(room).length)
            return error("Choose an award on this ballot.");
          if (c.target === me.id || !room.people.some((p) => p.id === c.target))
            return error("Choose another group member.");
          const votes = (room.ballots[ballot(token)] ??= {});
          votes[c.index] = c.target;
        }
        if (c.action === "memory") {
          if (c.text) room.notes[note(token)] = c.text;
          else delete room.notes[note(token)];
        }
        if (c.action === "reveal") {
          if (Object.keys(room.ballots).length < 2)
            return error(
              "At least two people need to vote before the reveal.",
              409,
            );
          close(room);
        }
      }
      save(JSON.stringify(room));
      return view(room, token, c.action === "join");
    });
  } catch (e) {
    console.error(
      "Group storage failure",
      e instanceof Error ? e.name : "unknown",
    );
    return error(
      "Group storage is unavailable. Please try again shortly.",
      503,
    );
  }
}
