import type { Metadata } from "next";
import { DashboardClient } from "@/components/DashboardClient";

export const metadata: Metadata = {
  title: "Personal Learning Dashboard",
  description:
    "Track your Hindi to English and German progress from A1 to B2 with Devanagari pronunciation guides, daily streaks, FSRS flashcards, and a 6-section curriculum.",
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "Course",
  name: "BhashaBridge — Hindi → English & German Academy",
  description:
    "A personal Hindi-first bilingual academy to learn English and German side-by-side from A1 to B2 with Devanagari pronunciation guides, comparative grammar, FSRS spaced repetition, and interactive dialogue roleplays.",
  inLanguage: ["hi", "en", "de"],
  educationalLevel: "CEFR A1 to B2",
  provider: {
    "@type": "EducationalOrganization",
    name: "BhashaBridge Personal Academy",
  },
  about: [
    "English as a Second Language for Hindi Speakers",
    "German as a Foreign Language for Hindi Speakers",
    "Comparative Hindi-English-German Grammar",
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <DashboardClient />
    </>
  );
}
