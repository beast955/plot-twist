// The first 30 marks follow the title catalogue. The last six are for custom
// titles, memories, opening cards and closing credits.
import * as icons from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
const names = [
  "Megaphone",
  "CalendarCheck",
  "Images",
  "CassetteTape",
  "Camera",
  "Heart",
  "Compass",
  "Feather",
  "Popcorn",
  "BookOpen",
  "Shuffle",
  "MoonStar",
  "Disc3",
  "Footprints",
  "Armchair",
  "Flag",
  "ChefHat",
  "Film",
  "Headphones",
  "Spotlight",
  "Map",
  "Dices",
  "BatteryCharging",
  "Search",
  "Sunrise",
  "MicVocal",
  "AudioLines",
  "DoorOpen",
  "Flame",
  "Tickets",
  "Gem",
  "Rocket",
  "Crown",
  "Camera",
  "Clapperboard",
  "Ticket",
];
const colors = [
  "#ff987f",
  "#8ee0cf",
  "#ffe194",
  "#9ddce8",
  "#ffb4c2",
  "#bee5bd",
];
const outlines = [
  "M31 20H89L108 39V86L89 106H31L12 87V40Z",
  "M16 24H104V45Q91 50 104 57V102H16V59Q29 53 16 46Z",
  "M60 11L104 32V67Q102 90 60 111Q17 91 16 67V32Z",
];
const ink = "#173f43";
const layers = await Promise.all(
  names.map(async (name, index) => {
    if (!icons[name]) throw Error("Missing mark " + name);
    const icon = renderToStaticMarkup(
      createElement(icons[name], { color: ink, strokeWidth: 1.75 }),
    )
      .replace(/^<svg[^>]*>/, "")
      .replace(/<\/svg>$/, "");
    const frame = outlines[index % 3];
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="264" height="264" viewBox="0 0 120 120"><g transform="rotate(-7 60 60)" stroke="' +
      ink +
      '" stroke-width="2.7" stroke-linejoin="round"><path transform="translate(3 3)" fill="' +
      ink +
      '" d="' +
      frame +
      '"/><path fill="#fffcf1" d="' +
      frame +
      '"/><path transform="translate(6 6) scale(.90)" fill="' +
      colors[index % 6] +
      '" stroke-width="1.5" d="' +
      frame +
      '"/><g transform="translate(34 36) scale(2.16)" fill="none" stroke-linecap="round" stroke-width="1.75">' +
      icon +
      "</g></g></svg>";
    return {
      input: await sharp(Buffer.from(svg)).png().toBuffer(),
      left: (index % 6) * 264,
      top: Math.floor(index / 6) * 264,
    };
  }),
);
await sharp({
  create: { width: 1584, height: 1584, channels: 4, background: "#ffffff00" },
})
  .composite(layers)
  .png({ palette: true, quality: 100 })
  .toFile("public/card-marks.png");
