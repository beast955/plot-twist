"use client";
import { groupPhoto } from "../lib/shared";
import { PhotoPicker } from "./photo-picker";
import { RecapPrint } from "./recap-print";
import { ThemeLamp } from "./theme-lamp";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import {
  Check,
  Copy,
  Link2,
  LockKeyhole,
  Share2,
  Trophy,
  PenLine,
  Sparkles,
  Settings2,
  Clapperboard,
  UsersRound,
  ChevronLeft,
  Heart,
  Trash2,
} from "lucide-react";
import {
  groupAwards,
  awards as starterAwards,
  maxCustomAwards,
  codePattern,
  type Group,
} from "../lib/shared";
import { AwardStamp, artColors } from "./award-art";
import { Cover } from "./cover";
import { GroupLineForm } from "./line-dice";
import { PalettePicker } from "./palette-picker";
import { GroupMusic } from "./music-profiles";
import { playScore, stopScore } from "./recap-music";
import { Recap } from "./recap";

type Screen =
  | "home"
  | "create"
  | "invite"
  | "join"
  | "loading"
  | "group"
  | "settings"
  | "award"
  | "memory"
  | "vote"
  | "sample"
  | "recap"
  | "reveal"
  | "delete"
  | "privacy"
  | "missing";
type Payload = Record<string, unknown>;
async function request(data: Payload): Promise<Group> {
  const r = await fetch(data.photo ? "/api/group?upload=photo" : "/api/group", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(16000),
  });
  const json = await r.json();
  if (!r.ok)
    throw Object.assign(Error(json.error), {
      status: r.status,
      retryMs: Math.max(0, Number(r.headers.get("retry-after")) || 0) * 1000,
    });
  return json;
}
const getCode = (text: string) => text.trim().split("#g/").pop() || "";
const explain = (e: unknown) =>
  (e as { status?: number })?.status
    ? (e as Error).message
    : "Couldn’t connect. Check your signal and try again.";
export default function App() {
  const [screen, setScreen] = useState<Screen>("home"),
    [group, setGroup] = useState<Group>(),
    [last, setLast] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [step, setStep] = useState(0);
  const [musicFirst, setMusicFirst] = useState(false);
  const [draftPhoto, setDraftPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [coverName, setCoverName] = useState("");
  const [roundMode, setRoundMode] = useState<"crew" | "one">("crew");
  const [starter, setStarter] = useState("");
  const serial = useRef(0);
  const reduced = useReducedMotion();
  function go(to: Screen) {
    if (to === "sample" || to === "recap") playScore();
    else stopScore();
    setError("");
    setNotice("");
    setScreen(to);
    window.scrollTo(0, 0);
  }
  function home() {
    serial.current++;
    setBusy(false);
    history.pushState(null, "", "/");
    setGroup(undefined);
    setDraftPhoto(null);
    go("home");
  }
  function remember(id: string) {
    setLast(id);
    try {
      localStorage.setItem("gl-last", id);
    } catch {}
  }
  async function open(id: string) {
    setStarter("");
    if (!codePattern.test(id)) {
      go("invite");
      setError("Paste a valid Plot Twist link or code.");
      return;
    }
    const n = ++serial.current;
    go("loading");
    setBusy(false);
    if (location.hash !== "#g/" + id) history.pushState(null, "", "#g/" + id);
    try {
      const data = await request({ action: "read", id });
      if (n !== serial.current) return;
      setGroup(data);
      if (data.member) remember(id);
      go(data.member ? "group" : "join");
    } catch (e) {
      if (n === serial.current) {
        go("missing");
        setError(explain(e));
      }
    }
  }
  useEffect(() => {
    try {
      setLast(localStorage.getItem("gl-last") || "");
    } catch {}
    function route() {
      if (location.hash.startsWith("#g/")) void open(getCode(location.hash));
      else {
        serial.current++;
        setBusy(false);
        setGroup(undefined);
        go("home");
      }
    }
    route();
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);
  useEffect(() => {
    if (!group || !group.member || group.closed || busy) return;
    let alive = true,
      running = false,
      delay = 8000,
      lastChange = "",
      timer: ReturnType<typeof setTimeout>;
    let earliestRetry = 0;
    const schedule = () => {
      clearTimeout(timer);
      if (alive && !document.hidden)
        timer = setTimeout(
          refresh,
          Math.max(
            earliestRetry - Date.now(),
            delay * (1 + Math.random() * 0.2),
          ),
        );
    };
    const refresh = async () => {
      if (!alive || document.hidden || running) return;
      if (Date.now() < earliestRetry) {
        schedule();
        return;
      }
      running = true;
      const n = serial.current;
      try {
        const data = await request({ action: "read", id: group.id });
        if (alive && n === serial.current) {
          const snapshot = JSON.stringify(data);
          delay = snapshot === lastChange ? Math.min(60000, delay * 2) : 8000;
          lastChange = snapshot;
          setGroup(data);
          if (!data.member) go("join");
          else if (data.closed && screen !== "delete") go("group");
          setNotice((v) => (v.startsWith("Reconnecting") ? "" : v));
        }
      } catch (e) {
        if (alive && n === serial.current) {
          if ((e as { status?: number }).status === 404) {
            go("missing");
            setError(explain(e));
            alive = false;
          } else {
            delay = Math.min(60000, delay * 2);
            earliestRetry =
              Date.now() +
              Math.max(2000, (e as { retryMs?: number }).retryMs || 0);
            setNotice("Reconnecting… Your last saved changes are safe.");
          }
        }
      } finally {
        running = false;
        schedule();
      }
    };
    const onFocus = () => {
      if (!document.hidden) void refresh();
      else clearTimeout(timer);
    };
    schedule();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [group?.id, group?.closed, group?.member?.id, busy, screen]);
  async function mutate(
    action: string,
    fields: Payload = {},
    to: Screen = "group",
    message = "",
  ) {
    if (busy || (action === "create" && photoBusy)) return;
    const n = ++serial.current;
    if (action === "reveal") playScore();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await request({
        action,
        ...(action === "create" ? {} : { id: group?.id }),
        ...fields,
      });
      if (n !== serial.current) return;
      if (action === "delete") {
        remember("");
        home();
        setNotice("Group deleted.");
        return;
      }
      if (action === "create") {
        setDraftPhoto(null);
        history.pushState(null, "", "#g/" + data.id);
      }
      remember(data.id);
      setGroup(data);
      if (action === "vote" && to === "vote") setStep(step + 1);
      go(to);
      setNotice(message);
    } catch (e) {
      if (n === serial.current) {
        if (action === "reveal") stopScore();
        setError(explain(e));
      }
    } finally {
      if (n === serial.current) setBusy(false);
    }
  }
  const g = group!,
    awards = groupAwards(g),
    members = g?.members || [],
    voted = Object.keys(g?.votes || {}).length;
  const invite = g ? location.origin + "/#g/" + g.id : "";
  async function copy(share = false) {
    try {
      if (share && navigator.share)
        await navigator.share({ title: "Join " + g.name, url: invite });
      else {
        await navigator.clipboard.writeText(invite);
        setNotice("Invite link copied!");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copy this private link", invite);
    }
  }
  const back = () => (g?.member ? go("group") : home());
  const form =
    (handler: (data: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      handler(new FormData(e.currentTarget));
    };
  const submit = (label: string) => (
    <button className="primary wide" disabled={busy || photoBusy}>
      {busy ? "Saving…" : label}
    </button>
  );
  const nickname = (
    <label>
      Your nickname
      <input
        name="nickname"
        required
        maxLength={24}
        placeholder="What your friends call you"
        autoComplete="nickname"
      />
    </label>
  );
  const sharing = (
    <label className="switch">
      <input
        type="checkbox"
        name="sharing"
        defaultChecked={g?.sharing ?? true}
      />
      Allow members to save and share story cards
    </label>
  );
  const showBack = !["home", "group", "loading", "sample", "recap"].includes(
    screen,
  );
  const story = screen === "sample" || screen === "recap";
  return (
    <MotionConfig reducedMotion="user">
      <audio id="recap-score" src="/recap-score.m4a" loop preload="none" />
      <main className={screen === "home" ? "shell" : "shell inside"}>
        {!story && (
          <header>
            <button className="brand" onClick={home}>
              <img src="/plot-twist-mark.svg?v=2" alt="" />
              Plot Twist
            </button>
            {screen === "home" ? (
              <nav>
                <a
                  href="#how"
                  onClick={(e) => {
                    e.preventDefault();
                    document.querySelector("#how")?.scrollIntoView({
                      behavior: reduced ? "instant" : "smooth",
                    });
                  }}
                >
                  How it works
                </a>
                <button className="outline" onClick={() => go("invite")}>
                  <Link2 size={18} /> Join a group
                </button>
              </nav>
            ) : (
              <button className="plain" onClick={home}>
                Home
              </button>
            )}
            <ThemeLamp />
          </header>
        )}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={screen}
            initial={{ opacity: 0, y: 9 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {screen === "home" ? (
              <>
                <Cover
                  create={() => go("create")}
                  preview={() => go("sample")}
                  join={() => go("invite")}
                  resume={last ? () => open(last) : undefined}
                />
                <footer>
                  Plot Twist © 2026
                  <button className="plain" onClick={() => go("privacy")}>
                    Privacy
                  </button>
                </footer>
                {notice && <p role="status">{notice}</p>}
              </>
            ) : story ? (
              <Recap group={screen === "recap" ? g : undefined} onExit={back} />
            ) : (
              <div className="editorial-spread">
                <RecapPrint
                  photo={
                    screen === "create"
                      ? draftPhoto
                        ? "data:image/jpeg;base64," + draftPhoto
                        : undefined
                      : groupPhoto(g)
                  }
                  art={
                    screen === "vote" || screen === "award"
                      ? "award"
                      : screen === "memory"
                        ? "dice"
                        : "photo"
                  }
                  title={
                    screen === "create"
                      ? coverName.trim() || "Your crew."
                      : g?.name || "Your crew."
                  }
                  caption={
                    screen === "create" ? "Your cover preview" : "Group recap"
                  }
                />
                <section className={"panel panel-" + screen}>
                  {showBack && (
                    <button className="small plain back" onClick={back}>
                      <ChevronLeft />
                      Back
                    </button>
                  )}
                  {screen === "loading" && <p>Opening your group…</p>}
                  {screen === "missing" && (
                    <>
                      <h2>Can’t open this group</h2>
                      <button
                        className="outline"
                        onClick={() => open(getCode(location.hash))}
                      >
                        Try again
                      </button>
                    </>
                  )}
                  {screen === "create" && (
                    <>
                      <h2>
                        Start a <em>group.</em>
                      </h2>
                      <p>
                        Give your crew a name and we’ll make a private invite
                        link.
                      </p>
                      <form
                        onSubmit={form((d) =>
                          mutate("create", {
                            ...(draftPhoto && { photo: draftPhoto }),
                            awardMode: roundMode,
                            firstAward: Number(d.get("firstAward") || 0),
                            name: d.get("name"),
                            nickname: d.get("nickname"),
                            sharing: d.has("sharing"),
                          }),
                        )}
                      >
                        <label>
                          Group name
                          <input
                            name="name"
                            required
                            maxLength={40}
                            value={coverName}
                            onChange={(e) => setCoverName(e.target.value)}
                            placeholder="The Sunday Club"
                          />
                        </label>
                        {nickname}
                        <label>
                          Awards in this round
                          <select
                            name="awardMode"
                            value={roundMode}
                            onChange={(e) =>
                              setRoundMode(
                                e.target.value === "one" ? "one" : "crew",
                              )
                            }
                          >
                            <option value="crew">
                              One category per group member
                            </option>
                            <option value="one">
                              Just one award for the whole group
                            </option>
                          </select>
                        </label>
                        {roundMode === "one" && (
                          <label>
                            Choose your award
                            <select name="firstAward" defaultValue={0}>
                              {starterAwards.map(([title], i) => (
                                <option key={title} value={i}>
                                  {title}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <PhotoPicker
                          hasPhoto={!!draftPhoto}
                          disabled={busy || photoBusy}
                          onPhoto={setDraftPhoto}
                          onProcessing={setPhotoBusy}
                        />
                        {sharing}
                        <small>
                          Keep this browser’s cookies. They give you host
                          access, and there’s no account recovery.
                        </small>
                        {submit("Create group")}
                      </form>
                    </>
                  )}
                  {screen === "invite" && (
                    <>
                      <h2>Join a group</h2>
                      <form
                        onSubmit={form((d) =>
                          open(getCode(String(d.get("code")))),
                        )}
                      >
                        <label>
                          Invite link or code
                          <input
                            required
                            name="code"
                            autoCapitalize="none"
                            autoCorrect="off"
                            placeholder="Paste your invite here"
                          />
                        </label>
                        {submit("Continue")}
                      </form>
                    </>
                  )}
                  {screen === "join" && (
                    <>
                      <div className="edition">YOU’RE INVITED</div>
                      <h2>{g.name}</h2>
                      {g.locked ? (
                        <p>
                          {g.closed
                            ? "This recap is for existing members."
                            : "The host has paused new invites."}{" "}
                          If you already joined, use your original browser.
                        </p>
                      ) : (
                        <form
                          onSubmit={form((d) =>
                            mutate(
                              "join",
                              {
                                nickname: d.get("nickname"),
                                ...(starter && { starter }),
                              },
                              "group",
                              starter ? "Your line is in the recap." : "",
                            ),
                          )}
                        >
                          <PalettePicker
                            kind="group"
                            value={starter}
                            onPick={setStarter}
                            disabled={busy}
                          />
                          {starter && (
                            <p className="picked-line">
                              Your pick · {starter}{" "}
                              <button
                                type="button"
                                className="link"
                                onClick={() => setStarter("")}
                              >
                                Clear
                              </button>
                            </p>
                          )}
                          {nickname}
                          <small>
                            Your nickname is visible to members. Votes stay
                            private. Use this browser to return.
                          </small>
                          {submit(
                            starter ? "Join & save my pick" : "Join group",
                          )}
                        </form>
                      )}
                    </>
                  )}
                  {screen === "group" && (
                    <>
                      <div className="roomTop">
                        <span className="edition">
                          {g.closed ? "2026 RECAP" : "2026 · GROUP ROOM"}
                        </span>
                        {g.host && (
                          <button
                            className="icon"
                            aria-label="Host settings"
                            onClick={() => go("settings")}
                          >
                            <Settings2 />
                          </button>
                        )}
                      </div>
                      <h2>{g.name}</h2>
                      <p>
                        Signed in as <strong>{g.member?.name}</strong>
                        {g.host ? " · Host" : ""}
                      </p>
                      {g.closed ? (
                        <>
                          <div className="banner">
                            <Clapperboard /> Your recap is ready!
                          </div>
                          <button
                            className="primary wide"
                            onClick={() => go("recap")}
                          >
                            Play recap
                          </button>
                          <small>
                            Only members can view the recap. Card sharing is{" "}
                            {g.sharing ? "on" : "off"}.
                          </small>
                        </>
                      ) : (
                        <>
                          {!g.locked ? (
                            <div className="invite">
                              <div>
                                <b>Invite your friends</b>
                                <small>Anyone with the link can join.</small>
                              </div>
                              <button
                                className="icon"
                                aria-label="Copy invite link"
                                onClick={() => copy()}
                              >
                                <Copy />
                              </button>
                              <button
                                className="icon"
                                aria-label="Share invite link"
                                onClick={() => copy(true)}
                              >
                                <Share2 />
                              </button>
                            </div>
                          ) : (
                            <small>New invites are paused.</small>
                          )}
                          {!g.memory && (
                            <GroupLineForm
                              key={g.id}
                              compact
                              busy={busy}
                              initial=""
                              onSave={(text) =>
                                mutate(
                                  "memory",
                                  { text },
                                  "group",
                                  "Your line is in the recap.",
                                )
                              }
                            />
                          )}
                          {voted === 0 &&
                            members.length > 1 &&
                            members.length <= 6 && (
                              <div className="quick-pick">
                                <h3>Quick vote · {awards[0][0]}</h3>
                                <p>{awards[0][1]}</p>
                                <div className="quick-names">
                                  {members
                                    .filter((m) => m.id !== g.member?.id)
                                    .map((m) => (
                                      <button
                                        className="small outline"
                                        key={m.id}
                                        disabled={busy}
                                        onClick={() =>
                                          mutate(
                                            "vote",
                                            {
                                              index: 0,
                                              title: awards[0][0],
                                              target: m.id,
                                            },
                                            "group",
                                            "Vote saved. You can stop here.",
                                          )
                                        }
                                      >
                                        {m.name}
                                      </button>
                                    ))}
                                </div>
                              </div>
                            )}
                          {g.awardMode && (
                            <small>
                              {g.awardMode === "one"
                                ? "One award for the whole group."
                                : "One category per member. You can vote in just one."}
                            </small>
                          )}
                          <h3>
                            <UsersRound size={18} /> Members · {members.length}
                            /30
                          </h3>
                          <div className="chips">
                            {members.map((m) => (
                              <motion.span
                                key={m.id}
                                initial={{ scale: 0.88, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                              >
                                {m.name}
                                {m.id === g.member?.id ? " (you)" : ""}
                              </motion.span>
                            ))}
                          </div>
                          <button
                            className="primary wide"
                            disabled={members.length < 2}
                            onClick={() => {
                              setStep(
                                voted === awards.length
                                  ? 0
                                  : awards.findIndex((_, i) => !g.votes?.[i]),
                              );
                              go("vote");
                            }}
                          >
                            <Trophy />
                            {voted === awards.length
                              ? "Review votes"
                              : voted
                                ? "Continue voting"
                                : "Vote on awards"}{" "}
                            · {voted}/{awards.length}
                          </button>
                          <button
                            className="outline wide"
                            onClick={() => {
                              setMusicFirst(false);
                              go("memory");
                            }}
                          >
                            <PenLine />
                            {g.memory ? "Edit your memory" : "Add a memory"}
                          </button>
                          <div className="writers-room">
                            <div className="writers-heading">
                              <Sparkles aria-hidden="true" />
                              <h3>Custom awards</h3>
                            </div>
                            {g.customCount ? (
                              <div className="custom-picks">
                                {(
                                  g.customSlots ??
                                  awards.map((_, i) => i).slice(-g.customCount)
                                ).map((i) => (
                                  <button
                                    className="award-chip"
                                    key={i}
                                    disabled={members.length < 2}
                                    onClick={() => {
                                      setStep(i);
                                      go("vote");
                                    }}
                                  >
                                    {awards[i][0]}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <p>Got a category only your crew would get?</p>
                            )}
                            {(g.customCount ?? 0) < maxCustomAwards &&
                              (!g.awardMode || !!g.availableSlots?.length) && (
                                <button
                                  className="small outline"
                                  onClick={() => go("award")}
                                >
                                  <PenLine size={16} /> Create an award
                                </button>
                              )}
                          </div>
                          <div className="bottom">
                            <p>
                              {members.length === 1
                                ? "Invite a friend to start voting."
                                : g.entries +
                                  " of " +
                                  members.length +
                                  " have voted. " +
                                  (g.host
                                    ? "Two voters unlock the reveal."
                                    : "The host will reveal your recap.")}
                            </p>
                            {g.host && (
                              <button
                                className="link"
                                disabled={(g.entries || 0) < 2}
                                onClick={() => go("reveal")}
                              >
                                Close voting & reveal
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </>
                  )}
                  {screen === "group" && g.member && (
                    <GroupMusic
                      key={g.id}
                      members={members}
                      me={
                        members.find((m) => m.id === g.member?.id) ?? g.member
                      }
                      busy={busy}
                      onMusicMemory={
                        g.closed
                          ? undefined
                          : () => {
                              setMusicFirst(true);
                              go("memory");
                            }
                      }
                      onSave={(service, url) =>
                        mutate(
                          "musicProfile",
                          { service, url },
                          "group",
                          url
                            ? "Music profile shared with your group."
                            : "Music profile removed.",
                        )
                      }
                    />
                  )}
                  {screen === "vote" && (
                    <>
                      <div className="edition">
                        AWARD {step + 1} OF {awards.length}
                      </div>
                      <label className="award-picker">
                        Jump to an award
                        <select
                          value={step}
                          disabled={busy}
                          onChange={(event) =>
                            setStep(Number(event.target.value))
                          }
                        >
                          {awards.map(([title], i) => (
                            <option key={i} value={i}>
                              {i + 1}. {title}
                              {g.votes?.[i] ? " ✓" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <motion.div
                        key={step}
                        initial={{ x: 16, rotate: 1.5, opacity: 0 }}
                        animate={{ x: 0, rotate: 0, opacity: 1 }}
                        transition={{
                          type: "spring",
                          stiffness: 320,
                          damping: 28,
                        }}
                      >
                        <div className="ballot-poster" style={artColors(step)}>
                          <AwardStamp index={step} />
                          <h2>{awards[step][0]}</h2>
                          <p>{awards[step][1]}</p>
                        </div>
                        {members
                          .filter((m) => m.id !== g.member?.id)
                          .map((m) => (
                            <motion.button
                              key={m.id}
                              whileTap={{ scale: 0.97 }}
                              aria-pressed={g.votes?.[step] === m.id}
                              className={
                                "candidate " +
                                (g.votes?.[step] === m.id ? "chosen" : "")
                              }
                              disabled={busy}
                              onClick={() =>
                                mutate(
                                  "vote",
                                  {
                                    index: step,
                                    title: awards[step][0],
                                    target: m.id,
                                  },
                                  step === awards.length - 1 ? "group" : "vote",
                                  step === awards.length - 1
                                    ? "Vote saved."
                                    : "",
                                )
                              }
                            >
                              <span
                                aria-hidden="true"
                                className="avatar"
                                style={artColors(members.indexOf(m))}
                              >
                                {Array.from(m.name)[0]}
                              </span>
                              <span>{m.name}</span>
                              {g.votes?.[step] === m.id && <Check />}
                            </motion.button>
                          ))}
                      </motion.div>
                      <small>
                        Tap to save. Only you see your choices. You can change
                        them until the reveal.
                      </small>
                      <div className="rowNav">
                        <button
                          className="link"
                          disabled={!step || busy}
                          onClick={() => setStep(step - 1)}
                        >
                          Previous
                        </button>
                        <button
                          className="link"
                          disabled={busy}
                          onClick={() =>
                            step === awards.length - 1
                              ? go("group")
                              : setStep(step + 1)
                          }
                        >
                          {step === awards.length - 1 ? "Finish" : "Skip"}
                        </button>
                      </div>
                    </>
                  )}
                  {screen === "award" && (
                    <>
                      <div className="edition">
                        <Sparkles size={16} /> CUSTOM AWARD
                      </div>
                      <h2>Write an award</h2>
                      <p>
                        Think of something you love about your friends. Everyone
                        in the group can vote on it.
                      </p>
                      <form
                        onSubmit={form((d) =>
                          mutate(
                            "addAward",
                            {
                              title: d.get("title"),
                              prompt: d.get("prompt"),
                              ...(g.awardMode && {
                                slot: Number(d.get("slot")),
                                previousTitle:
                                  awards[Number(d.get("slot"))]?.[0],
                              }),
                            },
                            "group",
                            "Award added to the ballot.",
                          ),
                        )}
                      >
                        {g.awardMode && (
                          <label>
                            Replace an unused category
                            <select
                              name="slot"
                              required
                              defaultValue={g.availableSlots?.at(-1)}
                            >
                              {g.availableSlots?.map((i) => (
                                <option key={i} value={i}>
                                  {awards[i][0]}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label>
                          Award name
                          <input
                            name="title"
                            required
                            maxLength={40}
                            placeholder="The Midnight Pancake MVP"
                          />
                        </label>
                        <label>
                          Voting question
                          <input
                            name="prompt"
                            required
                            maxLength={90}
                            placeholder="Who turns a late-night craving into a feast?"
                          />
                        </label>
                        <small>
                          Keep it kind. Once added, the award stays on this
                          group’s ballot.
                        </small>
                        {submit("Add to ballot")}
                      </form>
                    </>
                  )}
                  {screen === "memory" && (
                    <>
                      <h2>Remember when…</h2>
                      <p>
                        Pick one story everyone will smile about. Leave out
                        anything private.
                      </p>
                      <GroupLineForm
                        key={g.id}
                        initial={g.memory || ""}
                        musicFirst={musicFirst}
                        busy={busy}
                        onSave={(text) =>
                          mutate("memory", { text }, "group", "Memory saved.")
                        }
                      />
                      {g.memory && (
                        <button
                          className="danger plain"
                          disabled={busy}
                          onClick={() =>
                            mutate(
                              "memory",
                              { text: "" },
                              "group",
                              "Memory removed.",
                            )
                          }
                        >
                          Remove memory
                        </button>
                      )}
                    </>
                  )}
                  {screen === "settings" && g.host && (
                    <>
                      <h2>Host settings</h2>
                      <PhotoPicker
                        hasPhoto={!!g.photoVersion}
                        disabled={busy || photoBusy}
                        onProcessing={setPhotoBusy}
                        onPhoto={(photo) => {
                          void mutate(
                            "photo",
                            { photo },
                            "settings",
                            photo
                              ? "Group photo saved."
                              : "Group photo removed.",
                          );
                        }}
                      />
                      {!g.closed && (
                        <form
                          onSubmit={form((d) =>
                            mutate(
                              "settings",
                              {
                                locked: d.has("locked"),
                                sharing: d.has("sharing"),
                              },
                              "group",
                              "Settings saved.",
                            ),
                          )}
                        >
                          <label className="switch">
                            <input
                              type="checkbox"
                              name="locked"
                              defaultChecked={g.locked}
                            />
                            Pause new joins
                          </label>
                          {sharing}
                          <small>
                            Sharing controls the save and share buttons. Members
                            can still take screenshots.
                          </small>
                          {submit("Save settings")}
                        </form>
                      )}
                      <button
                        className="plain danger"
                        onClick={() => go("delete")}
                      >
                        <Trash2 />
                        Delete group
                      </button>
                    </>
                  )}
                  {screen === "delete" && (
                    <>
                      <h2>Delete this group?</h2>
                      <p>
                        Everyone will lose access. All saved votes, memories and
                        results will be permanently removed.
                      </p>
                      <button
                        className="primary wide dangerBg"
                        disabled={busy}
                        onClick={() => mutate("delete")}
                      >
                        Delete permanently
                      </button>
                    </>
                  )}
                  {screen === "reveal" && (
                    <>
                      <h2>Ready to reveal?</h2>
                      <p>
                        {g.entries} of {members.length} members have voted. This
                        closes invites, votes and memories for good. Members
                        will see the winners and unsigned memories. Saving cards
                        is {g.sharing ? "on" : "off"}.
                      </p>
                      <button
                        className="primary wide"
                        disabled={busy}
                        onClick={() => mutate("reveal", {}, "recap")}
                      >
                        <Clapperboard />
                        Reveal recap
                      </button>
                    </>
                  )}
                  {screen === "privacy" && (
                    <>
                      <h2>Privacy</h2>
                      <h3>Personal awards</h3>
                      <p>
                        Anyone with your personal award link can see your
                        nickname and send a card. Only your recipient browser
                        can read, share or discard it. Cards contain the award
                        text without a sender name. You can pause or delete your
                        inbox in its settings.
                      </p>
                      <p>
                        Anyone with an invite can see the group name and join
                        until the host locks it. Members see nicknames, winners
                        and unsigned memories. In small groups friends may guess
                        who voted or wrote a memory.
                      </p>
                      <p>
                        Your session lives in a cookie for up to 180 days. We
                        remember your last invite on this browser. Clearing
                        cookies loses access, including host controls.
                      </p>
                      <p>
                        Individual ballots are discarded at reveal. Group data
                        stays until the host deletes it. Share only with
                        permission. Short-lived network address hashes help
                        limit abuse.
                      </p>
                    </>
                  )}
                  {error && <p role="alert">{error}</p>}
                  {notice && (
                    <p role="status">
                      <Heart size={16} />
                      {notice}
                    </p>
                  )}
                </section>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
