"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Compass, Heart, Headphones, Dices, Check } from "lucide-react";
import deck from "../lib/palette-content.json";

type Vibe = keyof typeof deck;
type Kind = "friend" | "group";
const vibes: Vibe[] = ["sidequest", "softspot", "onaux"];
const icons = { sidequest: Compass, softspot: Heart, onaux: Headphones };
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
    [ready, setReady] = useState(false);
  const shuffled = useRef<number[]>([]);
  const reduced = useReducedMotion();
  const cards = deck[vibe][kind];
  const [question, ...answers] = cards[index];
  useEffect(() => {
    setReady(true);
    if (!musicFirst) {
      try {
        const saved = localStorage.getItem("pt-vibe");
        if (vibes.includes(saved as Vibe)) setVibe(saved as Vibe);
      } catch {}
    }
  }, [musicFirst]);
  function chooseVibe(next: Vibe) {
    if (next === vibe) return;
    setVibe(next);
    try {
      localStorage.setItem("pt-vibe", next);
    } catch {}
    setIndex(0);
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
              disabled={!ready || disabled}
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
          disabled={!ready || disabled}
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
        {answers.map((line) => (
          <button
            type="button"
            key={line}
            className="vibe-answer"
            aria-pressed={value === line}
            disabled={!ready || disabled}
            onClick={() => onPick(line)}
          >
            <span>{line}</span>
            <i aria-hidden="true">{value === line && <Check size={14} />}</i>
          </button>
        ))}
      </div>
    </section>
  );
}
