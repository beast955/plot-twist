import Link from "next/link";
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
import {
  motion,
  useMotionValue,
  useSpring,
  useReducedMotion,
} from "motion/react";
import { useState } from "react";
import { awards } from "../lib/shared";
import { PalettePicker } from "./palette-picker";
import { LineDice } from "./line-dice";
import { AwardPreview } from "./award-preview";
function Cassette() {
  return (
    <svg
      className="sticker cassette"
      viewBox="0 0 122 85"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#182f30" strokeWidth="3.3" strokeLinejoin="round">
        <rect x="7" y="8" width="108" height="69" rx="7" fill="#f19370" />
        <rect x="12" y="13" width="98" height="44" rx="4" fill="#fff5db" />
        <path d="M14 22h94m-88 6h32" stroke="#dc714e" />
        <rect x="26" y="33" width="70" height="18" rx="9" fill="#83ced0" />
        {[38, 84].map((x) => (
          <g key={x}>
            <circle cx={x} cy="42" r="7" fill="#fff4cf" />
            <path
              className="reel-spokes"
              d={`M${x - 4} 42h8m-4-4v8`}
              strokeWidth="2.2"
            />
          </g>
        ))}
        <path d="m26 76 6-13h57l7 13z" fill="#ffa889" />
        <path d="M14 65h2m90 0h2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function PaperPlane() {
  return (
    <svg
      viewBox="0 0 130 60"
      className="paper-plane"
      aria-hidden="true"
      fill="none"
    >
      <path
        d="M3 51c16 3 39-3 39-16 0-11-19-8-18 4 2 16 38 8 60-13"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="4 5"
        strokeLinecap="round"
      />
      <g
        className="plane-fold"
        stroke="#173736"
        strokeWidth="2.7"
        strokeLinejoin="round"
      >
        <path d="m76 20 46-14-16 36-13-12-7 6-1-12z" fill="#fff6d5" />
        <path d="m85 24 37-18-29 24-7 6z" fill="#ffa37d" />
      </g>
    </svg>
  );
}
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
  const tiltX = useMotionValue(0),
    tiltY = useMotionValue(0);
  const rotateX = useSpring(tiltX, { stiffness: 155, damping: 20 });
  const rotateY = useSpring(tiltY, { stiffness: 155, damping: 20 });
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
            Give a friend a title, roll a line for the credits, and replay your year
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
            <Link className="plain preview personal-link" href="/play">
              Try the palette
            </Link>
            <Link className="plain preview personal-link" href="/awards">
              <Star size={16} />
              Get my award link
            </Link>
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
        <motion.div
          initial={{ opacity: 0, rotate: 3, y: 12 }}
          animate={{ opacity: 1, rotate: 0, y: 0 }}
          transition={{ duration: 0.55 }}
          style={{ rotateX, rotateY, transformPerspective: 850 }}
          onPointerMove={(event) => {
            if (reduced || event.pointerType !== "mouse") return;
            const bounds = event.currentTarget.getBoundingClientRect();
            tiltY.set(
              ((event.clientX - bounds.left) / bounds.width - 0.5) * 12,
            );
            tiltX.set(
              -((event.clientY - bounds.top) / bounds.height - 0.5) * 10,
            );
          }}
          onPointerLeave={() => {
            tiltX.set(0);
            tiltY.set(0);
          }}
          className="art cinema-art"
          aria-label="Friends laughing at sunset"
        >
          <div className="backprint" />
          <button
            className="film-poster"
            onClick={preview}
            aria-label="Play the sample recap"
          >
            <img
              src="/friends.jpg"
              alt="Friends laughing together at sunset"
              fetchPriority="high"
            />
            <span className="film-year">2026</span>
            <span className="poster-credits">
              <small>STARRING</small>
              <strong>
                the usual
                <br />
                suspects.
              </strong>
            </span>
            <span className="poster-play">
              <Play size={17} fill="currentColor" /> Play sample
            </span>
          </button>
          <Cassette />
          <PaperPlane />
          <svg aria-hidden="true" className="rays" viewBox="0 0 96 90">
            <path
              d="M16 7 33 39M67 8 51 43M89 56 60 64"
              stroke="currentColor"
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
            />
          </svg>
          <motion.div
            aria-hidden="true"
            className="film-spark"
            initial={{ scale: 0.7, rotate: -18 }}
            animate={
              reduced
                ? { scale: 1 }
                : { scale: [0.7, 1.18, 1], rotate: [-18, 8, 0] }
            }
            transition={{ delay: 0.5, duration: 0.65 }}
          >
            ✦
          </motion.div>
        </motion.div>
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
              "Give a title",
              "Pick a friend, choose a title or write your own.",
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
