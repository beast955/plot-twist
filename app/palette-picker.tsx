"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Compass,
  Heart,
  Headphones,
  Dices,
  Sparkles,
  Check,
} from "lucide-react";
import deck from "../lib/palette-content.json";
import prepared from "../lib/generated-palette.json";

type Vibe = keyof typeof deck;
type Kind = "friend" | "group";
const vibes: Vibe[] = ["sidequest", "softspot", "onaux"];
const icons = { sidequest: Compass, softspot: Heart, onaux: Headphones };
const languages = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};
type Session = {
  prompt: (p: string, opt: { signal: AbortSignal }) => Promise<string>;
  destroy: () => void;
};
type Model = {
  availability: (o: typeof languages) => Promise<string>;
  create: (o: typeof languages & { signal: AbortSignal }) => Promise<Session>;
};
const localModel = () =>
  (window as Window & { LanguageModel?: Model }).LanguageModel;

export function PalettePicker({
  kind,
  value,
  onPick,
  disabled = false,
  musicFirst = false,
}: {
  kind: Kind;
  value: string;
  onPick: (s: string) => void;
  disabled?: boolean;
  musicFirst?: boolean;
}) {
  const [vibe, setVibe] = useState<Vibe>(musicFirst ? "onaux" : "sidequest"),
    [index, setIndex] = useState(0),
    [spin, setSpin] = useState(0),
    [more, setMore] = useState<string[]>(),
    [ready, setReady] = useState(false),
    [available, setAvailable] = useState(false),
    [waiting, setWaiting] = useState(false),
    [notice, setNotice] = useState("");
  const shuffled = useRef<number[]>([]),
    active = useRef<AbortController | null>(null),
    reduced = useReducedMotion();
  const cards = [prepared[vibe][kind], ...deck[vibe][kind]];
  const [question, ...answers] = cards[index];
  useEffect(() => {
    let mounted = true;
    setReady(true);
    if (!musicFirst) {
      try {
        const saved = localStorage.getItem("pt-vibe");
        if (vibes.includes(saved as Vibe)) setVibe(saved as Vibe);
      } catch {}
    }
    localModel()
      ?.availability(languages)
      .then((s) => {
        if (mounted) setAvailable(s === "available");
      })
      .catch(() => {});
    return () => {
      mounted = false;
      active.current?.abort();
    };
  }, [musicFirst]);
  function chooseVibe(next: Vibe) {
    if (next === vibe) return;
    setVibe(next);
    try {
      localStorage.setItem("pt-vibe", next);
    } catch {}
    setIndex(0);
    setMore(undefined);
    setNotice("");
    shuffled.current = [];
  }
  function roll() {
    if (!shuffled.current.length) {
      const rest = cards.map((_, i) => i).filter((i) => i !== index);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      shuffled.current = rest;
    }
    setIndex(shuffled.current.pop()!);
    setSpin((s) => s + 1);
    setMore(undefined);
    setNotice("");
  }
  async function remix() {
    const model = localModel();
    if (!model || waiting) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(10000),
    ]);
    let session: Session | undefined;
    setWaiting(true);
    setNotice("");
    try {
      session = await model.create({ ...languages, signal });
      const result = await session.prompt(
        "Give two different, kind answers to this friend-group game question. Each answer must be a natural first-person line of under 115 characters, in English. Exactly two lines, no numbering or explanation. No names or lyrics. Vibe: " +
          deck[vibe].label +
          ". Question: " +
          question,
        { signal },
      );
      const lines = result
        .trim()
        .split(/\n+/)
        .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim());
      if (
        lines.length !== 2 ||
        lines[0] === lines[1] ||
        lines.some((l) => !l || l.length > 150)
      )
        throw Error();
      if (!signal.aborted) setMore(lines);
    } catch {
      if (!controller.signal.aborted)
        setNotice("Try the two ready picks or roll another question.");
    } finally {
      session?.destroy();
      if (!controller.signal.aborted) setWaiting(false);
    }
  }
  return (
    <section
      className="palette"
      aria-label="Personality palette"
      data-vibe={vibe}
    >
      <div className="palette-label">Pick your vibe</div>
      <div className="vibe-tabs">
        {vibes.map((v) => {
          const Icon = icons[v];
          return (
            <button
              type="button"
              key={v}
              aria-pressed={vibe === v}
              disabled={!ready || disabled || waiting}
              onClick={() => chooseVibe(v)}
            >
              <Icon size={17} />
              {deck[v].label}
            </button>
          );
        })}
      </div>
      <div className="vibe-question">
        <h3 aria-live="polite">{question}</h3>
        <button
          type="button"
          aria-label="Roll a new question"
          title="Roll a new question"
          onClick={roll}
          disabled={!ready || disabled || waiting}
        >
          <motion.span
            key={spin}
            animate={
              spin && !reduced ? { rotate: [-22, 20, -10, 0] } : { rotate: 0 }
            }
          >
            <Dices size={21} />
          </motion.span>
        </button>
      </div>
      <div className="vibe-answers">
        {(more ?? answers).map((line) => (
          <button
            type="button"
            key={line}
            className="vibe-answer"
            aria-pressed={value === line}
            disabled={!ready || disabled || waiting}
            onClick={() => onPick(line)}
          >
            <span>{line}</span>
            <i aria-hidden="true">{value === line && <Check size={14} />}</i>
          </button>
        ))}
      </div>
      {available && (
        <button
          type="button"
          className="song-toggle"
          onClick={remix}
          disabled={!ready || disabled || waiting}
        >
          <Sparkles size={15} />
          {waiting ? "Remixing…" : "Remix these choices on device"}
        </button>
      )}
      {notice && <small role="status">{notice}</small>}
    </section>
  );
}
