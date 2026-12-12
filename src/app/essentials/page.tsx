import type { Metadata } from "next";
import EssentialsClient from "@/components/EssentialsClient";

export const metadata: Metadata = {
  title: "Section 2: Daily Essentials & Core Survival Phrases | BhashaBridge",
  description:
    "Learn greetings, numbers, time, family, and everyday survival expressions across Hindi, English, and German with Devanagari pronunciation.",
};

export default function EssentialsPage() {
  return <EssentialsClient />;
}
