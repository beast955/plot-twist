"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Dice5, Music2, Sparkles } from "lucide-react";
import { groupLines, friendLines } from "../lib/line-decks";

type LocalSession = {
  prompt: (input: string, options: { signal: AbortSignal }) => Promise<string>;
  destroy: () => void;
};
type LocalModel = {
  availability: (options: typeof language) => Promise<string>;
  create: (
    options: typeof language & { signal: AbortSignal },
  ) => Promise<LocalSession>;
};
const language = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};
export function LineDice({
  kind,
  value,
  onChange,
  disabled = false,
  homepage = false,
}: {
  kind: "group" | "friend";
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  homepage?: boolean;
}) {
  const deck = kind === "group" ? groupLines : friendLines;
  const remaining = useRef<string[]>([]);
  const [turn, setTurn] = useState(0),
    [song, setSong] = useState(""),
    [songOpen, setSongOpen] = useState(false),
    [loading, setLoading] = useState(false),
    [warning, setWarning] = useState(""),
    [canRemix, setCanRemix] = useState(false),
    [seed, setSeed] = useState("");
  const latest = useRef(value);
  latest.current = value;
  const active = useRef<AbortController | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    let here = true;
    const model = (window as Window & { LanguageModel?: LocalModel })
      .LanguageModel;
    model
      ?.availability(language)
      .then((status) => {
        if (here) setCanRemix(status === "available");
      })
      .catch(() => {});
    return () => {
      here = false;
      active.current?.abort();
    };
  }, []);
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
    setSeed(line);
    onChange(line);
  }
  async function music() {
    let title = song.trim();
    if (!title) return;
    setWarning("");
    setSeed("");
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    try {
      if (/^https?:\/\//i.test(title)) {
        const r = await fetch("/api/song", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: title }),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8000),
          ]),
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
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  async function remix() {
    const model = (window as Window & { LanguageModel?: LocalModel })
      .LanguageModel;
    if (!model || !seed) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(9000),
    ]);
    let session: LocalSession | undefined;
    setLoading(true);
    setWarning("");
    try {
      session = await model.create({ ...language, signal });
      const result = (
        await session.prompt(
          "Rephrase this friendly " +
            (kind === "group" ? "group recap line" : "award for a friend") +
            " in one playful sentence under 125 characters. Return only the sentence. Avoid invented personal details, sensitive traits, insults, or names. Line: " +
            seed,
          { signal },
        )
      )
        .trim()
        .replace(/^["“]|["”]$/g, "");
      if (!result || result.length > 150 || /[\r\n]/.test(result))
        throw Error();
      if (latest.current === value && !controller.signal.aborted)
        onChange(result);
    } catch {
      if (!controller.signal.aborted)
        setWarning("That remix didn’t work. You can roll another line.");
    } finally {
      session?.destroy();
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return (
    <div className="dice-tools">
      <div className="dice-buttons">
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
          {turn ? "Roll again" : homepage ? "Roll for the chat" : "Roll a line"}
        </button>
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
        {canRemix && seed && (
          <button
            type="button"
            className="song-toggle"
            disabled={disabled || loading}
            onClick={remix}
          >
            <Sparkles size={16} />
            Remix on device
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
  busy,
  onSave,
}: {
  initial: string;
  compact?: boolean;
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
      <label>
        {compact ? "Suggested line" : "Your memory"}
        <textarea
          name="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={180}
          required
          rows={2}
          placeholder="Write a memory or roll for an idea"
        />
      </label>
      <LineDice
        kind="group"
        value={value}
        onChange={setValue}
        disabled={busy}
      />
      <button
        className={compact ? "small primary" : "primary wide"}
        disabled={busy || !value.trim()}
      >
        {busy ? "Saving…" : compact ? "Use this line" : "Save memory"}
      </button>
      <small>
        {compact
          ? "Edit it, reroll, or use it as is. Only the line appears in the recap."
          : "Shown without your name when the host reveals the recap."}
      </small>
    </form>
  );
}
