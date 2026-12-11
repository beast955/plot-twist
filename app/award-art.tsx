import type { CSSProperties } from "react";

export const awardArt = [
  { bg: "#ffeb9e", ink: "#253b3a", accent: "#8d4c23" },
  { bg: "#85ced1", ink: "#133635", accent: "#22625c" },
  { bg: "#ffc6bc", ink: "#371126", accent: "#855034" },
  { bg: "#a6e9eb", ink: "#102c42", accent: "#487462" },
  { bg: "#c9edd6", ink: "#273518", accent: "#4a711a" },
  { bg: "#ffd0b8", ink: "#3a1c17", accent: "#b8492e" },
  { bg: "#b5efe0", ink: "#1e3632", accent: "#19725e" },
  { bg: "#ffbeb7", ink: "#3e2d18", accent: "#84481e" },
  { bg: "#ffe5a3", ink: "#362c1f", accent: "#96611f" },
  { bg: "#bce9e1", ink: "#24283e", accent: "#496b54" },
  { bg: "#ffe89b", ink: "#382036", accent: "#766015" },
  { bg: "#acd5ce", ink: "#203b39", accent: "#357269" },
];
export function artColors(index: number): CSSProperties {
  const art = awardArt[index % awardArt.length];
  return {
    "--card-bg": art.bg,
    "--card-ink": art.ink,
    "--card-accent": art.accent,
  } as CSSProperties;
}
export function AwardStamp({ index }: { index: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: "clamp(52px, 7vw, 88px)",
        aspectRatio: 1,
        backgroundImage: "url(/card-marks.png)",
        backgroundSize: "600% 600%",
        backgroundPosition:
          (index % 6) * 20 + "% " + Math.floor(index / 6) * 20 + "%",
      }}
    />
  );
}
