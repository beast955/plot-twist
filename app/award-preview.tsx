import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { crewAwards as awards } from "../lib/shared";
import { artColors, AwardStamp } from "./award-art";
export function AwardPreview() {
  const [index, setIndex] = useState(0);
  const change = (step: number) =>
    setIndex((i) => (i + awards.length + step) % awards.length);
  return (
    <section
      className="lineup"
      id="awards"
      aria-label="Preview the group awards"
    >
      <div className="lineup-copy">
        <h2>
          Meet the awards<span>.</span>
        </h2>
        <p>
          Try one of these awards, or write one that only your group chat would understand.
        </p>
        <div className="deck-controls">
          <button
            className="icon"
            aria-label="Previous award preview"
            onClick={() => change(-1)}
          >
            <ChevronLeft />
          </button>
          <span>
            {index + 1} / {awards.length}
          </span>
          <button
            className="icon"
            aria-label="Next award preview"
            onClick={() => change(1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="deck-shell">
        <div className="deck-back" style={artColors(index + 1)} />
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            className="ticket"
            key={index}
            style={artColors(index)}
            initial={{ rotate: -3, y: 10, opacity: 0 }}
            animate={{ rotate: 0, y: 0, opacity: 1 }}
            exit={{ rotate: 3, y: -8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 26 }}
            aria-live="polite"
          >
            <div className="ticket-stub">
              <AwardStamp index={index} />
            </div>
            <div className="ticket-main">
              <h3>{awards[index][0]}</h3>
              <p>{awards[index][1]}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
