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
export const maxCustomAwards = 30;
export type AwardDeck = { awardDeck?: Award[]; customCount?: number };
export function groupAwards(group?: AwardDeck): readonly Award[] {
  return group?.awardDeck ?? awards;
}
export type Member = {
  id: string;
  name: string;
  profiles?: import("./music-profiles").MusicProfiles;
};
export type Result = { index: number; winners: string[] };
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
  votes?: Record<string, string>;
  memory?: string;
  entries?: number;
  results?: Result[];
  memories?: string[];
};
export const codePattern = /^[A-Za-z0-9_-]{22}$/;

export function groupPhoto(group?: Group) {
  return group?.photoVersion
    ? "/api/group?id=" + group.id + "&photo=" + group.photoVersion
    : undefined;
}
