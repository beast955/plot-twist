export function trackLookup(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port)
    return null;
  const host = u.hostname.toLowerCase();
  if (host === "open.spotify.com") {
    const track = u.pathname.match(
      /^\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]{22})\/?$/,
    );
    if (track)
      return (
        "https://open.spotify.com/oembed?url=" +
        encodeURIComponent("https://open.spotify.com/track/" + track[1])
      );
  }
  const youtube = [
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
  ];
  const video =
    host === "youtu.be"
      ? u.pathname.slice(1)
      : youtube.includes(host) && u.pathname === "/watch"
        ? u.searchParams.get("v")
        : null;
  if (video && /^[A-Za-z0-9_-]{11}$/.test(video))
    return (
      "https://www.youtube.com/oembed?format=json&url=" +
      encodeURIComponent("https://www.youtube.com/watch?v=" + video)
    );
  if (host === "music.apple.com") {
    const song = u.pathname.match(
      /^\/([a-z]{2})\/(song|album)\/(?:[^/]+\/)?(\d+)\/?$/,
    );
    const id = song && (song[2] === "song" ? song[3] : u.searchParams.get("i"));
    if (song && id && /^\d{1,18}$/.test(id))
      return "https://itunes.apple.com/lookup?id=" + id + "&country=" + song[1];
  }
  return null;
}
