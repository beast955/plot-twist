import {
  Compass,
  Feather,
  Popcorn,
  BookHeart,
  Shuffle,
  MoonStar,
  Sparkles,
  Camera,
  CalendarHeart,
  Heart,
  Music2,
  PartyPopper,
  Sticker,
} from "lucide-react";
import type { CSSProperties } from "react";

export const awardArt = [
  { icon: PartyPopper, bg: "#ffe06a", ink: "#302110", accent: "#ac4600" },
  { icon: CalendarHeart, bg: "#d6c8ff", ink: "#251a4b", accent: "#7043bd" },
  { icon: Sticker, bg: "#ffb6cc", ink: "#371126", accent: "#ae255a" },
  { icon: Music2, bg: "#b4e9ff", ink: "#102c42", accent: "#2167a2" },
  { icon: Camera, bg: "#d3efa4", ink: "#273518", accent: "#4a711a" },
  { icon: Heart, bg: "#ffd0b8", ink: "#3a1c17", accent: "#b8492e" },
  { icon: Compass, bg: "#b5efe0", ink: "#1e3632", accent: "#19725e" },
  { icon: Feather, bg: "#e4caff", ink: "#322341", accent: "#7852a4" },
  { icon: Popcorn, bg: "#ffe5a3", ink: "#362c1f", accent: "#96611f" },
  { icon: BookHeart, bg: "#c3d7ff", ink: "#24283e", accent: "#435d99" },
  { icon: Shuffle, bg: "#ffbee0", ink: "#382036", accent: "#9c367a" },
  { icon: MoonStar, bg: "#d9dcff", ink: "#292443", accent: "#575398" },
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
  const Icon = awardArt[index]?.icon ?? Sparkles;
  return (
    <span className="award-stamp" aria-hidden="true">
      <Icon size={38} strokeWidth={2.1} />
    </span>
  );
}
