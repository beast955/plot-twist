"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Dice5, Music2 } from "lucide-react";
import { PalettePicker } from "./palette-picker";
import { groupLines, friendLines } from "../lib/line-decks";

export function LineDice({
  kind,
  value,
  onChange,
  disabled = false,
  homepage = false,
  songFirst = false,
}: {
  kind: "group" | "friend";
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  homepage?: boolean;
  songFirst?: boolean;
}) {
  const deck = kind === "group" ? groupLines : friendLines;
  const remaining = useRef<string[]>([]);
  const [turn, setTurn] = useState(0),
    [song, setSong] = useState(""),
    [songOpen, setSongOpen] = useState(songFirst),
    [loading, setLoading] = useState(false),
    [warning, setWarning] = useState("");
  const latest = useRef(value);
  latest.current = value;
  const active = useRef<AbortController | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => () => active.current?.abort(), []);
  function roll() {
    if (!remaining.current.length) {
      const pool = deck.filter((line) => line !== value);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      remaining.current = pool;
    }
    const line = remaining.current.pop()!;
    setTurn((t) => t + 1);
    setWarning("");

    onChange(line);
  }
  async function music() {
    let title = song.trim();
    if (!title) return;
    setWarning("");

    const controller = new AbortController();
    active.current = controller;
    const timeout = window.setTimeout(() => {
      controller.abort();
      setWarning("The link took too long. Enter its song title to continue.");
      setLoading(false);
    }, 8000);
    controller.signal.addEventListener(
      "abort",
      () => window.clearTimeout(timeout),
      { once: true },
    );
    setLoading(true);
    try {
      if (/^https?:\/\//i.test(title)) {
        const r = await fetch("/api/song", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: title }),
          signal: controller.signal,
        });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        title = data.title;
      } else if (title.includes("://") || title.length > 65) {
        throw Error("Use a public song link or a title under 66 characters.");
      }
      if (latest.current !== value || controller.signal.aborted) return;
      onChange(
        kind === "group"
          ? "If our year had end credits, I’d play “" + title + "”."
          : "I'd hand you the aux for “" + title + "” every time.",
      );
      setSongOpen(false);
    } catch (e) {
      if (!controller.signal.aborted)
        setWarning(
          e instanceof Error && e.name === "Error"
            ? e.message
            : "Try again or enter the song title.",
        );
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return (
    <div className="dice-tools">
      <div className="dice-buttons">
        {homepage && (
          <button
            type="button"
            className="dice-roll"
            disabled={disabled || loading}
            onClick={roll}
          >
            <motion.span
              key={turn}
              animate={
                turn && !reduced ? { rotate: [-22, 24, -10, 0] } : { rotate: 0 }
              }
              transition={{ duration: 0.36 }}
            >
              <Dice5 size={21} />
            </motion.span>
            {turn
              ? "Roll again"
              : homepage
                ? "Roll for the chat"
                : "Roll a line"}
          </button>
        )}
        {!homepage && (
          <button
            type="button"
            disabled={disabled || loading}
            className="song-toggle"
            aria-expanded={songOpen}
            onClick={() => {
              setSongOpen(!songOpen);
              setWarning("");
            }}
          >
            <Music2 size={16} />
            Use a song
          </button>
        )}
      </div>
      {songOpen && (
        <div className="song-input">
          <label>
            Song title or share link
            <input
              value={song}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!loading && song.trim()) void music();
                }
              }}
              onChange={(e) => setSong(e.target.value)}
              maxLength={1400}
              placeholder="A title, Spotify, Apple Music or YouTube link"
            />
          </label>
          <button
            type="button"
            className="small outline"
            disabled={disabled || loading || !song.trim()}
            onClick={music}
          >
            {loading ? "Getting title…" : "Make a song line"}
          </button>
        </div>
      )}
      {warning && <small role="status">{warning}</small>}
    </div>
  );
}

export function GroupLineForm({
  initial,
  compact,
  musicFirst,
  busy,
  onSave,
}: {
  initial: string;
  compact?: boolean;
  musicFirst?: boolean;
  busy: boolean;
  onSave: (line: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className={compact ? "quick-line" : "memory-editor"}
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSave(value.trim());
      }}
    >
      {compact && (
        <div className="quick-line-title">
          <Dice5 size={20} />
          <h3>One line for the credits</h3>
        </div>
      )}
      <PalettePicker
        kind="group"
        musicFirst={musicFirst}
        value={value}
        onPick={setValue}
        disabled={busy}
      />
      {compact && value && (
        <p className="picked-line" role="status">
          {value}
        </p>
      )}
      <details
        open={compact && !musicFirst ? undefined : true}
        className="custom-line"
      >
        <summary>Write your own or use a song</summary>
        <label>
          {compact ? "Suggested line" : "Your memory"}
          <textarea
            name="text"
            aria-label={compact ? "Suggested line" : "Your memory"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={180}
            rows={2}
            placeholder="Write a memory or roll for an idea"
          />
        </label>
        <LineDice
          kind="group"
          songFirst={musicFirst}
          value={value}
          onChange={setValue}
          disabled={busy}
        />
      </details>
      <button
        className={compact ? "small primary" : "primary wide"}
        disabled={busy || !value.trim()}
      >
        {busy ? "Saving…" : compact ? "Use this line" : "Save memory"}
      </button>
      <small>
        {compact
          ? "Only your chosen line appears in the recap."
          : "Shown without your name when the host reveals the recap."}
      </small>
    </form>
  );
}
