"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { GRAMMAR_PARTS, S3_CHAPTERS } from "@/data/s3-grammar";
import type { S3GrammarChapter } from "@/types/academy";
import { CefrPill, SectionHeader } from "@/components/StudyHelpers";

export default function GrammarHubClient() {
  const { state, hydrated } = useAcademy();
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyFullLesson, setOnlyFullLesson] = useState(false);
  const [openPartCode, setOpenPartCode] = useState<string | null>(null);

  const completedCount = useMemo(
    () =>
      S3_CHAPTERS.filter((ch) => Boolean(state.chapterProgress[ch.id]?.completed))
        .length,
    [state.chapterProgress]
  );

  const nextRecommended = useMemo(() => {
    const nextIncomplete = S3_CHAPTERS.find(
      (ch) => !state.chapterProgress[ch.id]?.completed
    );
    return nextIncomplete ?? S3_CHAPTERS[0];
  }, [state.chapterProgress]);

  const nextPart = useMemo(
    () =>
      GRAMMAR_PARTS.find((p) => p.code === nextRecommended?.partCode) ??
      GRAMMAR_PARTS[0],
    [nextRecommended]
  );

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return S3_CHAPTERS.filter((ch) => {
      if (onlyFullLesson && !ch.hasFullLesson) return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.titleHi.toLowerCase().includes(q) ||
        ch.partTitle.toLowerCase().includes(q) ||
        `अध्याय ${ch.number}`.includes(q) ||
        String(ch.number) === q
      );
    });
  }, [searchQuery, onlyFullLesson]);

  const groupedByPart = useMemo(() => {
    const map = new Map<string, S3GrammarChapter[]>();
    for (const ch of filteredChapters) {
      const existing = map.get(ch.partCode) ?? [];
      existing.push(ch);
      map.set(ch.partCode, existing);
    }
    return map;
  }, [filteredChapters]);

  const isSearching = searchQuery.trim().length > 0;

  const togglePartAccordion = (code: string) => {
    playSound("tap", state.soundEnabled);
    setOpenPartCode((prev) => (prev === code ? null : code));
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <SectionHeader
        badge="कदम 3 · व्याकरण मार्ग"
        title="Comparative Grammar Mastery (Parts A–O)"
        titleHi="हिंदी से अंग्रेज़ी और जर्मन व्याकरण (भाग A–O)"
        subtitle="150 structured grammar chapters from A1 Basics to B2 Mastery."
        subtitleHi="A1 से B2 तक 150 अध्याय — एक बार में एक भाग खोलें और आराम से सीखें।"
        rightSlot={
          <span className="font-devanagari inline-flex items-center gap-1.5 rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1 text-xs font-semibold text-[#1a1625]">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            {hydrated ? completedCount : 0}/{S3_CHAPTERS.length} पूरे
          </span>
        }
      />

      {/* 1. अगला अनुशंसित पाठ */}
      {nextRecommended && (
        <section className="lux-panel overflow-hidden">
          <div className="bg-gradient-to-br from-[#F6F2FB] via-white to-[#FAF9FC] p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-devanagari rounded-md bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                  अगला अनुशंसित पाठ
                </span>
                <span className="font-devanagari text-xs font-semibold text-[#6D28D9]">
                  अध्याय {nextRecommended.number}
                </span>
                <CefrPill level={nextRecommended.cefr} />
              </div>

              <h2 className="font-devanagari text-base font-bold text-[#1a1625] sm:text-lg">
                {nextRecommended.titleHi}
              </h2>
              {nextPart && (
                <p className="font-devanagari text-xs text-[#6b647a]">
                  भाग {nextPart.code}: {nextPart.titleHi}
                </p>
              )}
            </div>

            <Link
              href={`/grammar/${nextRecommended.slug}`}
              onClick={() => playSound("tap", state.soundEnabled)}
              className="lux-btn shrink-0 bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2.5 text-sm rounded-xl"
            >
              <span className="font-devanagari">पाठ शुरू करें →</span>
            </Link>
          </div>
        </section>
      )}

      {/* 2. सरल फ़िल्टर: खोज + पूरे तैयार पाठ */}
      <section className="lux-panel p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b647a]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="अध्याय या विषय खोजें (जैसे काल, आर्टिकल, 12)..."
              className="font-devanagari w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] py-2 pl-9 pr-3 text-sm text-[#1a1625] outline-none transition focus:border-[#6D28D9] focus:bg-white"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              playSound("tap", state.soundEnabled);
              setOnlyFullLesson((prev) => !prev);
            }}
            className={`lux-btn border px-3.5 py-2 text-xs shrink-0 ${
              onlyFullLesson
                ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                : "border-[#e7dff2] bg-[#F6F2FB] text-[#4C1D95] hover:bg-[#EDE9FE]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="font-devanagari">पूरे तैयार पाठ</span>
          </button>
        </div>
      </section>

      {/* 3. भाग A–O सूची (डिफ़ॉल्ट बंद, एक समय में एक खुला) */}
      {filteredChapters.length === 0 ? (
        <div className="lux-panel p-8 text-center">
          <BookMarked className="mx-auto h-8 w-8 text-[#6b647a]/50" />
          <p className="font-devanagari mt-2 text-sm font-bold text-[#1a1625]">
            खोज के अनुसार कोई अध्याय नहीं मिला।
          </p>
          <button
            type="button"
            onClick={() => {
              playSound("tap", state.soundEnabled);
              setSearchQuery("");
              setOnlyFullLesson(false);
            }}
            className="lux-btn mt-3 bg-[#6D28D9] px-3.5 py-1.5 text-xs text-white hover:bg-[#4C1D95]"
          >
            <span className="font-devanagari">फ़िल्टर साफ़ करें</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {GRAMMAR_PARTS.filter((part) => groupedByPart.has(part.code)).map(
            (part) => {
              const chapters = groupedByPart.get(part.code) ?? [];
              const partDone = chapters.filter((c) =>
                Boolean(state.chapterProgress[c.id]?.completed)
              ).length;
              const isOpen = isSearching || openPartCode === part.code;

              return (
                <section
                  key={part.code}
                  className="lux-panel overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => togglePartAccordion(part.code)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-2 bg-[#f6f2fb]/75 px-3.5 py-3 text-left transition-colors hover:bg-[#f6f2fb] sm:px-4 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-devanagari rounded-md bg-[#6D28D9] px-2 py-0.5 text-[11px] font-bold text-white">
                          भाग {part.code}
                        </span>
                        <h3 className="font-devanagari text-sm font-bold text-[#1a1625] sm:text-[15px]">
                          {part.titleHi}
                        </h3>
                        <CefrPill level={part.cefr} />
                      </div>
                      <p className="font-devanagari text-xs text-[#6b647a] truncate">
                        {part.descriptionHi}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-devanagari text-xs font-semibold text-[#6b647a]">
                        <span className={partDone > 0 ? "text-emerald-700" : ""}>
                          {hydrated ? partDone : 0}
                        </span>
                        /{chapters.length}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[#6D28D9]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#6b647a]" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="divide-y divide-[#e7dff2] border-t border-[#e7dff2]">
                      {chapters.map((ch) => {
                        const progress = state.chapterProgress[ch.id];
                        const isDone = hydrated && Boolean(progress?.completed);
                        return (
                          <Link
                            key={ch.id}
                            href={`/grammar/${ch.slug}`}
                            onClick={() => playSound("tap", state.soundEnabled)}
                            className="lux-row flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <span className="font-devanagari shrink-0 rounded-md border border-[#e7dff2] bg-[#f6f2fb] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                                अध्याय {ch.number}
                              </span>
                              <p className="font-devanagari truncate text-sm font-semibold text-[#1a1625]">
                                {ch.titleHi}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {ch.hasFullLesson && (
                                <span className="font-devanagari inline-flex items-center gap-1 rounded-md bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#6D28D9]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#6D28D9]" />
                                  <span className="hidden sm:inline">
                                    पूरा पाठ
                                  </span>
                                </span>
                              )}

                              <CefrPill level={ch.cefr} />

                              {isDone ? (
                                <span
                                  aria-label="पूरा हुआ"
                                  className="inline-flex items-center text-emerald-700"
                                >
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                </span>
                              ) : (
                                <ArrowRight className="h-3.5 w-3.5 text-[#6b647a]" />
                              )}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
