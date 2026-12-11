import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clean, error, readInput, reply } from "../../../lib/api-input";
import { codePattern } from "../../../lib/shared";
import type { AwardNote, AwardInbox, InboxView } from "../../../lib/inbox";

export const runtime = "nodejs";
const id = z.string().regex(codePattern);
const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("open"), id: id.optional() }),
  z.strictObject({ action: z.literal("create"), name: clean(24) }),
  z.strictObject({
    action: z.literal("send"),
    id,
    text: clean(160),
    card: z.uuid(),
  }),
  z.strictObject({ action: z.literal("accepting"), id, value: z.boolean() }),
  z.strictObject({ action: z.literal("discard"), id, card: z.uuid() }),
  z.strictObject({ action: z.literal("delete"), id }),
]);
type Box = AwardInbox & { cards: AwardNote[] };
const cookie = "pt_award_owner";
const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/api/awards",
  secure:
    !!process.env.VERCEL ||
    (process.env.NODE_ENV === "production" &&
      process.env.GROUPLORE_LOCAL !== "1"),
  maxAge: 86400 * 180,
};
function ownerId(secret: string) {
  return createHash("sha256")
    .update("personal-inbox:" + secret)
    .digest()
    .subarray(0, 16)
    .toString("base64url");
}
function view(box: Box, owner: boolean): InboxView {
  const { id, name, accepting } = box;
  const inbox = { id, name, accepting };
  return owner
    ? { mode: "owner", inbox, cards: box.cards }
    : { mode: "send", inbox };
}
export async function POST(req: NextRequest) {
  try {
    const input = await readInput(req);
    if (input instanceof NextResponse) return input;
    const { db, hits } = input;
    const parsed = command.safeParse(input.raw);
    if (!parsed.success) return error("Check the name or award and try again.");
    const c = parsed.data;
    const secret = req.cookies.get(cookie)?.value;
    const mine =
      secret && /^[\w-]{43}$/.test(secret) ? ownerId(secret) : undefined;
    if (c.action === "open" && !c.id && !mine) {
      const response = reply({ mode: "create" });
      response.cookies.set(
        cookie,
        randomBytes(32).toString("base64url"),
        options,
      );
      return response;
    }
    const target = c.action === "create" ? mine : (c.id ?? mine);
    if (!target)
      return error("Enable cookies and reopen your award link.", 403);
    const key = "inbox:" + target,
      owner = target === mine;
    if (c.action === "open") {
      const row = await db.read(key);
      if (row) return reply(view(JSON.parse(row.body), owner));
      return c.id
        ? error("This award link is no longer available.", 404)
        : reply({ mode: "create" });
    }
    if ((await hits("write")) > 90)
      return error("Please wait a minute and try again.", 429);
    if (c.action === "create") {
      if ((await hits("create")) > 8)
        return error("Please wait a minute before creating a link.", 429);
      const box: Box = { id: target, name: c.name, accepting: true, cards: [] };
      if (await db.insert(key, JSON.stringify(box)))
        return reply(view(box, true));
      const existing = await db.read(key);
      return existing
        ? reply(view(JSON.parse(existing.body), true))
        : error("Reopen your inbox and try again.", 409);
    }
    if (c.action !== "send" && !owner)
      return error("Only the recipient can do that.", 403);
    if (c.action === "send") {
      if (owner)
        return error("Share your link with a friend to receive an award.", 403);
      if ((await hits("personal-send")) > 20)
        return error("Please wait a minute before sending another award.", 429);
    }
    return await db.change(key, (row, save) => {
      if (!row) return error("This award link is no longer available.", 404);
      const box = JSON.parse(row.body) as Box;
      if (c.action === "delete") {
        save(null);
        const response = reply({ mode: "create" });
        response.cookies.set(cookie, "", { ...options, maxAge: 0 });
        return response;
      }
      if (c.action === "send") {
        if (box.cards.some((card) => card.id === c.card))
          return reply({ mode: "sent", name: box.name });
        if (!box.accepting || box.cards.length >= 100)
          return error("This inbox is closed to new awards.", 409);
        box.cards.unshift({ id: c.card, text: c.text });
        save(JSON.stringify(box));
        return reply({ mode: "sent", name: box.name });
      }
      if (c.action === "accepting") box.accepting = c.value;
      if (c.action === "discard")
        box.cards = box.cards.filter((card) => card.id !== c.card);
      save(JSON.stringify(box));
      return reply(view(box, true));
    });
  } catch {
    return error(
      "Award inbox is temporarily unavailable. Please try again.",
      503,
    );
  }
}
