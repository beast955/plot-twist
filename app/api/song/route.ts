import { NextRequest, NextResponse } from "next/server";
import { readInput, error, reply } from "../../../lib/api-input";
import { trackLookup } from "../../../lib/song-link";
export async function POST(req: NextRequest) {
  try {
    const input = await readInput(req);
    if (input instanceof NextResponse) return input;
    const raw = input.raw as { url?: unknown } | null;
    const endpoint =
      typeof raw?.url === "string" &&
      raw.url.length <= 1400 &&
      trackLookup(raw.url);
    if (!endpoint)
      return error("Paste a public song or video link, or use its title.");
    if ((await input.hits("song-import")) > 20)
      return error("Try a title instead, or wait a minute.", 429);
    const response = await fetch(endpoint, {
      redirect: "error",
      signal: AbortSignal.timeout(4500),
      headers: { accept: "application/json" },
      next: { revalidate: 86400 },
    });
    if (!response.ok)
      return error(
        "That provider couldn’t return a title. Enter the song title instead.",
        422,
      );
    const data = await response.json();
    const title = endpoint.startsWith("https://itunes.apple.com/")
      ? data.results?.[0]?.trackName
      : data.title;
    if (typeof title !== "string" || !title.trim())
      return error(
        "No title was available. Enter the song title instead.",
        422,
      );
    let display = title.replace(/[\p{C}\s]+/gu, " ").trim();
    if (endpoint.startsWith("https://www.youtube.com/")) {
      display =
        display
          .replace(
            /(?:\s*[(\[](?:(?:official|4k|hd|lyric|remaster)[^()\[\]]*)[)\]])+$/i,
            "",
          )
          .trim() || display;
    }
    if (display.length > 65)
      display =
        display
          .slice(0, 64)
          .replace(/[\uD800-\uDBFF]$/u, "")
          .trimEnd() + "…";
    return reply({ title: display });
  } catch {
    return error(
      "The music service is unavailable. Enter a song title to continue.",
      503,
    );
  }
}
