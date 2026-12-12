"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { S1_CHAPTERS } from "@/data/s1-foundation";
import type { FoundationItem, S1Chapter, SoundRule } from "@/types/academy";
import {
  CefrPill,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

type FoundationStep = 1 | 2 | 3;

export default function FoundationClient() {
  const { state, hydrated, recordChapterResult, recordStudyMinutes } =
    useAcademy();
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    S1_CHAPTERS[0]?.id ?? "s1-ch-1"
  );
  const [step, setStep] = useState<FoundationStep>(1);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [revealedHindiIds, setRevealedHindiIds] = useState<
    Record<string, boolean>
  >({});

  const activeChapter: S1Chapter | undefined = useMemo(
    () => S1_CHAPTERS.find((c) => c.id === selectedChapterId) ?? S1_CHAPTERS[0],
    [selectedChapterId]
  );

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  const completedCount = useMemo(
    () =>
      S1_CHAPTERS.filter((ch) => Boolean(state.chapterProgress[ch.id]?.completed))
        .length,
    [state.chapterProgress]
  );

  if (!activeChapter) {
    return null;
  }

  const isCompleted = Boolean(
    state.chapterProgress[activeChapter.id]?.completed
  );
  const isAdvancedLevel =
    activeChapter.cefr === "B1" || activeChapter.cefr === "B2";
  const shouldFadeHindi = state.fadeHindiByLevel && isAdvancedLevel;
  const hindiHintVisible =
    !shouldFadeHindi || Boolean(revealedHindiIds[activeChapter.id]);

  const filteredSoundRules: SoundRule[] = activeChapter.soundRules.filter(
    (rule) => {
      if (rule.language === "en") return showEn;
      if (rule.language === "de") return showDe;
      return true;
    }
  );

  const activeItem: FoundationItem | undefined =
    activeChapter.items.find((item) => item.id === selectedItemId) ??
    activeChapter.items[0];

  const activeIndex = S1_CHAPTERS.findIndex((c) => c.id === activeChapter.id);
  const nextChapter =
    activeIndex >= 0 && activeIndex < S1_CHAPTERS.length - 1
      ? S1_CHAPTERS[activeIndex + 1]
      : null;

  const handleSelectChapter = (chapterId: string) => {
    playSound("tap", state.soundEnabled);
    setSelectedChapterId(chapterId);
    setSelectedItemId(null);
    setStep(1);
  };

  const handleSelectStep = (nextStep: FoundationStep) => {
    playSound("tap", state.soundEnabled);
    setStep(nextStep);
  };

  const handleSelectItem = (itemId: string) => {
    playSound("tap", state.soundEnabled);
    setSelectedItemId(itemId);
  };

  const handleCompleteChapter = () => {
    if (isCompleted) {
      playSound("tap", state.soundEnabled);
      return;
    }
    recordChapterResult(activeChapter.id, 10, 10);
    recordStudyMinutes(5);
    playSound("celebrate", state.soundEnabled);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-3.5">
      <SectionHeader
        badge="कदम 1 · ध्वनि और आधार"
        title="Script, Phonics & Sound Foundations"
        titleHi="लिपि, ध्वनि और उच्चारण की नींव"
        subtitle="Master English & German alphabets, umlauts, and core pronunciation rules."
        subtitleHi="अंग्रेज़ी और जर्मन के अक्षर, विशेष स्वर (ä, ö, ü, ß) और बोलने के आसान नियम।"
        cefr={activeChapter.cefr}
        rightSlot={
          <span className="font-devanagari inline-flex items-center gap-1.5 rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1 text-xs font-semibold text-[#4C1D95]">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            {hydrated ? completedCount : 0}/{S1_CHAPTERS.length} पूरे
          </span>
        }
      />

      {/* पाठ चुनने की पट्टी (ch.titleHi) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {S1_CHAPTERS.map((ch) => {
          const done = hydrated && Boolean(state.chapterProgress[ch.id]?.completed);
          const active = ch.id === activeChapter.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChapter(ch.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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
                पाठ {ch.number}
              </span>
              <span className="font-devanagari max-w-[155px] truncate">
                {ch.titleHi}
              </span>
            </button>
          );
        })}
      </div>

      {/* सक्रिय पाठ शीर्षक + 3-चरण गाइडेड स्टेपर */}
      <section className="lux-panel overflow-hidden">
        <div className="border-b border-[#e7dff2] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-devanagari rounded-md bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                पाठ {activeChapter.number} / {S1_CHAPTERS.length}
              </span>
              <CefrPill level={activeChapter.cefr} />
              {isCompleted && (
                <span className="font-devanagari inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  पूरा हुआ
                </span>
              )}
            </div>
          </div>

          <h2 className="font-devanagari mt-2 text-base font-bold text-[#1a1625] sm:text-lg">
            {activeChapter.titleHi}
          </h2>
        </div>

        {/* 3-चरण बार */}
        <div className="grid grid-cols-3 divide-x divide-[#e7dff2] border-b border-[#e7dff2] bg-[#F6F2FB]/70">
          {(
            [
              { id: 1, label: "चरण 1: नियम समझें" },
              { id: 2, label: "चरण 2: अक्षर और आवाज़ अभ्यास" },
              { id: 3, label: "चरण 3: पाठ पूरा करें" },
            ] as const
          ).map((tab) => {
            const active = step === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectStep(tab.id)}
                className={`font-devanagari px-2 py-2.5 text-center text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#4C1D95] hover:bg-[#EDE9FE]/70"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* चरण 1: नियम समझें */}
        {step === 1 && (
          <div className="p-3.5 sm:p-5 space-y-4">
            <div className="space-y-2">
              {shouldFadeHindi && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("tap", state.soundEnabled);
                    setRevealedHindiIds((prev) => ({
                      ...prev,
                      [activeChapter.id]: !prev[activeChapter.id],
                    }));
                  }}
                  className="lux-btn border border-[#e7dff2] bg-[#f6f2fb] px-2.5 py-1 text-xs text-[#4C1D95] hover:bg-[#EDE9FE]"
                >
                  {hindiHintVisible ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span className="font-devanagari">हिंदी व्याख्या छुपाएँ</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span className="font-devanagari">हिंदी व्याख्या देखें</span>
                    </>
                  )}
                </button>
              )}

              {hindiHintVisible && (
                <div className="rounded-xl border border-[#e7dff2] bg-[#f6f2fb] p-3.5 text-sm leading-relaxed text-[#1a1625]">
                  <p className="font-devanagari text-xs font-bold text-[#6D28D9] mb-1">
                    मुख्य नियम (हिंदी में)
                  </p>
                  <p className="font-devanagari">{activeChapter.explanationHi}</p>
                </div>
              )}
            </div>

            {filteredSoundRules.length > 0 && (
              <div className="rounded-xl border border-[#e7dff2] overflow-hidden">
                <div className="flex items-center justify-between bg-[#f6f2fb]/70 px-3.5 py-2 border-b border-[#e7dff2]">
                  <div className="flex items-center gap-1.5">
                    <Volume2 className="h-4 w-4 text-[#6D28D9]" />
                    <h3 className="font-devanagari text-xs font-bold text-[#4C1D95]">
                      खास ध्वनि नियम ({filteredSoundRules.length})
                    </h3>
                  </div>
                </div>

                <div className="divide-y divide-[#e7dff2] bg-white">
                  {filteredSoundRules.map((rule) => {
                    const isDe = rule.language === "de";
                    return (
                      <div
                        key={rule.id}
                        className="p-3 sm:px-4 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-[#e7dff2] bg-[#f6f2fb] px-2 py-0.5 font-mono text-xs font-bold text-[#4C1D95]">
                              {rule.pattern}
                            </span>
                            <span className="rounded bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#6D28D9]">
                              {isDe ? "Deutsch" : "English"}
                            </span>
                            <span className="font-devanagari text-sm font-semibold text-[#1a1625]">
                              आवाज़: {rule.soundHi}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#1a1625]">
                              {rule.example}
                            </span>
                            <span className="font-devanagari text-xs text-[#6b647a]">
                              ({rule.exampleMeaningHi})
                            </span>
                            <PronunciationChip
                              pronHi={rule.examplePronHi}
                              language={rule.language}
                              size="sm"
                            />
                          </div>
                        </div>
                        <p className="font-devanagari text-xs text-[#6b647a]">
                          <strong className="text-[#4C1D95]">याद रखें:</strong>{" "}
                          {rule.tipHi}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => handleSelectStep(2)}
                className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2 text-sm"
              >
                <span className="font-devanagari">
                  आगे बढ़ें: अक्षर और आवाज़ अभ्यास →
                </span>
              </button>
            </div>
          </div>
        )}

        {/* चरण 2: अक्षर और आवाज़ अभ्यास (इनलाइन चयनित कार्ड + टाइल्स) */}
        {step === 2 && (
          <div className="p-3.5 sm:p-5 space-y-4">
            {/* चयनित अक्षर / ध्वनि का साफ इनलाइन कार्ड (कोई sticky bottom bar नहीं) */}
            {activeItem && (
              <div className="rounded-xl border border-[#d6c8eb] bg-[#F6F2FB] p-3.5 sm:p-4">
                <div className="mb-2.5 flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-[#6D28D9]" />
                  <span className="font-devanagari text-xs font-bold text-[#4C1D95]">
                    चुना हुआ अक्षर / ध्वनि:
                  </span>
                  <span className="font-devanagari text-sm font-bold text-[#1a1625]">
                    {activeItem.labelHi}
                  </span>
                </div>

                <div
                  className={`grid gap-2.5 ${
                    showEn && showDe ? "md:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {showEn && activeItem.en && (
                    <div className="rounded-lg border border-[#e7dff2] bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[11px] font-bold text-[#6D28D9]">
                            English
                          </span>
                          <span className="text-base font-bold text-[#1a1625]">
                            {activeItem.en.text}
                          </span>
                        </div>
                        <PronunciationChip
                          pronHi={activeItem.en.pronHi}
                          language="en"
                          size="sm"
                        />
                      </div>
                      {(activeItem.en.noteHi || activeItem.en.example) && (
                        <div className="mt-2 space-y-1 border-t border-[#e7dff2] pt-2 text-xs text-[#6b647a]">
                          {activeItem.en.noteHi && (
                            <p className="font-devanagari">
                              <strong className="text-[#4C1D95]">नियम:</strong>{" "}
                              {activeItem.en.noteHi}
                            </p>
                          )}
                          {activeItem.en.example && (
                            <p className="text-[#1a1625]">
                              <span className="font-semibold">
                                उदाहरण: {activeItem.en.example}
                              </span>
                              {activeItem.en.examplePronHi && (
                                <span className="font-devanagari ml-1.5 text-[#6D28D9]">
                                  ({activeItem.en.examplePronHi})
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {showDe && activeItem.de && (
                    <div className="rounded-lg border border-[#e7dff2] bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[11px] font-bold text-[#4C1D95]">
                            Deutsch
                          </span>
                          <span className="text-base font-bold text-[#1a1625]">
                            {activeItem.de.text}
                          </span>
                        </div>
                        <PronunciationChip
                          pronHi={activeItem.de.pronHi}
                          language="de"
                          size="sm"
                        />
                      </div>
                      {(activeItem.de.noteHi || activeItem.de.example) && (
                        <div className="mt-2 space-y-1 border-t border-[#e7dff2] pt-2 text-xs text-[#6b647a]">
                          {activeItem.de.noteHi && (
                            <p className="font-devanagari">
                              <strong className="text-[#4C1D95]">नियम:</strong>{" "}
                              {activeItem.de.noteHi}
                            </p>
                          )}
                          {activeItem.de.example && (
                            <p className="text-[#1a1625]">
                              <span className="font-semibold">
                                उदाहरण: {activeItem.de.example}
                              </span>
                              {activeItem.de.examplePronHi && (
                                <span className="font-devanagari ml-1.5 text-[#6D28D9]">
                                  ({activeItem.de.examplePronHi})
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#6D28D9]" />
                  <h3 className="font-devanagari text-xs font-bold text-[#1a1625] sm:text-sm">
                    किसी भी कार्ड पर टैप करके ऊपर पूरा उच्चारण देखें
                  </h3>
                </div>
                <span className="font-devanagari text-xs text-[#6b647a]">
                  {activeChapter.items.length} अक्षर
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {activeChapter.items.map((item) => {
                  const selected = activeItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-[#6D28D9] bg-[#EDE9FE]/80 ring-1 ring-[#6D28D9]"
                          : "border-[#e7dff2] bg-[#FAF9FC] hover:bg-[#f6f2fb]"
                      }`}
                    >
                      <p className="font-devanagari truncate text-[11px] font-semibold text-[#6D28D9]">
                        {item.labelHi}
                      </p>
                      <div className="mt-1 space-y-1">
                        {showEn && item.en && (
                          <div>
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="truncate text-sm font-bold text-[#1a1625]">
                                {item.en.text}
                              </span>
                              <span className="shrink-0 text-[10px] font-semibold text-[#6b647a]">
                                EN
                              </span>
                            </div>
                            <p className="font-devanagari truncate text-[11px] text-[#4C1D95]">
                              {item.en.pronHi}
                            </p>
                          </div>
                        )}

                        {showDe && item.de && (
                          <div className="border-t border-[#e7dff2]/80 pt-1">
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="truncate text-sm font-bold text-[#1a1625]">
                                {item.de.text}
                              </span>
                              <span className="shrink-0 text-[10px] font-semibold text-[#6b647a]">
                                DE
                              </span>
                            </div>
                            <p className="font-devanagari truncate text-[11px] text-[#4C1D95]">
                              {item.de.pronHi}
                            </p>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] pt-3">
              <button
                type="button"
                onClick={() => handleSelectStep(1)}
                className="lux-btn border border-[#e7dff2] bg-white px-3.5 py-2 text-xs text-[#1a1625] hover:bg-[#f6f2fb]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="font-devanagari">नियम देखें</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectStep(3)}
                className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2 text-sm"
              >
                <span className="font-devanagari">
                  आगे बढ़ें: पाठ पूरा करें →
                </span>
              </button>
            </div>
          </div>
        )}

        {/* चरण 3: पाठ पूरा करें */}
        {step === 3 && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="rounded-xl border border-[#e7dff2] bg-[#F6F2FB] p-4 sm:p-5 space-y-3">
              <h3 className="font-devanagari text-base font-bold text-[#1a1625]">
                शाबाश! आपने पाठ {activeChapter.number} का अभ्यास देख लिया
              </h3>
              <p className="font-devanagari text-sm text-[#6b647a]">
                इस पाठ को पूरा चिह्नित करें या छोटा अभ्यास खेल खेलकर अपनी याददाश्त पक्की करें।
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCompleteChapter}
                  className={`lux-btn border px-4 py-2.5 text-sm ${
                    isCompleted
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="font-devanagari">अध्याय पूरा हुआ ✓</span>
                </button>

                <Link
                  href={`/practice?section=s1&chapter=${encodeURIComponent(activeChapter.id)}`}
                  onClick={() => playSound("tap", state.soundEnabled)}
                  className="lux-btn bg-[#6D28D9] px-4 py-2.5 text-sm text-white hover:bg-[#4C1D95]"
                >
                  <span className="font-devanagari">छोटा अभ्यास खेल →</span>
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] pt-3">
              <button
                type="button"
                onClick={() => handleSelectStep(2)}
                className="lux-btn border border-[#e7dff2] bg-white px-3.5 py-2 text-xs text-[#1a1625] hover:bg-[#f6f2fb]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="font-devanagari">अक्षर अभ्यास</span>
              </button>

              {nextChapter && (
                <button
                  type="button"
                  onClick={() => handleSelectChapter(nextChapter.id)}
                  className="lux-btn border border-[#e7dff2] bg-white px-3.5 py-2 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
                >
                  <span className="font-devanagari">
                    अगला पाठ: {nextChapter.titleHi}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
