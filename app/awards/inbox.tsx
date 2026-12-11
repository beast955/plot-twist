"use client";
import Link from "next/link";
import { RecapPrint } from "../recap-print";
import { ThemeLamp } from "../theme-lamp";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  Mail,
  Star,
  Copy,
  Share2,
  RefreshCw,
  Trash2,
  Pause,
  Play,
  ArrowUpRight,
  Trophy,
} from "lucide-react";
import { Recap } from "../recap";
import { PalettePicker } from "../palette-picker";
import { LineDice } from "../line-dice";
import type { InboxView, AwardNote } from "../../lib/inbox";
import { codePattern } from "../../lib/shared";

type Command = Record<string, unknown>;
async function api(body: Command): Promise<InboxView> {
  const response = await fetch("/api/awards", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(16000),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Please try again.");
  return data;
}
function explain(e: unknown) {
  return e instanceof Error && e.name === "Error"
    ? e.message
    : "Couldn’t reach your inbox. Please try again.";
}
export function AwardInboxPage() {
  const [view, setView] = useState<InboxView>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [card, setCard] = useState<AwardNote>(),
    [confirmDelete, setConfirmDelete] = useState(false),
    [text, setText] = useState(""),
    [attempt, setAttempt] = useState(0);
  const requestId = useRef(""),
    lock = useRef(false),
    epoch = useRef(0);
  useEffect(() => {
    let live = true;
    const open = async () => {
      const seq = ++epoch.current;
      setView(undefined);
      setCard(undefined);
      setText("");
      setNotice("");
      setError("");
      setConfirmDelete(false);
      setBusy(false);
      lock.current = false;
      requestId.current = "";
      const id = location.hash.slice(1);
      if (id && !codePattern.test(id)) {
        setError("That award link is incomplete.");
        return;
      }
      try {
        const result = await api(
          id ? { action: "open", id } : { action: "open" },
        );
        if (live && seq === epoch.current) setView(result);
      } catch (e) {
        if (live && seq === epoch.current) setError(explain(e));
      }
    };
    void open();
    window.addEventListener("hashchange", open);
    return () => {
      live = false;
      epoch.current++;
      window.removeEventListener("hashchange", open);
    };
  }, [attempt]);
  async function act(body: Command, message = "") {
    if (lock.current) return;
    const seq = epoch.current;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(body);
      if (seq !== epoch.current) return;
      if (body.action === "delete") {
        location.replace("/awards");
        return;
      }
      setView(result);
      setNotice(message);
    } catch (e) {
      if (seq === epoch.current) setError(explain(e));
    } finally {
      if (seq === epoch.current) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (view?.mode === "create")
      void act({
        action: "create",
        name: new FormData(e.currentTarget).get("name"),
      });
    else if (view?.mode === "send") {
      requestId.current ||= crypto.randomUUID();
      void act({
        action: "send",
        id: view.inbox.id,
        text,
        card: requestId.current,
      });
    }
  };
  async function invite(native: boolean) {
    if (view?.mode !== "owner") return;
    const url = location.origin + "/awards#" + view.inbox.id;
    setNotice("");
    setError("");
    try {
      if (native && navigator.share)
        await navigator.share({
          title: "What award would you give me?",
          text: "Give me an anonymous award in a word or a sentence.",
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        setNotice("Award link copied.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copy your award link", url);
    }
  }
  if (card && view?.mode === "owner")
    return (
      <main className="shell inside">
        <Recap
          singleCard={{
            kind: "award",
            tag: "An anonymous award for " + view.inbox.name,
            title: card.text,
            caption: "From someone who knows you",
          }}
          onExit={() => setCard(undefined)}
        />
      </main>
    );
  return (
    <MotionConfig reducedMotion="user">
      <main className="shell inside inbox-shell">
        <header>
          <Link className="brand" href="/">
            <img src="/plot-twist-mark.svg?v=2" alt="" />
            Plot Twist
          </Link>
          <Link href="/" className="link">
            Group recap
          </Link>
          <ThemeLamp />
        </header>
        <div className="editorial-spread">
          <RecapPrint
            art="award"
            title="For your eyes only."
            caption="Personal awards"
          />
          <section className="panel award-inbox">
            <div className="award-envelope" aria-hidden="true">
              <div className="award-slip">
                <Trophy size={35} />
              </div>
              <span className="envelope-flap" />
              <Star size={20} />
            </div>
            {!view && (
              <>
                <h1>
                  {error ? "Can’t open this link" : "Opening your awards…"}
                </h1>
                {error && (
                  <button
                    className="outline"
                    onClick={() => setAttempt((i) => i + 1)}
                  >
                    Try again
                  </button>
                )}
              </>
            )}
            {view?.mode === "create" && (
              <>
                <h1>
                  What award would your friends <em>give you?</em>
                </h1>
                <p>
                  Drop your link in the chat. Friends send you an anonymous
                  award in a word or a sentence. Only you can open the cards.
                </p>
                <form onSubmit={submit}>
                  <label>
                    Your nickname
                    <input
                      name="name"
                      maxLength={24}
                      required
                      placeholder="What your friends call you"
                      autoComplete="nickname"
                    />
                  </label>
                  <button className="primary wide" disabled={busy}>
                    Make my link <ArrowUpRight />
                  </button>
                </form>
                <small>
                  Come back in this browser to open your inbox. Your cookies are
                  your key.
                </small>
              </>
            )}
            {view?.mode === "send" && (
              <>
                <h1>
                  What award would you give <em>{view.inbox.name}?</em>
                </h1>
                {view.inbox.accepting ? (
                  <>
                    <p>
                      One word or a sentence. Only {view.inbox.name} receives
                      it. They can choose to share the card.
                    </p>
                    <form onSubmit={submit}>
                      <PalettePicker
                        kind="friend"
                        value={text}
                        disabled={busy}
                        onPick={(line) => {
                          setText(line);
                          requestId.current = "";
                        }}
                      />
                      {text && (
                        <p className="picked-line" role="status">
                          {text}
                        </p>
                      )}
                      <details className="custom-line">
                        <summary>Write your own or use a song</summary>
                        <LineDice
                          kind="friend"
                          value={text}
                          disabled={busy}
                          onChange={(line) => {
                            setText(line);
                            requestId.current = "";
                          }}
                        />
                        <label>
                          Your anonymous award
                          <textarea
                            value={text}
                            onChange={(e) => {
                              setText(e.target.value);
                              requestId.current = "";
                            }}
                            maxLength={160}
                            placeholder="For always texting “home safe?”"
                          />
                        </label>
                        <small>
                          Keep it kind. Leave your name off for a surprise.
                        </small>
                      </details>
                      <button
                        className="primary wide"
                        disabled={busy || !text.trim()}
                      >
                        <Mail />
                        Send award
                      </button>
                    </form>
                  </>
                ) : (
                  <p>This inbox is paused.</p>
                )}
              </>
            )}
            {view?.mode === "sent" && (
              <>
                <h1>
                  Sealed and <em>delivered.</em>
                </h1>
                <p>Your award is waiting in {view.name}’s private inbox.</p>
                <a className="primary inbox-cta" href="/awards">
                  Get my own link <ArrowUpRight />
                </a>
              </>
            )}
            {view?.mode === "owner" && (
              <>
                <h1>
                  {view.inbox.name}’s <em>award inbox.</em>
                </h1>
                <p>Ask your friends, “What award would you give me?”</p>
                <div className="inbox-actions">
                  <button className="primary" onClick={() => invite(true)}>
                    <Share2 />
                    Share my link
                  </button>
                  <button className="outline" onClick={() => invite(false)}>
                    <Copy />
                    Copy link
                  </button>
                </div>
                <div className="inbox-heading">
                  <h2>Your cards · {view.cards.length}</h2>
                  <button
                    aria-label="Refresh inbox"
                    className="icon"
                    disabled={busy}
                    onClick={() =>
                      act(
                        { action: "open", id: view.inbox.id },
                        "Inbox refreshed.",
                      )
                    }
                  >
                    <RefreshCw />
                  </button>
                </div>
                {view.cards.length === 0 ? (
                  <p className="empty-inbox">
                    Your first award will appear here. Share your link, then
                    refresh to check for cards.
                  </p>
                ) : (
                  <ul className="inbox-cards">
                    {view.cards.map((item, i) => (
                      <motion.li
                        key={item.id}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        <button
                          className="open-award"
                          onClick={() => setCard(item)}
                        >
                          <Star size={17} />
                          <span>{item.text}</span>
                          <ArrowUpRight size={15} />
                        </button>
                        <button
                          className="icon"
                          aria-label={"Discard award " + (i + 1)}
                          disabled={busy}
                          onClick={() =>
                            act(
                              {
                                action: "discard",
                                id: view.inbox.id,
                                card: item.id,
                              },
                              "Card discarded.",
                            )
                          }
                        >
                          <Trash2 />
                        </button>
                      </motion.li>
                    ))}
                  </ul>
                )}
                <details>
                  <summary>Inbox settings</summary>
                  <p>
                    Only this browser can read your cards. The person writing a
                    card can still give themselves away in the wording.
                  </p>
                  <button
                    className="small outline"
                    disabled={busy}
                    onClick={() =>
                      act({
                        action: "accepting",
                        id: view.inbox.id,
                        value: !view.inbox.accepting,
                      })
                    }
                  >
                    {view.inbox.accepting ? <Pause /> : <Play />}
                    {view.inbox.accepting
                      ? "Pause incoming awards"
                      : "Reopen inbox"}
                  </button>
                  {confirmDelete ? (
                    <div className="inbox-actions">
                      <button
                        className="danger plain"
                        disabled={busy}
                        onClick={() =>
                          act({ action: "delete", id: view.inbox.id })
                        }
                      >
                        Permanently delete inbox
                      </button>
                      <button
                        className="plain"
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="danger plain"
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete inbox
                    </button>
                  )}
                </details>
              </>
            )}
            {notice && <p role="status">{notice}</p>}
            {error && <p role="alert">{error}</p>}
          </section>
        </div>
      </main>
    </MotionConfig>
  );
}
