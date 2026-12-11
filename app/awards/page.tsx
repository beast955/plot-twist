import type { Metadata } from "next";
import { AwardInboxPage } from "./inbox";
export const metadata: Metadata = {
  title: "What award would you give me? · Plot Twist",
  description:
    "Give a friend an anonymous award in a word or a sentence. Only they can open their cards.",
  openGraph: {
    title: "What award would you give me?",
    description: "Send me an anonymous award on Plot Twist.",
  },
};
export default function Page() {
  return <AwardInboxPage />;
}
