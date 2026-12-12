import type { Metadata } from "next";
import WordFormsClient from "@/components/WordFormsClient";

export const metadata: Metadata = {
  title: "Section 5: Word Forms & Transformation Tables | BhashaBridge",
  description:
    "Compare verb conjugations, noun plurals, pronouns, cases, and adjective endings side-by-side across Hindi, English, and German with recall mode.",
};

export default function WordFormsPage() {
  return <WordFormsClient />;
}
