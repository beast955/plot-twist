export const musicServices = {
  spotify: "Spotify",
  youtube: "YouTube Music",
  apple: "Apple Music",
} as const;
export type MusicService = keyof typeof musicServices;
export type MusicProfiles = Partial<Record<MusicService, string>>;
export function profileUrl(
  service: MusicService,
  input: string,
): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    return null;
  const path = url.pathname.replace(/\/$/, "");
  if (service === "spotify" && url.hostname === "open.spotify.com") {
    const m = path.match(/^\/(?:intl-[a-z]+\/)?user\/([A-Za-z0-9._-]{1,100})$/);
    if (m) return "https://open.spotify.com/user/" + m[1];
  }
  if (
    service === "youtube" &&
    ["music.youtube.com", "www.youtube.com", "youtube.com"].includes(
      url.hostname,
    )
  ) {
    const channel = path.match(/^\/(?:channel|browse)\/(UC[A-Za-z0-9_-]{22})$/);
    if (channel) return "https://music.youtube.com/channel/" + channel[1];
    let handle: string;
    try {
      handle = decodeURIComponent(path.slice(2));
    } catch {
      return null;
    }
    if (path.startsWith("/@") && /^[\p{L}\p{M}\p{N}_.-]{1,40}$/u.test(handle))
      return "https://music.youtube.com/@" + encodeURIComponent(handle);
  }
  if (service === "apple" && url.hostname === "music.apple.com") {
    const m = path.match(/^\/(?:[a-z]{2}\/)?profile\/([A-Za-z0-9._-]{1,80})$/);
    if (m) return "https://music.apple.com/profile/" + m[1];
  }
  return null;
}
