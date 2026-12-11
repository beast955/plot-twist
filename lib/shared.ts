export const awards = [
  ["The Hype Machine", "Who makes every little win feel huge?"],
  ["The Plan Maker", "Who gets the group chat out of the house?"],
  ["The Meme Curator", "Who always has the perfect reaction?"],
  ["The Human Jukebox", "Who gets handed the aux on every ride?"],
  ["The Memory Keeper", "Who catches the moments everyone else misses?"],
  ["The Big Heart", "Who always checks in when it matters?"],
] as const;
export type Member = { id: string; name: string };
export type Result = { index: number; winners: string[] };
export type Group = {
  id: string;
  name: string;
  closed: boolean;
  locked: boolean;
  sharing: boolean;
  member?: Member;
  host?: boolean;
  members?: Member[];
  votes?: Record<string, string>;
  memory?: string;
  entries?: number;
  results?: Result[];
  memories?: string[];
};
export const codePattern = /^[A-Za-z0-9_-]{22}$/;
