import type { Metadata } from "next";
import GrammarHubClient from "@/components/GrammarHubClient";

export const metadata: Metadata = {
  title: "Section 3: Grammar Mastery Roadmap (Parts A–O, 150 Chapters) | BhashaBridge",
  description:
    "Explore the complete A1 to B2 comparative grammar curriculum for Hindi, English, and German with Hindi explanations and interactive tests.",
};

export default function GrammarPage() {
  return <GrammarHubClient />;
}
