import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { store } from "./store";
export const clean = (max: number) =>
  z
    .string()
    .normalize("NFKC")
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]+$/u)
    .regex(/[^\p{C}\p{Z}\p{M}]/u);
export function reply(data: unknown, status = 200) {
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
export const error = (message: string, status = 400) =>
  reply({ error: message }, status);
export async function readInput(req: NextRequest, maxBytes = 4096) {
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
  if (Number(req.headers.get("content-length")) > maxBytes)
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
    db.hit(
      createHash("sha256")
        .update(slot + ":" + kind + ":" + addr)
        .digest("hex"),
      slot,
    );
  if ((await hits("all")) > 600)
    return error("Too many requests. Try again in a minute.", 429);
  const reader = req.body?.getReader();
  if (!reader) return error("Missing data.");
  const buffer = new Uint8Array(maxBytes);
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
  return { db, hits, raw };
}
