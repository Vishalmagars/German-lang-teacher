import type { Metadata } from "next";
import SentencesClient from "@/components/SentencesClient";

export const metadata: Metadata = {
  title: "Section 6: Sentence Laboratory & Conversation Scenarios | BhashaBridge",
  description:
    "Build live 3-language sentences with interactive slot pickers and practice real-life English & German dialogues with Hindi support.",
};

export default function SentencesPage() {
  return <SentencesClient />;
}
