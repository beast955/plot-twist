import type { Metadata } from "next";
import { SoloPalette } from "./solo-palette";
export const metadata: Metadata = {
  title: "Pick your vibe · Plot Twist",
  description:
    "Pick a vibe, roll a question and share a line with your friends.",
};
export default function Page() {
  return <SoloPalette />;
}
