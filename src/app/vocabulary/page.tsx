import type { Metadata } from "next";
import VocabularyClient from "@/components/VocabularyClient";

export const metadata: Metadata = {
  title: "Section 4: Trilingual Vocabulary Vault (28 Categories) | BhashaBridge",
  description:
    "Study categorized Hindi, English, and German vocabulary with der/die/das gender badges, Devanagari pronunciation, status tracking, and custom JSON/CSV import.",
};

export default function VocabularyPage() {
  return <VocabularyClient />;
}
