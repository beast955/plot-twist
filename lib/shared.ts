export const awards = [
  ["The Hype Machine", "Who makes every little win feel huge?"],
  ["The Plan Maker", "Who gets the group chat out of the house?"],
  ["The Meme Curator", "Who always has the perfect reaction?"],
  ["The Human Jukebox", "Who gets handed the aux on every ride?"],
  ["The Memory Keeper", "Who catches the moments everyone else misses?"],
  ["The Big Heart", "Who always checks in when it matters?"],
  [
    "The Side Quest Captain",
    "Who turns a quick errand into a whole adventure?",
  ],
  ["The Group Chat Poet", "Whose one-liners deserve their own quote book?"],
  ["The Snack Oracle", "Who always knows exactly what everyone wants to eat?"],
  ["The Lore Archivist", "Who remembers how every inside joke started?"],
  ["The Plot Twist", "Who surprised the crew in the best way this year?"],
  ["The End Credits MVP", "Who quietly makes sure everyone gets home okay?"],
] as const;
export type Award = readonly [title: string, prompt: string];
export const crewAwards: readonly Award[] = [
  ...awards,
  ["The Detour DJ", "Who finds the song that makes a wrong turn worth it?"],
  ["The First on the Floor", "Who gets everyone dancing first?"],
  ["The Spare Seat", "Who always finds room for one more?"],
  ["The Victory Lap", "Who celebrates a friend's smallest milestone?"],
  ["The Kitchen Headliner", "Whose cooking brings the whole group together?"],
  ["The Camera Roll", "Who sends the photos before anyone has to ask?"],
  ["The Good Listener", "Who makes you feel heard on a noisy day?"],
  ["The Scene Stealer", "Who lands a perfect joke out of nowhere?"],
  ["The Map Reader", "Who gets everyone to the right place?"],
  ["The Game Night Host", "Who makes a rainy night in feel like an event?"],
  ["The Lifesaver", "Who always has a charger when a phone hits one percent?"],
  ["The Fine Print", "Who spots the detail that saves the plan?"],
  ["The Early Bird", "Who shows up first and saves everyone a spot?"],
  ["The Encore", "Who convinces everyone to stay for one more song?"],
  ["The Sound Check", "Who introduces the crew to their next favorite artist?"],
  ["The Open Door", "Who makes newcomers feel like old friends?"],
  [
    "The Tradition Starter",
    "Whose idea turned into something you do every year?",
  ],
  ["The Closing Credits", "Who sends the perfect message after a great night?"],
];
export type AwardMode = "crew" | "one" | "titles";
export const maxCustomAwards = 30;
export type AwardDeck = {
  awardDeck?: Award[];
  customCount?: number;
  awardMode?: AwardMode;
  customSlots?: number[];
};
export function groupAwards(group?: AwardDeck): readonly Award[] {
  return group?.awardDeck ?? awards;
}
export type Member = {
  id: string;
  name: string;
  profiles?: import("./music-profiles").MusicProfiles;
};
export type Result = { index: number; winners: string[] };
export type TitlePick = { title: string; track?: string };
export type TitleCard = { recipient: string; title: string; tracks: string[] };
export function spotifyTrackId(input: string) {
  return input
    .trim()
    .match(
      /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([a-zA-Z0-9]{22})\/?(?:[?#].*)?$/,
    )?.[1];
}
export type Group = AwardDeck & {
  id: string;
  name: string;
  closed: boolean;
  locked: boolean;
  sharing: boolean;
  member?: Member;
  host?: boolean;
  photoVersion?: string;
  members?: Member[];
  myTitles?: Record<string, TitlePick>;
  titleCards?: TitleCard[];
  canReveal?: boolean;
  votes?: Record<string, string>;
  memory?: string;
  entries?: number;
  availableSlots?: number[];
  results?: Result[];
  memories?: string[];
};
export const codePattern = /^[A-Za-z0-9_-]{22}$/;

export function groupPhoto(group?: Group) {
  return group?.photoVersion
    ? "/api/group?id=" + group.id + "&photo=" + group.photoVersion
    : undefined;
}
