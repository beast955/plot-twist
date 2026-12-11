"use client";
import { useEffect, useState } from "react";
import { Headphones, ArrowUpRight } from "lucide-react";
import {
  musicServices,
  profileUrl,
  type MusicService,
} from "../lib/music-profiles";
import type { Member } from "../lib/shared";
const services = Object.keys(musicServices) as MusicService[];
export function GroupMusic({
  members,
  me,
  busy,
  onSave,
  onMusicMemory,
}: {
  members: Member[];
  me: Member;
  busy: boolean;
  onMusicMemory?: () => void;
  onSave: (service: MusicService, url: string) => void;
}) {
  const [service, setService] = useState<MusicService>("spotify"),
    [url, setUrl] = useState(me.profiles?.spotify ?? ""),
    [invalid, setInvalid] = useState(false);
  const saved = me.profiles?.[service] ?? "";
  useEffect(() => {
    setUrl(saved);
    setInvalid(false);
  }, [service, saved]);
  const linked = members.filter((m) => services.some((s) => m.profiles?.[s]));
  return (
    <details className="group-music">
      <summary>
        <Headphones size={18} /> Group music profiles{" "}
        {linked.length > 0 && <span>· {linked.length}</span>}
      </summary>
      {linked.length > 0 && (
        <ul>
          {linked.map((m) => (
            <li key={m.id}>
              <b>{m.name}</b>
              <div>
                {services.map(
                  (s) =>
                    m.profiles?.[s] && (
                      <a
                        href={m.profiles[s]}
                        key={s}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={m.name + " on " + musicServices[s]}
                      >
                        {musicServices[s]}
                        <ArrowUpRight size={13} />
                      </a>
                    ),
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {onMusicMemory && (
        <button className="small outline" onClick={onMusicMemory}>
          Pick a music memory
        </button>
      )}
      <p>
        Only group members can see the links you add here. Each link opens your public music profile.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const clean = profileUrl(service, url);
          if (!clean) {
            setInvalid(true);
            return;
          }
          onSave(service, clean);
        }}
      >
        <label>
          Music service
          <select
            value={service}
            onChange={(e) => {
              const s = e.target.value as MusicService;
              setService(s);
            }}
          >
            {services.map((s) => (
              <option value={s} key={s}>
                {musicServices[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Your public profile link
          <input
            type="url"
            required
            maxLength={1000}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setInvalid(false);
            }}
            placeholder={
              service === "spotify"
                ? "https://open.spotify.com/user/…"
                : service === "youtube"
                  ? "https://music.youtube.com/channel/…"
                  : "https://music.apple.com/profile/…"
            }
          />
        </label>
        {invalid && (
          <small role="alert">
            Paste your profile link for {musicServices[service]}. Song links
            belong in “Use a song”.
          </small>
        )}
        <div>
          <button className="small outline" disabled={busy}>
            Save profile
          </button>
          {me.profiles?.[service] && (
            <button
              type="button"
              className="plain"
              disabled={busy}
              onClick={() => onSave(service, "")}
            >
              Remove profile
            </button>
          )}
        </div>
      </form>
    </details>
  );
}
