export type AwardNote = { id: string; text: string };
export type AwardInbox = { id: string; name: string; accepting: boolean };
export type InboxView =
  | { mode: "create" }
  | { mode: "send"; inbox: AwardInbox }
  | { mode: "owner"; inbox: AwardInbox; cards: AwardNote[] }
  | { mode: "sent"; name: string };
