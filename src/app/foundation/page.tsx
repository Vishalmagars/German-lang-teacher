import type { Metadata } from "next";
import FoundationClient from "@/components/FoundationClient";

export const metadata: Metadata = {
  title: "Section 1: Script, Phonics & Sound Foundations | BhashaBridge",
  description:
    "Master English and German alphabets, umlauts (ä, ö, ü, ß), and core pronunciation rules explained clearly in Hindi Devanagari script.",
};

export default function FoundationPage() {
  return <FoundationClient />;
}
