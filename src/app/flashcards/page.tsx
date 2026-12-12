import type { Metadata } from "next";
import FlashcardsClient from "@/components/FlashcardsClient";

export const metadata: Metadata = {
  title: "Smart Revision: FSRS Flashcards, Recall & Mistake Notebook | BhashaBridge",
  description:
    "Review due vocabulary with FSRS spaced repetition, run random active-recall sprints, and resolve entries in your Mistake Notebook.",
};

export default function FlashcardsPage() {
  return <FlashcardsClient />;
}
