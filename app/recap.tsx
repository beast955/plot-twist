import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Share2,
  RotateCcw,
  X,
} from "lucide-react";
import { RecapSoundButton, changeScore, stopScore } from "./recap-music";
import { groupPhoto, groupAwards, crewAwards, type Group } from "../lib/shared";

type Story = {
  photo?: string;
  tracks?: string[];
  tag: string;
  title: string;
  caption: string;
  kind?: "award" | "memory" | "end";
};
const palette = [
  ["#fff7e7", "#163e43", "#56bcae"],
  ["#abeadf", "#133d43", "#277e76"],
  ["#ffceca", "#512d37", "#b65460"],
  ["#fff0a8", "#293a39", "#518d81"],
];
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function artwork(src: string) {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const loaded = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  imageCache.set(src, loaded);
  return loaded;
}
function markIndex(story: Story) {
  if (!story.kind) return 34;
  if (story.kind === "end") return 35;
  if (story.kind === "memory") return 33;
  const title = story.title.toLowerCase();
  const preset = crewAwards.findIndex(([name]) => name.toLowerCase() === title);
  if (preset >= 0) return preset;
  let hash = 0;
  for (const c of title) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return 30 + (hash % 3);
}
async function drawCard(story: Story, index: number) {
  await Promise.all([
    document.fonts.load('900 90px "DM Sans Variable"'),
    document.fonts.load("700 64px Caveat"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d")!;
  const [bg, fg, accent] = palette[index % palette.length];
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.23;
  if (story.kind === "award") {
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(540, 420);
      const a = (i * Math.PI) / 5;
      ctx.lineTo(540 + 820 * Math.cos(a), 420 + 820 * Math.sin(a));
      ctx.lineTo(
        540 + 820 * Math.cos(a + 0.095),
        420 + 820 * Math.sin(a + 0.095),
      );
      ctx.fill();
    }
  } else if (story.kind === "memory") {
    for (let x = 18; x < 1080; x += 44)
      for (let y = 20; y < 1920; y += 44) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
  } else {
    ctx.lineWidth = 9;
    ctx.strokeStyle = accent;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(1080, 100, 160 + i * 41, 420 + i * 46, -0.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  let photo: HTMLImageElement | undefined;
  if (story.photo) {
    const img = new Image();
    img.src = story.photo;
    try {
      await img.decode();
      photo = img;
    } catch {
      /* The host may have removed the photo. */
    }
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  const font = (size: number) => {
    ctx.font = "900 " + size + 'px "DM Sans Variable", sans-serif';
  };
  font(49);
  const logo = await artwork("/plot-twist-mark.svg");
  if (logo) ctx.drawImage(logo, 382, 77, 67, 67);
  ctx.fillText("Plot Twist", logo ? 574 : 540, 115);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 14]);
  ctx.beginPath();
  ctx.moveTo(85, 195);
  ctx.lineTo(995, 195);
  ctx.stroke();
  ctx.setLineDash([]);
  if (photo) {
    const scale = Math.min(900 / photo.naturalWidth, 426 / photo.naturalHeight);
    const w = photo.naturalWidth * scale,
      h = photo.naturalHeight * scale;
    ctx.fillStyle = "#fffaf1";
    ctx.fillRect((1080 - w) / 2 - 8, 438 - h / 2 - 8, w + 16, h + 16);
    ctx.drawImage(photo, (1080 - w) / 2, 438 - h / 2, w, h);
  } else {
    const marks = await artwork("/card-marks.png");
    if (marks) {
      const slot = markIndex(story);
      ctx.drawImage(
        marks,
        (slot % 6) * 264,
        Math.floor(slot / 6) * 264,
        264,
        264,
        335,
        233,
        410,
        410,
      );
    } else if (logo) {
      ctx.drawImage(logo, 410, 308, 260, 260);
    }
  }
  ctx.fillStyle = fg;
  font(38);
  ctx.fillText(story.tag.toUpperCase(), 540, 701, 935);
  let size = story.title.length > 65 ? 88 : 162,
    lines: string[] = [];
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  do {
    font(size);
    lines = [];
    let current = "";
    for (const word of story.title.split(/\s+/)) {
      if (
        ctx.measureText((current + " " + word).trim()).width > 910 &&
        current
      ) {
        lines.push(current);
        current = "";
      }
      if (current) current += " ";
      for (const { segment } of segments.segment(word)) {
        if (ctx.measureText(current + segment).width > 910 && current) {
          lines.push(current);
          current = "";
        }
        current += segment;
      }
    }
    lines.push(current);
    if (lines.length * size * 1.06 < 690) break;
    size -= 3;
  } while (size >= 28);
  lines.forEach((l, i) =>
    ctx.fillText(
      l,
      540,
      1090 + (i - (lines.length - 1) / 2) * size * 1.06,
      920,
    ),
  );
  ctx.strokeStyle = accent;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(290, 1506);
  ctx.quadraticCurveTo(540, 1454, 790, 1500);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = "700 60px Caveat, sans-serif";
  const captionLines: string[] = [];
  let line = "";
  for (const word of story.caption.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > 920) {
      captionLines.push(line);
      line = word;
    } else line = next;
  }
  captionLines.push(line);
  const spacing = Math.min(62, 180 / captionLines.length);
  captionLines.forEach((text, i) =>
    ctx.fillText(
      text,
      540,
      1640 + (i - (captionLines.length - 1) / 2) * spacing,
      940,
    ),
  );
  ctx.fillStyle = fg;
  font(34);
  ctx.fillText("★     2 0 2 6     ★", 540, 1807);
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b
          ? resolve(
              new File([b], "Plot-Twist-2026-" + (index + 1) + ".png", {
                type: "image/png",
              }),
            )
          : reject(Error()),
      "image/png",
    ),
  );
}
export function Recap({
  group,
  singleCard,
  onExit,
}: {
  group?: Group;
  singleCard?: Story;
  onExit: () => void;
}) {
  const [index, setIndex] = useState(0),
    [asset, setAsset] = useState<{ url: string; file: File; index: number }>(),
    [error, setError] = useState("");
  const cards = useMemo<Story[]>(() => {
    if (singleCard) return [singleCard];
    const awards = groupAwards(group);
    const name = group?.name || "The Sunday Club";
    const titles = group
      ? (group.titleCards ?? [])
      : [
          { title: "The Hype Machine", recipient: "Mira", tracks: [] },
          { title: "The Memory Keeper", recipient: "Dev", tracks: [] },
        ];
    // Preserve every named recipient of an archived ballot, including ties.
    const cardsByPerson = new Map<string, Story>();
    function addTitle(title: string, recipient: string, tracks: string[] = []) {
      const key = JSON.stringify([recipient, title.toLowerCase()]);
      if (!cardsByPerson.has(key))
        cardsByPerson.set(key, {
          kind: "award",
          tag: "For " + recipient,
          title,
          caption: "From your crew",
          tracks,
        });
    }
    for (const card of titles)
      addTitle(card.title, card.recipient, card.tracks);
    for (const result of group?.results ?? []) {
      const title = awards[result.index]?.[0];
      if (title)
        for (const recipient of result.winners) addTitle(title, recipient);
    }
    return [
      {
        photo: groupPhoto(group),
        tag: "Our year together",
        title: name,
        caption: "What a year we had!",
      },
      ...cardsByPerson.values(),
      ...(
        group?.memories || [
          "The picnic that turned into a three-hour dance party in the rain.",
        ]
      ).map((memory) => ({
        kind: "memory" as const,
        tag: "Remember when…",
        title: "“" + memory + "”",
        caption: name,
      })),
      {
        kind: "end" as const,
        tag: "That’s a wrap",
        title: "Same crew next year?",
        caption: name,
      },
    ];
  }, [group, singleCard]);
  useEffect(() => {
    let active = true,
      url = "";
    setError("");
    drawCard(cards[index], index)
      .then((file) => {
        if (active) {
          url = URL.createObjectURL(file);
          setAsset({ url, file, index });
        }
      })
      .catch(() => {
        if (active) setError("Unable to draw the card. Try reloading.");
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [cards, index]);
  const [direction, setDirection] = useState(1);
  const reduced = useReducedMotion();
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const navigate = useCallback(
    (delta: number) => {
      setDirection(delta);
      const target =
        delta < 0 ? Math.max(0, index - 1) : (index + 1) % cards.length;
      if (target !== index && !singleCard) changeScore(target);
      setIndex(target);
    },
    [cards.length, index, singleCard],
  );
  const next = () => navigate(1);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.repeat)
        return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        navigate(event.key === "ArrowRight" ? 1 : -1);
      } else if (event.key === "Escape") {
        event.preventDefault();
        onExit();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [navigate, onExit]);
  const save = () => {
    if (!asset) return;
    const a = document.createElement("a");
    a.href = asset.url;
    a.download = asset.file.name;
    a.click();
  };
  async function share() {
    if (!asset) return;
    try {
      if (navigator.canShare?.({ files: [asset.file] }))
        await navigator.share({ files: [asset.file] });
      else save();
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setError("Sharing failed. Try saving the PNG.");
    }
  }
  return (
    <section className="viewer">
      <div
        aria-hidden="true"
        className="theater-bg"
        style={{ backgroundColor: palette[index % palette.length][0] }}
      />
      <div className="storytop">
        <span>
          {singleCard
            ? "Your award"
            : (group ? "Your recap" : "Sample recap") +
              " · " +
              (index + 1) +
              " / " +
              cards.length}
        </span>
        {!singleCard && <RecapSoundButton />}
        <button className="icon" onClick={onExit} aria-label="Close recap">
          <X />
        </button>
      </div>
      {cards.length > 24 ? (
        <progress
          className="story-meter"
          aria-label="Recap progress"
          max={cards.length}
          value={index + 1}
        />
      ) : (
        <div className="progress">
          {cards.map((_, i) => (
            <i key={i} className={i <= index ? "filled" : ""} />
          ))}
        </div>
      )}
      <div
        className="story"
        aria-live="polite"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchCancel={() => {
          touchStart.current = null;
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const t = e.changedTouches[0],
            dx = t.clientX - start.x,
            dy = t.clientY - start.y;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.7) {
            e.preventDefault();
            navigate(dx < 0 ? 1 : -1);
          }
        }}
      >
        <AnimatePresence mode="wait">
          {asset?.index === index && (
            <motion.img
              key={index}
              alt={[
                cards[index].tag,
                cards[index].title,
                cards[index].caption,
              ].join(" · ")}
              src={asset.url}
              initial={{
                opacity: 0,
                x: reduced ? 0 : direction * 35,
                rotate: reduced ? 0 : direction * 3,
                scale: reduced ? 1 : 0.97,
              }}
              animate={{ opacity: 1, x: 0, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
            />
          )}
        </AnimatePresence>
        {!singleCard && (
          <>
            <button
              aria-label="Previous card"
              disabled={!index}
              onClick={() => navigate(-1)}
            />
            <button aria-label="Next card" onClick={next} />
          </>
        )}
      </div>
      {!!cards[index].tracks?.length && (
        <div className="tile-tracks">
          {cards[index].tracks.map((id, i) => (
            <a
              key={id}
              href={"https://open.spotify.com/track/" + id}
              rel="noopener noreferrer"
              target="_blank"
              onClick={stopScore}
            >
              Open{" "}
              {cards[index].tracks!.length > 1 ? "song " + (i + 1) : "song"} in
              Spotify ↗
            </a>
          ))}
        </div>
      )}
      <div className="storytools">
        {!singleCard && (
          <button
            className="icon"
            aria-label="Previous"
            disabled={!index}
            onClick={() => navigate(-1)}
          >
            <ChevronLeft />
          </button>
        )}
        {!group || group.sharing ? (
          <>
            <button
              className="small"
              disabled={asset?.index !== index}
              onClick={save}
            >
              <Download />
              Save PNG
            </button>
            <button
              className="small primary"
              disabled={asset?.index !== index}
              onClick={share}
            >
              <Share2 />
              Share
            </button>
          </>
        ) : (
          <span>Card sharing is off</span>
        )}
        {!singleCard && (
          <button
            className="icon"
            aria-label={index === cards.length - 1 ? "Replay" : "Next"}
            onClick={next}
          >
            {index === cards.length - 1 ? <RotateCcw /> : <ChevronRight />}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {group?.sharing && (
        <small>Ask your friends before posting their stories.</small>
      )}
    </section>
  );
}
