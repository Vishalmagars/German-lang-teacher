"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  List,
  Sparkles,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { S2_CHAPTERS } from "@/data/s2-essentials";
import type { EssentialWordEntry, S2Chapter } from "@/types/academy";
import {
  BookmarkToggleButton,
  CefrPill,
  GenderBadge,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

export default function EssentialsClient() {
  const {
    state,
    hydrated,
    recordChapterResult,
    recordVocabReview,
    recordStudyMinutes,
  } = useAcademy();

  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    S2_CHAPTERS[0]?.id ?? "s2-ch-1"
  );
  const [viewMode, setViewMode] = useState<"focus" | "list">("focus");
  const [focusIndex, setFocusIndex] = useState<number>(0);
  const [showRule, setShowRule] = useState<boolean>(false);
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);

  const activeChapter: S2Chapter | undefined = useMemo(
    () => S2_CHAPTERS.find((c) => c.id === selectedChapterId) ?? S2_CHAPTERS[0],
    [selectedChapterId]
  );

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  const completedCount = useMemo(
    () =>
      S2_CHAPTERS.filter((ch) => Boolean(state.chapterProgress[ch.id]?.completed))
        .length,
    [state.chapterProgress]
  );

  if (!activeChapter) {
    return null;
  }

  const words = activeChapter.words;
  const safeFocusIndex = Math.min(focusIndex, Math.max(0, words.length - 1));
  const currentWord: EssentialWordEntry | undefined = words[safeFocusIndex];
  const isLastWord = safeFocusIndex >= words.length - 1;

  const isCompleted = Boolean(
    state.chapterProgress[activeChapter.id]?.completed
  );

  const handleSelectChapter = (id: string) => {
    playSound("tap", state.soundEnabled);
    setSelectedChapterId(id);
    setFocusIndex(0);
    setShowRule(false);
    setExpandedWordId(null);
  };

  const handleToggleCard = (wordId: string) => {
    playSound("flip", state.soundEnabled);
    setExpandedWordId((prev) => (prev === wordId ? null : wordId));
  };

  const handleAddToFlashcards = (
    e: React.MouseEvent,
    word: EssentialWordEntry
  ) => {
    e.stopPropagation();
    recordVocabReview(word.id, "hard");
    playSound("success", state.soundEnabled);
  };

  const handleMarkComplete = () => {
    if (isCompleted) {
      playSound("tap", state.soundEnabled);
      return;
    }
    recordChapterResult(activeChapter.id, 10, 10);
    recordStudyMinutes(6);
    playSound("celebrate", state.soundEnabled);
  };

  const handleKnowAndNext = () => {
    if (!currentWord) return;
    recordVocabReview(currentWord.id, "good");

    if (isLastWord) {
      if (!isCompleted) {
        recordChapterResult(activeChapter.id, 10, 10);
        recordStudyMinutes(6);
      }
      playSound("celebrate", state.soundEnabled);
      setFocusIndex(0);
      setShowRule(false);
      return;
    }

    playSound("success", state.soundEnabled);
    setFocusIndex((prev) => Math.min(words.length - 1, prev + 1));
    setShowRule(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-3.5">
      <SectionHeader
        badge="कदम 2 · ज़रूरी शब्द"
        title="Daily Essentials & Core Survival Phrases"
        titleHi="रोज़मर्रा के ज़रूरी शब्द और वाक्य"
        subtitle="Greetings, numbers, time, family, and everyday survival phrases."
        subtitleHi="एक-एक शब्द आराम से पढ़ें — हिंदी से अंग्रेज़ी और जर्मन का आसान उच्चारण।"
        cefr={activeChapter.cefr}
        rightSlot={
          <span className="font-devanagari inline-flex items-center gap-1.5 rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1 text-xs font-semibold text-[#4C1D95]">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            {hydrated ? completedCount : 0}/{S2_CHAPTERS.length} पूरे
          </span>
        }
      />

      {/* पाठ चुनने की पट्टी */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {S2_CHAPTERS.map((ch) => {
          const active = ch.id === activeChapter.id;
          const done = hydrated && Boolean(state.chapterProgress[ch.id]?.completed);
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChapter(ch.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                  : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
              }`}
            >
              {done && (
                <span
                  aria-label="पूरा हुआ"
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    active ? "bg-emerald-300" : "bg-emerald-600"
                  }`}
                />
              )}
              <span className={active ? "text-purple-100" : "text-[#6D28D9]"}>
                {ch.number}.
              </span>
              <span className="font-devanagari max-w-[155px] truncate">
                {ch.titleHi}
              </span>
            </button>
          );
        })}
      </div>

      {/* पाठ परिचय + मोड बदलने का बटन */}
      <section className="lux-panel overflow-hidden">
        <div className="border-b border-[#e7dff2] p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-devanagari rounded-md bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                  पाठ {activeChapter.number} / {S2_CHAPTERS.length}
                </span>
                <CefrPill level={activeChapter.cefr} />
                <span className="font-devanagari text-xs font-medium text-[#6b647a]">
                  {words.length} शब्द
                </span>
              </div>

              <h2 className="font-devanagari text-base font-bold text-[#1a1625] sm:text-lg">
                {activeChapter.titleHi}
              </h2>
              <p className="font-devanagari text-xs sm:text-sm text-[#6b647a]">
                {activeChapter.summaryHi}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setViewMode((m) => (m === "focus" ? "list" : "focus"));
                }}
                className="lux-btn border border-[#e7dff2] bg-[#F6F2FB] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#EDE9FE]"
              >
                <List className="h-3.5 w-3.5" />
                <span className="font-devanagari">
                  {viewMode === "focus" ? "पूरी सूची देखें" : "एक-एक शब्द सीखें"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleMarkComplete}
                className={`lux-btn border px-3 py-1.5 text-xs ${
                  isCompleted
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="font-devanagari">अध्याय पूरा हुआ ✓</span>
              </button>

              <Link
                href={`/practice?section=s2&chapter=${encodeURIComponent(activeChapter.id)}`}
                onClick={() => playSound("tap", state.soundEnabled)}
                className="lux-btn bg-[#6D28D9] px-3 py-1.5 text-xs text-white hover:bg-[#4C1D95]"
              >
                <span className="font-devanagari">अभ्यास खेल →</span>
              </Link>
            </div>
          </div>
        </div>

        {/* डिफ़ॉल्ट: 1-शब्द फोकस कार्ड मोड */}
        {viewMode === "focus" && currentWord && (
          <div className="p-4 sm:p-6 space-y-4">
            {/* प्रगति शीर्षक */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-devanagari rounded-md bg-[#F6F2FB] border border-[#e7dff2] px-2.5 py-1 text-xs font-bold text-[#4C1D95]">
                शब्द {safeFocusIndex + 1} / {words.length}
              </span>

              <div className="flex items-center gap-2">
                <BookmarkToggleButton
                  id={currentWord.id}
                  type="vocab"
                  title={`${currentWord.hindi} — ${currentWord.en.word} / ${currentWord.de.word}`}
                  subtitle={activeChapter.titleHi}
                  href="/essentials"
                />
              </div>
            </div>

            {/* प्रगति पट्टी */}
            <div className="h-1.5 w-full rounded-full bg-[#EDE9FE] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6D28D9] transition-all duration-300"
                style={{
                  width: `${Math.round(((safeFocusIndex + 1) / Math.max(1, words.length)) * 100)}%`,
                }}
              />
            </div>

            {/* मुख्य हिंदी शब्द */}
            <div className="rounded-xl border border-[#e7dff2] bg-[#F6F2FB]/70 p-4 sm:p-5 text-center space-y-1.5">
              <span className="font-devanagari inline-block rounded-md bg-white border border-[#e7dff2] px-2 py-0.5 text-[11px] font-semibold text-[#6D28D9]">
                {currentWord.categoryHi}
              </span>
              <p className="font-devanagari text-xl font-bold text-[#1a1625] sm:text-2xl">
                {currentWord.hindi}
              </p>
            </div>

            {/* English और Deutsch कार्ड */}
            <div
              className={`grid gap-3 ${
                showEn && showDe ? "sm:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {showEn && (
                <div className="rounded-xl border border-[#e7dff2] bg-white p-4 space-y-2">
                  <span className="text-xs font-bold text-[#6D28D9]">
                    English
                  </span>
                  <p className="text-xl font-bold text-[#1a1625]">
                    {currentWord.en.word}
                  </p>
                  <PronunciationChip
                    pronHi={currentWord.en.pronHi}
                    language="en"
                  />
                </div>
              )}

              {showDe && (
                <div className="rounded-xl border border-[#e7dff2] bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#4C1D95]">
                      Deutsch
                    </span>
                    {currentWord.de.gender && (
                      <GenderBadge article={currentWord.de.gender} />
                    )}
                  </div>
                  <p className="text-xl font-bold text-[#1a1625]">
                    {currentWord.de.word}
                  </p>
                  <PronunciationChip
                    pronHi={currentWord.de.pronHi}
                    language="de"
                  />
                </div>
              )}
            </div>

            {/* वैकल्पिक "नियम देखें" टॉगल */}
            <div>
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setShowRule((prev) => !prev);
                }}
                className="lux-btn border border-[#e7dff2] bg-[#FAF9FC] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#F6F2FB]"
              >
                <Lightbulb className="h-3.5 w-3.5 text-[#6D28D9]" />
                <span className="font-devanagari">
                  {showRule ? "नियम छुपाएँ" : "नियम देखें"}
                </span>
                {showRule ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showRule && (
                <div className="mt-2.5 rounded-xl border border-[#e7dff2] bg-[#F6F2FB]/70 p-3.5 space-y-3 text-xs">
                  <div
                    className={`grid gap-2.5 ${
                      showEn && showDe ? "sm:grid-cols-2" : "grid-cols-1"
                    }`}
                  >
                    {showEn && (
                      <div className="rounded-lg border border-[#e7dff2] bg-white p-3 space-y-1.5">
                        <p className="font-devanagari text-[11px] font-bold text-[#6D28D9]">
                          English नियम और उदाहरण
                        </p>
                        <p className="font-devanagari leading-relaxed text-[#6b647a]">
                          {currentWord.en.grammarNoteHi}
                        </p>
                        <div className="border-t border-[#e7dff2] pt-2 space-y-1">
                          <p className="text-sm font-semibold text-[#1a1625]">
                            {currentWord.en.example}
                          </p>
                          <PronunciationChip
                            pronHi={currentWord.en.examplePronHi}
                            language="en"
                            size="sm"
                          />
                          <p className="font-devanagari text-[#6b647a]">
                            {currentWord.en.exampleHi}
                          </p>
                        </div>
                      </div>
                    )}

                    {showDe && (
                      <div className="rounded-lg border border-[#e7dff2] bg-white p-3 space-y-1.5">
                        <p className="font-devanagari text-[11px] font-bold text-[#4C1D95]">
                          Deutsch नियम और उदाहरण
                        </p>
                        <p className="font-devanagari leading-relaxed text-[#6b647a]">
                          {currentWord.de.grammarNoteHi}
                        </p>
                        <div className="border-t border-[#e7dff2] pt-2 space-y-1">
                          <p className="text-sm font-semibold text-[#1a1625]">
                            {currentWord.de.example}
                          </p>
                          <PronunciationChip
                            pronHi={currentWord.de.examplePronHi}
                            language="de"
                            size="sm"
                          />
                          <p className="font-devanagari text-[#6b647a]">
                            {currentWord.de.exampleHi}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start gap-1.5 rounded-lg border border-[#e7dff2] bg-white p-2.5">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
                    <p className="font-devanagari text-[#1a1625]">
                      <strong className="text-[#4C1D95]">खास बात:</strong>{" "}
                      {currentWord.comparisonTipHi}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* नीचे के बटन: पिछला, + दोहराव कार्ड, याद हो गया / अगला */}
            {(() => {
              const vocabState = state.vocabProgress[currentWord.id];
              const inFlashcards = Boolean(
                vocabState && vocabState.status !== "new"
              );

              return (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeFocusIndex === 0}
                      onClick={() => {
                        playSound("tap", state.soundEnabled);
                        setFocusIndex((prev) => Math.max(0, prev - 1));
                        setShowRule(false);
                      }}
                      className="lux-btn border border-[#e7dff2] bg-white px-3 py-2 text-xs text-[#1a1625] hover:bg-[#F6F2FB]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span className="font-devanagari">पिछला</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleAddToFlashcards(e, currentWord)}
                      className={`lux-btn border px-3 py-2 text-xs ${
                        inFlashcards
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : "border-[#e7dff2] bg-[#F6F2FB] text-[#4C1D95] hover:bg-[#EDE9FE]"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span className="font-devanagari">
                        {inFlashcards ? "दोहराव में जुड़ा ✓" : "+ दोहराव कार्ड"}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleKnowAndNext}
                    className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2 text-sm"
                  >
                    <span className="font-devanagari">
                      {isLastWord
                        ? "याद हो गया · पाठ पूरा ✓"
                        : "याद हो गया / अगला →"}
                    </span>
                  </button>
                </div>
              );
            })()}
          </div>
        )}

        {/* त्वरित संदर्भ: पूरी सूची देखें */}
        {viewMode === "list" && (
          <div>
            <div className="hidden border-b border-[#e7dff2] bg-[#f6f2fb]/70 px-3 py-2 text-[11px] font-bold text-[#4C1D95] md:grid md:grid-cols-12 md:gap-3">
              <div className="col-span-3 font-devanagari">हिंदी</div>
              {showEn && (
                <div className={showDe ? "col-span-3" : "col-span-6"}>
                  English + उच्चारण
                </div>
              )}
              {showDe && (
                <div className={showEn ? "col-span-4" : "col-span-7"}>
                  Deutsch + उच्चारण
                </div>
              )}
              <div className="col-span-2 text-right font-devanagari">
                दोहराव / सेव
              </div>
            </div>

            <div className="divide-y divide-[#e7dff2]">
              {words.map((entry) => {
                const isExpanded = expandedWordId === entry.id;
                const vocabState = state.vocabProgress[entry.id];
                const inFlashcards = Boolean(
                  vocabState && vocabState.status !== "new"
                );

                return (
                  <div key={entry.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => handleToggleCard(entry.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleToggleCard(entry.id);
                        }
                      }}
                      className={`lux-row cursor-pointer px-3 py-2.5 ${
                        isExpanded ? "bg-[#f6f2fb]/60" : ""
                      }`}
                    >
                      <div className="flex flex-col gap-2 md:grid md:grid-cols-12 md:items-center md:gap-3">
                        <div className="flex items-start justify-between gap-2 md:col-span-3 md:block">
                          <div className="min-w-0">
                            <p className="font-devanagari text-sm font-bold text-[#1a1625] sm:text-[15px]">
                              {entry.hindi}
                            </p>
                            <span className="font-devanagari text-[11px] font-medium text-[#6b647a]">
                              {entry.categoryHi}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
                            <button
                              type="button"
                              onClick={(e) => handleAddToFlashcards(e, entry)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                                inFlashcards
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-[#e7dff2] bg-white text-[#6D28D9] hover:bg-[#f6f2fb]"
                              }`}
                            >
                              <Sparkles className="h-3 w-3" />
                              <span className="font-devanagari">
                                {inFlashcards ? "जुड़ा" : "+ कार्ड"}
                              </span>
                            </button>
                            <BookmarkToggleButton
                              id={entry.id}
                              type="vocab"
                              title={`${entry.hindi} — ${entry.en.word} / ${entry.de.word}`}
                              subtitle={activeChapter.titleHi}
                              href="/essentials"
                              compact
                            />
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-[#6D28D9]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#6b647a]" />
                            )}
                          </div>
                        </div>

                        <div
                          className={`grid gap-2 md:contents ${
                            showEn && showDe ? "grid-cols-2" : "grid-cols-1"
                          }`}
                        >
                          {showEn && (
                            <div
                              className={
                                showDe ? "md:col-span-3" : "md:col-span-6"
                              }
                            >
                              <p className="text-sm font-bold text-[#1a1625]">
                                {entry.en.word}
                              </p>
                              <p className="font-devanagari text-xs font-medium text-[#6D28D9]">
                                {entry.en.pronHi}
                              </p>
                            </div>
                          )}

                          {showDe && (
                            <div
                              className={
                                showEn ? "md:col-span-4" : "md:col-span-7"
                              }
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-bold text-[#1a1625]">
                                  {entry.de.word}
                                </p>
                                {entry.de.gender && (
                                  <GenderBadge article={entry.de.gender} />
                                )}
                              </div>
                              <p className="font-devanagari text-xs font-medium text-[#4C1D95]">
                                {entry.de.pronHi}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="hidden items-center justify-end gap-1.5 md:col-span-2 md:flex">
                          <button
                            type="button"
                            onClick={(e) => handleAddToFlashcards(e, entry)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              inFlashcards
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-[#e7dff2] bg-white text-[#6D28D9] hover:bg-[#f6f2fb]"
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            <span className="font-devanagari">
                              {inFlashcards ? "जुड़ा" : "+ कार्ड"}
                            </span>
                          </button>
                          <BookmarkToggleButton
                            id={entry.id}
                            type="vocab"
                            title={`${entry.hindi} — ${entry.en.word} / ${entry.de.word}`}
                            subtitle={activeChapter.titleHi}
                            href="/essentials"
                            compact
                          />
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-[#6D28D9]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[#6b647a]" />
                          )}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-[#e7dff2] bg-[#f6f2fb]/70 px-3 py-2.5 text-xs sm:px-4">
                        <div
                          className={`grid gap-2.5 ${
                            showEn && showDe ? "md:grid-cols-2" : "grid-cols-1"
                          }`}
                        >
                          {showEn && (
                            <div className="rounded-lg border border-[#e7dff2] bg-white p-2.5">
                              <p className="font-devanagari text-[11px] font-bold text-[#6D28D9]">
                                English नियम और उदाहरण
                              </p>
                              <p className="font-devanagari mt-1 leading-relaxed text-[#6b647a]">
                                {entry.en.grammarNoteHi}
                              </p>
                              <div className="mt-2 border-t border-[#e7dff2] pt-1.5">
                                <p className="text-sm font-semibold text-[#1a1625]">
                                  {entry.en.example}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                  <PronunciationChip
                                    pronHi={entry.en.examplePronHi}
                                    language="en"
                                    size="sm"
                                  />
                                  <span className="font-devanagari text-[#6b647a]">
                                    {entry.en.exampleHi}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}

                          {showDe && (
                            <div className="rounded-lg border border-[#e7dff2] bg-white p-2.5">
                              <p className="font-devanagari text-[11px] font-bold text-[#4C1D95]">
                                Deutsch नियम और उदाहरण
                              </p>
                              <p className="font-devanagari mt-1 leading-relaxed text-[#6b647a]">
                                {entry.de.grammarNoteHi}
                              </p>
                              <div className="mt-2 border-t border-[#e7dff2] pt-1.5">
                                <p className="text-sm font-semibold text-[#1a1625]">
                                  {entry.de.example}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                  <PronunciationChip
                                    pronHi={entry.de.examplePronHi}
                                    language="de"
                                    size="sm"
                                  />
                                  <span className="font-devanagari text-[#6b647a]">
                                    {entry.de.exampleHi}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-[#e7dff2] bg-white px-2.5 py-2 text-xs text-[#1a1625]">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
                          <p className="font-devanagari">
                            <span className="font-bold text-[#4C1D95]">
                              खास बात:{" "}
                            </span>
                            {entry.comparisonTipHi}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
