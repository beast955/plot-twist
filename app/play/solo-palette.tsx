"use client";
import { ThemeLamp } from "../theme-lamp";
import { useState } from "react";
import { Share2 } from "lucide-react";
import { PalettePicker } from "../palette-picker";
export function SoloPalette() {
  const [line, setLine] = useState(""),
    [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share) await navigator.share({ text: line });
      else {
        await navigator.clipboard.writeText(line);
        setCopied(true);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copy your line", line);
    }
  }
  return (
    <main className="shell inside">
      <header>
        <a className="brand" href="/">
          <img src="/icon.svg" alt="" />
          Plot Twist
        </a>
        <a className="link" href="/awards">
          My award link
        </a>
        <ThemeLamp />
      </header>
      <section className="panel quick-line solo-palette">
        <h1>
          Your group chat, in <em>one line.</em>
        </h1>
        <PalettePicker
          kind="group"
          value={line}
          onPick={(s) => {
            setLine(s);
            setCopied(false);
          }}
        />
        {!!line && (
          <p className="picked-line" role="status">
            {line}
          </p>
        )}
        <button
          className="primary wide"
          disabled={!line.trim()}
          onClick={share}
        >
          <Share2 />
          {copied ? "Copied!" : "Share my line"}
        </button>
        <details className="custom-line">
          <summary>Write your own</summary>
          <label>
            Your line
            <textarea
              maxLength={180}
              value={line}
              onChange={(e) => {
                setLine(e.target.value);
                setCopied(false);
              }}
            />
          </label>
        </details>
      </section>
    </main>
  );
}
