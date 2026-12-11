"use client";
import { useState } from "react";
import { Music2, PenLine, Trophy } from "lucide-react";
import {
  crewAwards,
  spotifyTrackId,
  type Member,
  type Group,
  type TitlePick,
} from "../lib/shared";

export function TitlePicker({
  person,
  group,
  busy,
  onSave,
}: {
  person: Member;
  group: Group;
  busy: boolean;
  onSave: (pick: TitlePick) => void;
}) {
  const options = [
    ...new Set(
      [...crewAwards, ...(group.awardDeck ?? [])].map(([title]) => title),
    ),
  ];
  const saved = group.myTitles?.[person.id];
  const [custom, setCustom] = useState(
    !!saved && !options.includes(saved.title),
  );
  const [chosen, setChosen] = useState(saved?.title ?? "");
  const [own, setOwn] = useState(custom ? chosen : "");
  const [song, setSong] = useState(
    saved?.track ? "https://open.spotify.com/track/" + saved.track : "",
  );
  const [error, setError] = useState("");
  const title = (custom ? own : chosen).trim();
  return (
    <form
      className="title-picker"
      onSubmit={(e) => {
        e.preventDefault();
        const track = spotifyTrackId(song);
        if (song.trim() && !track) {
          setError("Paste a Spotify track link or leave this empty.");
          return;
        }
        if (title) onSave({ title, ...(track && { track }) });
      }}
    >
      <h2>
        A title for <em>{person.name}.</em>
      </h2>
      <label>
        <span id="title-list-label">Choose a title</span>
        <select
          aria-labelledby="title-list-label"
          required
          value={custom ? "__custom" : chosen}
          onChange={(e) => {
            setCustom(e.target.value === "__custom");
            if (e.target.value !== "__custom") setChosen(e.target.value);
          }}
        >
          <option value="" disabled>
            Pick from the list…
          </option>
          <option value="__custom">✎ Write a custom title</option>
          {options.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      {custom && (
        <label>
          <span>
            <PenLine size={16} /> Your custom title
          </span>
          <input
            autoFocus
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            maxLength={40}
            required
            placeholder="The Midnight Pancake MVP"
          />
        </label>
      )}
      <details open={saved?.track ? true : undefined}>
        <summary>
          <Music2 size={16} /> Add a Spotify song (optional)
        </summary>
        <label>
          Spotify track link
          <input
            type="url"
            value={song}
            onChange={(e) => {
              setSong(e.target.value);
              setError("");
            }}
            placeholder="https://open.spotify.com/track/…"
            maxLength={1000}
          />
        </label>
        <small>Your friend can open the song from their recap card.</small>
      </details>
      {error && <small role="alert">{error}</small>}
      <button className="primary wide" disabled={busy || !title}>
        <Trophy size={18} />
        {busy ? "Saving…" : saved ? "Update title" : "Give title"}
      </button>
      <small>
        {group.members?.length === 2
          ? "With just two of you, your friend can tell who sent it."
          : "Your name stays off the card."}{" "}
        You can edit your title until the reveal.
      </small>
    </form>
  );
}
