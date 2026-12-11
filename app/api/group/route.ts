import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes, randomInt } from "node:crypto";
import sharp from "sharp";
import { store } from "../../../lib/store";
import { z } from "zod";
import {
  awards,
  crewAwards,
  groupAwards,
  maxCustomAwards,
  type AwardDeck,
  type TitlePick,
  type TitleCard,
  codePattern,
  type Group,
  type Member,
} from "../../../lib/shared";

import { clean, reply, error, readInput } from "../../../lib/api-input";
import { profileUrl } from "../../../lib/music-profiles";
export const runtime = "nodejs";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const random = (n = 16) => randomBytes(n).toString("base64url");
const nickname = clean(24),
  id = z.string().regex(codePattern);
const encodedPhoto = z
  .string()
  .min(8)
  .max(480000)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/);
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create"),
    name: clean(40),
    nickname,
    sharing: z.boolean(),
    photo: encodedPhoto.optional(),
    awardMode: z.enum(["one", "crew"]).optional(),
    firstAward: z
      .number()
      .int()
      .min(0)
      .max(awards.length - 1)
      .optional(),
  }),
  z.strictObject({
    action: z.literal("join"),
    id,
    nickname,
    starter: clean(180).optional(),
  }),
  z.strictObject({ action: z.literal("read"), id }),
  z.strictObject({
    action: z.literal("photo"),
    id,
    photo: encodedPhoto.nullable(),
  }),
  z.strictObject({
    action: z.literal("musicProfile"),
    id,
    service: z.enum(["spotify", "youtube", "apple"]),
    url: z.string().max(1000),
  }),
  z.strictObject({
    action: z.literal("giveTitle"),
    id,
    target: id,
    title: clean(40),
    track: z
      .string()
      .regex(/^[A-Za-z0-9]{22}$/)
      .optional(),
  }),
  z.strictObject({
    action: z.literal("addAward"),
    id,
    slot: z.number().int().min(0).max(29).optional(),
    previousTitle: clean(40).optional(),
    title: clean(40),
    prompt: clean(90),
  }),
  z.strictObject({
    action: z.literal("vote"),
    id,
    index: z.number().int().min(0),
    target: id,
    title: clean(40).optional(),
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
    photoVersion?: string;
    titlePicks?: Record<string, Record<string, TitlePick>>;
    titleCards?: TitleCard[];
    people: (Member & { key: string })[];
    ballots: Record<string, Record<string, string>>;
    notes: Record<string, string>;
  };
const match = (room: Room, token: string) =>
  room.people.find((p) => p.key === hash("session:" + token));
const ballot = (token: string) => hash("vote:" + token);
const note = (token: string) => hash("note:" + token);
function add(room: Room, name: string, token: string) {
  room.people.push({ name, id: random(), key: hash("session:" + token) });
}
function availableSlots(room: Room) {
  const used = new Set(
    Object.values(room.ballots).flatMap((v) => Object.keys(v).map(Number)),
  );
  return groupAwards(room).flatMap((_, i) =>
    !used.has(i) && !room.customSlots?.includes(i) ? [i] : [],
  );
}
function participation(room: Room) {
  const ballots = Object.keys(room.ballots);
  const entries = new Set([...ballots, ...Object.keys(room.titlePicks ?? {})])
    .size;
  return { entries, canReveal: entries >= (ballots.length ? 2 : 1) };
}
function view(r: Room, token: string, set = false) {
  const me = match(r, token);
  const { id, name, closed, locked, sharing } = r;
  const data: Group = { id, name, closed, locked, sharing };
  if (me) {
    if (r.photoVersion) data.photoVersion = r.photoVersion;
    data.awardDeck = [...groupAwards(r)];
    data.customCount = r.customCount ?? 0;
    data.awardMode = r.awardMode;
    data.customSlots = r.customSlots;
    if (!closed && r.awardMode && r.awardMode !== "titles")
      data.availableSlots = availableSlots(r);
    data.host = me === r.people[0];
    data.member = { id: me.id, name: me.name };
    data.members = r.people.map(({ name, id, profiles }) => ({
      name,
      id,
      ...(profiles && { profiles }),
    }));
    if (closed) {
      data.titleCards = r.titleCards;
      data.results = r.results;
      data.memories = r.memories;
    } else {
      data.votes = r.ballots[ballot(token)] || {};
      data.memory = r.notes[note(token)] || "";
      data.myTitles = r.titlePicks?.[ballot(token)] ?? {};
      Object.assign(data, participation(r));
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
  const gifts = Object.values(room.titlePicks ?? {});
  room.titleCards = room.people.flatMap((person) => {
    const cards = new Map<string, TitleCard>();
    for (const picks of gifts) {
      const pick = picks[person.id];
      if (!pick) continue;
      const key = pick.title.toLowerCase();
      const card = cards.get(key) ?? {
        recipient: person.name,
        title: pick.title,
        tracks: [],
      };
      if (pick.track && !card.tracks.includes(pick.track))
        card.tracks.push(pick.track);
      cards.set(key, card);
    }
    return [...cards.values()]
      .map((card) => ({ ...card, tracks: card.tracks.sort() }))
      .sort((a, b) => a.title.localeCompare(b.title));
  });
  delete room.titlePicks;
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
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  const token = req.cookies.get("gl_" + id)?.value;
  if (!codePattern.test(id) || !token) return error("Photo unavailable.", 404);
  try {
    const db = await store();
    const row = await db.read(id);
    if (!row) return error("Photo unavailable.", 404);
    const room = JSON.parse(row.body) as Room;
    if (!room.photoVersion || !match(room, token))
      return error("Photo unavailable.", 404);
    const image = await db.readPhoto(id);
    if (!image) return error("Photo unavailable.", 404);
    return new Response(new Uint8Array(Buffer.from(image, "base64")), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return error("Photo temporarily unavailable.", 503);
  }
}
async function cleanPhoto(encoded: string) {
  const source = sharp(Buffer.from(encoded, "base64"), {
    limitInputPixels: 2000000,
  });
  if ((await source.metadata()).format !== "jpeg") throw Error("Expected JPEG");
  return (
    await source
      .rotate()
      .resize({
        width: 1000,
        height: 1000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82 })
      .toBuffer()
  ).toString("base64");
}
export async function POST(req: NextRequest) {
  try {
    const uploading = req.nextUrl.searchParams.get("upload") === "photo";
    const input = await readInput(req, uploading ? 482000 : 4096);
    if (input instanceof NextResponse) return input;
    const { db, hits, raw } = input;
    const parsed = command.safeParse(raw);
    if (!parsed.success)
      return error("Check the length and characters in each field.");
    const c = parsed.data;
    if (uploading && c.action !== "photo" && c.action !== "create")
      return error("Invalid photo request.");
    if (c.action !== "read" && (await hits("write")) > 90)
      return error("Please wait a minute before trying again.", 429);
    if (c.action === "create") {
      if ((await hits("create")) > 8)
        return error("Group limit reached. Try again in a minute.", 429);
      let photo: string | undefined;
      if (c.photo) {
        try {
          photo = await cleanPhoto(c.photo);
        } catch {
          return error("Choose a valid photo.");
        }
      }
      const token = random(32);
      const room: Room = {
        id: random(),
        ...(photo && { photoVersion: random(8) }),
        name: c.name,
        sharing: c.sharing,
        closed: false,
        locked: false,
        people: [],
        awardDeck: c.awardMode ? [awards[c.firstAward ?? 0]] : [...crewAwards],
        awardMode: c.awardMode ?? "titles",
        customSlots: [],
        ballots: {},
        notes: {},
      };
      add(room, c.nickname, token);
      if (!(await db.insert(room.id, JSON.stringify(room), photo)))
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
    let storedPhoto: string | null = null;
    if (c.action === "photo" && c.photo) {
      const current = await db.read(c.id);
      if (
        !current ||
        (JSON.parse(current.body) as Room).people[0]?.key !==
          hash("session:" + session)
      )
        return error("Only the host can change the photo.", 403);
      if ((await hits("photo")) > 15)
        return error("Please wait before changing the photo again.", 429);
      try {
        storedPhoto = await cleanPhoto(c.photo);
      } catch {
        return error("Choose a valid photo.");
      }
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
        if (
          room.awardMode === "crew" &&
          room.awardDeck!.length < room.people.length
        ) {
          const next = crewAwards.find(
            ([name]) =>
              !room.awardDeck!.some(
                ([title]) => title.toLowerCase() === name.toLowerCase(),
              ),
          );
          if (next) room.awardDeck!.push(next);
        }
        if (c.starter) room.notes[note(token)] = c.starter;
      } else {
        if (!me) return error("Join this group first.", 403);
        if (
          ["settings", "delete", "reveal", "photo"].includes(c.action) &&
          me !== room.people[0]
        )
          return error("Only the host can do that.", 403);
        if (c.action === "photo") {
          if (storedPhoto) room.photoVersion = random(8);
          else delete room.photoVersion;
          save(JSON.stringify(room), storedPhoto);
          return view(room, token);
        }
        if (c.action === "delete") {
          save(null);
          const res = reply({ deleted: true });
          res.cookies.set("gl_" + room.id, "", {
            maxAge: 0,
            path: "/api/group",
          });
          return res;
        }
        if (c.action === "musicProfile") {
          const url = c.url && profileUrl(c.service, c.url);
          if (c.url && !url)
            return error("Use a public profile link for this music service.");
          const profiles = { ...me.profiles };
          if (url) profiles[c.service] = url;
          else delete profiles[c.service];
          me.profiles = profiles;
          save(JSON.stringify(room));
          return view(room, token);
        }
        if (room.closed) return error("The recap has been revealed.", 409);
        if (c.action === "settings") {
          room.locked = c.locked;
          room.sharing = c.sharing;
        }
        if (c.action === "giveTitle") {
          if (c.target === me.id || !room.people.some((p) => p.id === c.target))
            return error("Choose a friend in this group.");
          const picks = (room.titlePicks ??= {});
          const mine = (picks[ballot(token)] ??= {});
          mine[c.target] = {
            title: c.title,
            ...(c.track && { track: c.track }),
          };
        }
        if (
          room.awardMode === "titles" &&
          (c.action === "vote" || c.action === "addAward")
        )
          return error("Choose a friend, then give them a title.", 409);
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
          if (room.awardMode) {
            const free = availableSlots(room);
            const slot = c.slot ?? free.at(-1);
            if (
              slot === undefined ||
              !free.includes(slot) ||
              (c.previousTitle && deck[slot][0] !== c.previousTitle)
            )
              return error(
                "That award is already reserved or has votes. Reopen the ballot to see the available awards.",
                409,
              );
            room.awardDeck![slot] = [c.title, c.prompt];
            (room.customSlots ??= []).push(slot);
          } else {
            room.awardDeck = [...deck, [c.title, c.prompt]];
          }
          room.customCount = (room.customCount ?? 0) + 1;
        }
        if (c.action === "vote") {
          if (c.index >= groupAwards(room).length)
            return error("Choose an award on this ballot.");
          if (c.title && c.title !== groupAwards(room)[c.index][0])
            return error(
              "That award changed. Refresh the ballot and choose again.",
              409,
            );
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
          if (!participation(room).canReveal)
            return error(
              Object.keys(room.ballots).length
                ? "One more friend needs to participate before the reveal."
                : "Give someone a title before revealing the recap.",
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
