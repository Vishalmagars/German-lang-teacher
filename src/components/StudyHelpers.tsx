"use client";

import React from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import type { BookmarkItem, CEFRLevel, GermanGender } from "@/types/academy";

const BADGE_HI_MAP: Record<string, string> = {
  "Section 1 · Foundation": "कदम 1 · ध्वनि और आधार",
  "Section 2 · Daily Essentials": "कदम 2 · ज़रूरी शब्द",
  "Section 3 · Grammar Roadmap": "कदम 3 · व्याकरण मार्ग",
  "Section 4 · Vocabulary Vault": "कदम 4 · शब्दावली",
  "Section 5 · Word Forms": "कदम 5 · शब्द रूप",
  "Section 6 · Sentence Lab & Dialogues": "कदम 6 · वाक्य और संवाद",
  "Smart Revision Center": "दोहराव और नोट्स",
  "Adaptive Exercise Engine": "अभ्यास खेल",
};

export function PronunciationChip({
  pronHi,
  language,
  size = "md",
}: {
  pronHi: string;
  language?: "en" | "de" | "hi";
  size?: "sm" | "md";
}) {
  const tag =
    language === "de" ? "DE उच्." : language === "en" ? "EN उच्." : "उच्चारण";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border border-purple-200/80 bg-[#f6f2fb] font-devanagari font-semibold text-purple-950 ${
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm"
      }`}
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
        {tag}
      </span>
      <span>{pronHi}</span>
    </span>
  );
}

export function GenderBadge({ article }: { article: GermanGender }) {
  if (!article) return null;

  const styles: Record<Exclude<GermanGender, null>, string> = {
    der: "border-purple-300 bg-purple-50 text-purple-900",
    die: "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900",
    das: "border-violet-300 bg-violet-100/70 text-violet-950",
    plural: "border-slate-300 bg-slate-100 text-slate-800",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold tracking-wide ${styles[article]}`}
    >
      {article}
    </span>
  );
}

export function CefrPill({ level }: { level: CEFRLevel }) {
  const styles: Record<CEFRLevel, string> = {
    A1: "bg-[#f4effa] text-purple-900 border-purple-200",
    A2: "bg-[#ede5f8] text-purple-950 border-purple-300",
    B1: "bg-purple-700 text-white border-purple-700",
    B2: "bg-purple-950 text-white border-purple-950",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${styles[level]}`}
    >
      {level}
    </span>
  );
}

export function BookmarkToggleButton({
  id,
  type,
  title,
  subtitle,
  href,
  note,
  compact = false,
}: Omit<BookmarkItem, "savedAt"> & { compact?: boolean }) {
  const { isBookmarked, toggleBookmark, state } = useAcademy();
  const saved = isBookmarked(id);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        playSound("tap", state.soundEnabled);
        toggleBookmark({ id, type, title, subtitle, href, note });
      }}
      aria-label={saved ? "बुकमार्क हटाएँ" : "बुकमार्क सेव करें"}
      className={`lux-btn border px-2.5 py-1.5 text-xs ${
        saved
          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
          : "border-[#e7dff2] bg-white text-[#6b647a] hover:border-purple-300 hover:text-purple-800"
      }`}
    >
      {saved ? (
        <BookmarkCheck className="h-3.5 w-3.5 text-emerald-700" />
      ) : (
        <Bookmark className="h-3.5 w-3.5" />
      )}
      {!compact && (
        <span className="font-devanagari">{saved ? "सेव है" : "सेव करें"}</span>
      )}
    </button>
  );
}

export function SectionHeader({
  badge,
  title,
  titleHi,
  subtitle,
  subtitleHi,
  cefr,
  rightSlot,
}: {
  badge: string;
  title: string;
  titleHi: string;
  subtitle: string;
  subtitleHi?: string;
  cefr?: string;
  accent?: "hindi" | "english" | "german";
  rightSlot?: React.ReactNode;
}) {
  const displayBadge = BADGE_HI_MAP[badge] ?? badge;
  const displayTitle = titleHi?.trim() ? titleHi : title;
  const displaySubtitle = subtitleHi?.trim() ? subtitleHi : subtitle;

  return (
    <header className="mb-4 border-b border-[#e7dff2] pb-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-devanagari inline-flex items-center rounded-md bg-[#f3e8ff] px-2 py-0.5 text-[11px] font-bold tracking-wide text-purple-900">
              {displayBadge}
            </span>
            {cefr && (
              <span className="inline-flex items-center rounded-md border border-[#e7dff2] bg-white px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                {cefr}
              </span>
            )}
          </div>

          <h1 className="font-devanagari text-xl font-bold tracking-tight text-[#1a1625] sm:text-2xl">
            {displayTitle}
          </h1>

          {displaySubtitle && (
            <p className="font-devanagari text-sm text-[#6b647a]">
              {displaySubtitle}
            </p>
          )}
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </header>
  );
}
