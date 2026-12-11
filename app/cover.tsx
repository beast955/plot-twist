import {
  Play,
  UsersRound,
  Trophy,
  Clapperboard,
  Link2,
  LockKeyhole,
  Plus,
  Pause,
  Star,
  Copy,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { awards } from "../lib/shared";
import { PalettePicker } from "./palette-picker";
import { LineDice } from "./line-dice";
import { AwardPreview } from "./award-preview";
import { RecapPrint } from "./recap-print";
export function Cover({
  create,
  preview,
  join,
  resume,
}: {
  create: () => void;
  preview: () => void;
  join: () => void;
  resume?: () => void;
}) {
  const reduced = useReducedMotion();
  const [chatLine, setChatLine] = useState(""),
    [copied, setCopied] = useState(false);
  async function shareLine() {
    try {
      if (navigator.share) await navigator.share({ text: chatLine });
      else {
        await navigator.clipboard.writeText(chatLine);
        setCopied(true);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copy this line", chatLine);
    }
  }
  const [paused, setPaused] = useState(false);
  return (
    <>
      <div className="filmstrip">
        <a
          className="strip-label"
          href="#awards"
          onClick={(event) => {
            event.preventDefault();
            document
              .getElementById("awards")
              ?.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
          }}
        >
          <Trophy size={16} /> <span>Award lineup</span>
        </a>
        <div className="strip-window" aria-hidden="true">
          <div className={"strip-track" + (paused ? " still" : "")}>
            {[0, 1].map((copy) => (
              <div className="strip-loop" key={copy}>
                {awards.map(([name]) => (
                  <span key={name}>
                    <Star size={15} fill="currentColor" />
                    {name}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <button
          className="strip-toggle"
          aria-label={paused ? "Play moving awards" : "Pause moving awards"}
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
      <section className={"hero premiere" + (paused ? " motion-paused" : "")}>
        <div className="intro">
          <div className="edition">
            <span /> THE 2026 FRIEND GROUP RECAP
          </div>
          <h1>
            Your crew.
            <br />
            <em>
              The movie.
              <svg viewBox="0 0 360 30" aria-hidden="true">
                <motion.path
                  initial={reduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6, delay: 0.18 }}
                  d="M4 23Q166 -6 354 14Q209 7 86 26"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </em>
          </h1>
          <p>
            Vote for a friend, roll a line for the credits, and replay your year
            together.
          </p>
          <div className="actions">
            <motion.button
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.96 }}
              className="primary"
              onClick={create}
            >
              <Plus />
              Create a group
            </motion.button>
            <LineDice
              homepage
              kind="group"
              value={chatLine}
              onChange={(line) => {
                setChatLine(line);
                setCopied(false);
              }}
            />
          </div>
          {chatLine && (
            <div className="chat-roll-result">
              <PalettePicker
                kind="group"
                value={chatLine}
                onPick={(line) => {
                  setChatLine(line);
                  setCopied(false);
                }}
              />
              <p aria-live="polite">{chatLine}</p>
              <button onClick={shareLine}>
                <Copy size={16} />
                {copied ? "Copied!" : "Share this line"}
              </button>
            </div>
          )}
          <div className="sample-shortcut home-links">
            <a className="plain preview personal-link" href="/play">
              Try the palette
            </a>
            <a className="plain preview personal-link" href="/awards">
              <Star size={16} />
              Get my award link
            </a>
            <button className="plain preview" onClick={preview}>
              <Play fill="currentColor" />
              See a sample
            </button>
          </div>
          {resume ? (
            <button className="link resume" onClick={resume}>
              Return to my group
            </button>
          ) : (
            <div className="hint">
              <LockKeyhole size={15} /> Invite only <i /> No account needed
            </div>
          )}
          <button className="mobileJoin link" onClick={join}>
            Have an invite? Join a group
          </button>
        </div>
        <RecapPrint title="The usual suspects." caption="Sample recap">
          <button
            className="print-play"
            onClick={preview}
            aria-label="Play the sample recap"
          >
            <Play size={16} fill="currentColor" /> Play sample
          </button>
        </RecapPrint>
      </section>
      <AwardPreview />
      <section className="steps" id="how">
        <h2>How it works</h2>
        <div className="row">
          {[
            [
              UsersRound,
              "Get the gang in",
              "Start a group and drop the invite link in your chat.",
            ],
            [
              Trophy,
              "Cast your votes",
              "Pick friends for awards and add a favourite memory.",
            ],
            [
              Clapperboard,
              "Roll the recap",
              "The host reveals the results. Relive it one story at a time.",
            ],
          ].map(([Icon, title, desc], i) => {
            const Symbol = Icon as typeof Link2;
            return (
              <article key={i}>
                <div className="badge">
                  <Symbol size={29} strokeWidth={2.1} />
                </div>
                <div>
                  <h3>{String(title)}</h3>
                  <p>{String(desc)}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
