"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  GitCompare,
  Sparkles,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { S3_CHAPTERS } from "@/data/s3-grammar";
import type { S3GrammarChapter } from "@/types/academy";
import {
  BookmarkToggleButton,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

type LessonStep = 1 | 2 | 3 | 4;

interface GrammarLessonClientProps {
  chapter: S3GrammarChapter;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-bold text-[#1a1625]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function GrammarLessonClient({
  chapter,
}: GrammarLessonClientProps) {
  const {
    state,
    recordChapterResult,
    savePersonalNote,
    recordStudyMinutes,
  } = useAcademy();

  const noteKey = `grammar:${chapter.id}`;
  const savedNote = state.personalNotes[noteKey] ?? "";
  const [step, setStep] = useState<LessonStep>(1);
  const [comparisonIndex, setComparisonIndex] = useState<number>(0);
  const [noteDraft, setNoteDraft] = useState<string>(savedNote);
  const [noteJustSaved, setNoteJustSaved] = useState(false);
  const [showHindiHint, setShowHindiHint] = useState(false);

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  const isAdvanced = chapter.cefr === "B1" || chapter.cefr === "B2";
  const shouldFadeHindi = state.fadeHindiByLevel && isAdvanced;
  const hindiVisible = !shouldFadeHindi || showHindiHint;

  const progress = state.chapterProgress[chapter.id];
  const isCompleted = Boolean(progress?.completed);

  const { prevChapter, nextChapter } = useMemo(() => {
    const idx = S3_CHAPTERS.findIndex((c) => c.id === chapter.id);
    return {
      prevChapter: idx > 0 ? S3_CHAPTERS[idx - 1] : null,
      nextChapter:
        idx >= 0 && idx < S3_CHAPTERS.length - 1 ? S3_CHAPTERS[idx + 1] : null,
    };
  }, [chapter.id]);

  const filteredMistakes = chapter.commonMistakes.filter((m) => {
    if (m.language === "en") return showEn;
    if (m.language === "de") return showDe;
    return true;
  });

  const comparisons = chapter.comparisons;
  const safeComparisonIdx = Math.min(
    comparisonIndex,
    Math.max(0, comparisons.length - 1)
  );
  const activeComparison = comparisons[safeComparisonIdx];

  const handleSelectStep = (nextStep: LessonStep) => {
    playSound("tap", state.soundEnabled);
    setStep(nextStep);
  };

  const handleSaveNote = () => {
    savePersonalNote(noteKey, noteDraft);
    playSound("success", state.soundEnabled);
    setNoteJustSaved(true);
    setTimeout(() => setNoteJustSaved(false), 2000);
  };

  const handleMarkDone = () => {
    if (isCompleted) {
      playSound("tap", state.soundEnabled);
      return;
    }
    recordChapterResult(chapter.id, 10, 10);
    recordStudyMinutes(8);
    playSound("celebrate", state.soundEnabled);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-3.5">
      {/* ऊपरी पट्टी: वापस और सेव/पूरा बटन */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/grammar"
          onClick={() => playSound("tap", state.soundEnabled)}
          className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#1a1625] hover:bg-[#f6f2fb]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="font-devanagari">सभी अध्याय (भाग A–O)</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <BookmarkToggleButton
            id={`grammar-${chapter.id}`}
            type="grammar"
            title={`अध्याय ${chapter.number}: ${chapter.titleHi}`}
            subtitle={`भाग ${chapter.partCode} · ${chapter.titleHi}`}
            href={`/grammar/${chapter.slug}`}
          />
          <button
            type="button"
            onClick={handleMarkDone}
            className={`lux-btn border px-3 py-1.5 text-xs ${
              isCompleted
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span className="font-devanagari">अध्याय पूरा हुआ ✓</span>
          </button>
        </div>
      </div>

      <SectionHeader
        badge={`भाग ${chapter.partCode} · अध्याय ${chapter.number}`}
        title={chapter.title}
        titleHi={chapter.titleHi}
        subtitle="Comparative Hindi → English & German Lesson"
        subtitleHi="एक कदम एक बार — सरल हिंदी में नियम, अंतर, उदाहरण और अभ्यास।"
        cefr={chapter.cefr}
      />

      {/* 4-चरण गाइडेड स्टेपर */}
      <section className="lux-panel overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#e7dff2] border-b border-[#e7dff2] bg-[#F6F2FB]/70">
          {(
            [
              { id: 1, label: "1. नियम समझें" },
              { id: 2, label: "2. अंतर देखें" },
              { id: 3, label: "3. उदाहरण और गलतियाँ" },
              { id: 4, label: "4. नोट्स और अभ्यास" },
            ] as const
          ).map((tab) => {
            const active = step === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectStep(tab.id)}
                className={`font-devanagari px-2.5 py-2.5 text-center text-xs font-semibold transition-colors cursor-pointer ${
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
          <div className="p-4 sm:p-5 space-y-4">
            {shouldFadeHindi && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    playSound("tap", state.soundEnabled);
                    setShowHindiHint((p) => !p);
                  }}
                  className="lux-btn border border-[#e7dff2] bg-[#F6F2FB] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#EDE9FE]"
                >
                  {hindiVisible ? (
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
              </div>
            )}

            {hindiVisible && (
              <div className="rounded-xl border border-[#e7dff2] bg-[#F6F2FB] p-4 space-y-1.5">
                <p className="font-devanagari text-xs font-bold text-[#6D28D9]">
                  मुख्य नियम (हिंदी में)
                </p>
                <p className="font-devanagari text-sm sm:text-[15px] leading-relaxed text-[#1a1625]">
                  {renderFormattedText(chapter.hindiExplanation)}
                </p>
              </div>
            )}

            {(showEn || showDe) && (
              <div
                className={`grid gap-3 ${
                  showEn && showDe ? "sm:grid-cols-2" : "grid-cols-1"
                }`}
              >
                {showEn && (
                  <div className="rounded-xl border border-[#e7dff2] bg-white p-3.5 space-y-1">
                    <span className="font-devanagari text-xs font-bold text-[#6D28D9]">
                      English वाक्य सूत्र
                    </span>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-[#1a1625]">
                      {chapter.enStructure}
                    </p>
                  </div>
                )}

                {showDe && (
                  <div className="rounded-xl border border-[#e7dff2] bg-white p-3.5 space-y-1">
                    <span className="font-devanagari text-xs font-bold text-[#4C1D95]">
                      Deutsch वाक्य सूत्र
                    </span>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-[#1a1625]">
                      {chapter.deStructure}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end border-t border-[#e7dff2] pt-3">
              <button
                type="button"
                onClick={() => handleSelectStep(2)}
                className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2 text-sm"
              >
                <span className="font-devanagari">
                  आगे बढ़ें: अंतर देखें →
                </span>
              </button>
            </div>
          </div>
        )}

        {/* चरण 2: अंतर देखें (बिना क्षैतिज स्क्रॉल के 1-बिंदु कार्ड) */}
        {step === 2 && (
          <div className="p-4 sm:p-5 space-y-4">
            {comparisons.length === 0 ? (
              <div className="rounded-xl border border-[#e7dff2] bg-[#F6F2FB] p-4 text-center">
                <p className="font-devanagari text-sm text-[#6b647a]">
                  इस अध्याय के लिए उदाहरण अगले चरण में देखें।
                </p>
              </div>
            ) : (
              activeComparison && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <GitCompare className="h-4 w-4 text-[#6D28D9]" />
                      <span className="font-devanagari text-xs font-bold text-[#4C1D95]">
                        तुलना बिंदु {safeComparisonIdx + 1} / {comparisons.length}
                      </span>
                    </div>

                    {comparisons.length > 1 && (
                      <div className="flex items-center gap-1">
                        {comparisons.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              playSound("tap", state.soundEnabled);
                              setComparisonIndex(idx);
                            }}
                            className={`h-6 w-6 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                              idx === safeComparisonIdx
                                ? "bg-[#6D28D9] text-white"
                                : "border border-[#e7dff2] bg-white text-[#4C1D95] hover:bg-[#F6F2FB]"
                            }`}
                          >
                            {idx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 1-बिंदु स्टैक्ड तुलना कार्ड */}
                  <div className="rounded-xl border border-[#e7dff2] bg-white overflow-hidden">
                    <div className="border-b border-[#e7dff2] bg-[#F6F2FB] px-4 py-2.5">
                      <h3 className="font-devanagari text-sm sm:text-base font-bold text-[#1a1625]">
                        {activeComparison.titleHi}
                      </h3>
                    </div>

                    <div className="divide-y divide-[#e7dff2]">
                      <div className="p-3.5 space-y-1">
                        <span className="font-devanagari inline-block rounded bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                          हिंदी
                        </span>
                        <p className="font-devanagari text-sm leading-relaxed text-[#1a1625]">
                          {activeComparison.hindiDoes}
                        </p>
                      </div>

                      {showEn && (
                        <div className="p-3.5 space-y-1">
                          <span className="inline-block rounded bg-[#F6F2FB] px-2 py-0.5 text-[11px] font-bold text-[#6D28D9]">
                            English
                          </span>
                          <p className="text-sm leading-relaxed text-[#1a1625]">
                            {activeComparison.enRule}
                          </p>
                        </div>
                      )}

                      {showDe && (
                        <div className="p-3.5 space-y-1">
                          <span className="inline-block rounded bg-[#F6F2FB] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                            Deutsch
                          </span>
                          <p className="text-sm leading-relaxed text-[#1a1625]">
                            {activeComparison.deRule}
                          </p>
                        </div>
                      )}

                      <div className="bg-red-50/50 p-3.5 space-y-1">
                        <span className="font-devanagari inline-block rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700">
                          सावधानी
                        </span>
                        <p className="font-devanagari text-sm leading-relaxed text-red-800">
                          {activeComparison.commonMistakeHi}
                        </p>
                      </div>
                    </div>
                  </div>

                  {comparisons.length > 1 && (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={safeComparisonIdx === 0}
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setComparisonIndex((i) => Math.max(0, i - 1));
                        }}
                        className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#1a1625] hover:bg-[#F6F2FB]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span className="font-devanagari">पिछला बिंदु</span>
                      </button>
                      <button
                        type="button"
                        disabled={safeComparisonIdx >= comparisons.length - 1}
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setComparisonIndex((i) =>
                            Math.min(comparisons.length - 1, i + 1)
                          );
                        }}
                        className="lux-btn border border-[#e7dff2] bg-[#F6F2FB] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#EDE9FE]"
                      >
                        <span className="font-devanagari">अगला बिंदु</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] pt-3">
              <button
                type="button"
                onClick={() => handleSelectStep(1)}
                className="lux-btn border border-[#e7dff2] bg-white px-3.5 py-2 text-xs text-[#1a1625] hover:bg-[#F6F2FB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="font-devanagari">नियम समझें</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectStep(3)}
                className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2 text-sm"
              >
                <span className="font-devanagari">
                  आगे बढ़ें: उदाहरण और गलतियाँ →
                </span>
              </button>
            </div>
          </div>
        )}

        {/* चरण 3: उदाहरण और गलतियाँ */}
        {step === 3 && (
          <div className="p-4 sm:p-5 space-y-4">
            {chapter.examples.length > 0 && (
              <div className="rounded-xl border border-[#e7dff2] overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#e7dff2] bg-[#f6f2fb]/75 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[#6D28D9]" />
                    <h3 className="font-devanagari text-sm font-bold text-[#1a1625]">
                      तीन भाषाओं के उदाहरण ({chapter.examples.length})
                    </h3>
                  </div>
                </div>

                <div className="divide-y divide-[#e7dff2] bg-white">
                  {chapter.examples.map((ex, index) => (
                    <div key={ex.id} className="p-3.5 space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-bold text-[#6D28D9]">
                            {index + 1}.
                          </span>
                          <p className="font-devanagari text-sm font-bold text-[#1a1625] sm:text-[15px]">
                            {ex.hindi}
                          </p>
                        </div>
                        {ex.noteHi && (
                          <span className="font-devanagari rounded bg-[#f6f2fb] px-2 py-0.5 text-[11px] font-medium text-[#4C1D95]">
                            {ex.noteHi}
                          </span>
                        )}
                      </div>

                      <div
                        className={`grid gap-2 ${
                          showEn && showDe ? "sm:grid-cols-2" : "grid-cols-1"
                        }`}
                      >
                        {showEn && (
                          <div className="rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-3 py-2 space-y-1.5">
                            <p className="text-sm font-semibold text-[#1a1625]">
                              <span className="mr-1.5 text-[10px] font-bold uppercase text-[#6D28D9]">
                                EN
                              </span>
                              {ex.en}
                            </p>
                            <PronunciationChip
                              pronHi={ex.enPronHi}
                              language="en"
                              size="sm"
                            />
                          </div>
                        )}

                        {showDe && (
                          <div className="rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-3 py-2 space-y-1.5">
                            <p className="text-sm font-semibold text-[#1a1625]">
                              <span className="mr-1.5 text-[10px] font-bold uppercase text-[#4C1D95]">
                                DE
                              </span>
                              {ex.de}
                            </p>
                            <PronunciationChip
                              pronHi={ex.dePronHi}
                              language="de"
                              size="sm"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredMistakes.length > 0 && (
              <div className="rounded-xl border border-[#e7dff2] overflow-hidden">
                <div className="flex items-center gap-1.5 border-b border-[#e7dff2] bg-[#f6f2fb]/75 px-3.5 py-2.5">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <h3 className="font-devanagari text-sm font-bold text-[#1a1625]">
                    इन आम गलतियों से बचें
                  </h3>
                </div>

                <div className="divide-y divide-[#e7dff2] bg-white">
                  {filteredMistakes.map((mistake) => (
                    <div key={mistake.id} className="p-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4C1D95]">
                          {mistake.language === "de" ? "Deutsch" : "English"}
                        </span>
                        <span className="font-devanagari text-xs font-semibold text-[#1a1625]">
                          {mistake.hindi}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                        <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 font-medium text-red-700 line-through">
                          ✗ {mistake.wrong}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#6b647a]" />
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                          ✓ {mistake.correct}
                        </span>
                      </div>

                      <p className="font-devanagari text-xs text-[#6b647a]">
                        {mistake.whyHi}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] pt-3">
              <button
                type="button"
                onClick={() => handleSelectStep(2)}
                className="lux-btn border border-[#e7dff2] bg-white px-3.5 py-2 text-xs text-[#1a1625] hover:bg-[#F6F2FB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="font-devanagari">अंतर देखें</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectStep(4)}
                className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-4 py-2 text-sm"
              >
                <span className="font-devanagari">
                  आगे बढ़ें: नोट्स और अभ्यास →
                </span>
              </button>
            </div>
          </div>
        )}

        {/* चरण 4: नोट्स और अभ्यास */}
        {step === 4 && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="rounded-xl border border-[#e7dff2] bg-white p-3.5 md:col-span-7">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-[#6D28D9]" />
                    <h3 className="font-devanagari text-sm font-bold text-[#1a1625]">
                      आपके निजी नोट्स (यहीं सेव होते हैं)
                    </h3>
                  </div>
                  {noteJustSaved && (
                    <span className="font-devanagari text-xs font-semibold text-emerald-700">
                      ✓ सेव हो गया
                    </span>
                  )}
                </div>

                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="याद रखने की अपनी ट्रिक या हिंदी नोट लिखें..."
                  className="font-devanagari w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] p-2.5 text-sm text-[#1a1625] outline-none focus:border-[#6D28D9] focus:bg-white"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="lux-btn border border-[#e7dff2] bg-[#F6F2FB] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#EDE9FE]"
                  >
                    <span className="font-devanagari">नोट सेव करें</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[#e7dff2] bg-[#F6F2FB] p-4 md:col-span-5 space-y-3">
                <div>
                  <p className="font-devanagari text-[11px] font-bold text-[#6D28D9]">
                    अध्याय अभ्यास
                  </p>
                  <h3 className="font-devanagari mt-0.5 text-base font-bold text-[#1a1625]">
                    20 प्रश्नों का अभ्यास खेल
                  </h3>
                  <p className="font-devanagari mt-1 text-xs leading-relaxed text-[#6b647a]">
                    अध्याय {chapter.number} के नियमों को पक्का करने के लिए छोटे सवाल हल करें।
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleMarkDone}
                    className={`lux-btn w-full border px-4 py-2 text-xs ${
                      isCompleted
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span className="font-devanagari">अध्याय पूरा हुआ ✓</span>
                  </button>

                  <Link
                    href={`/practice?section=s3&chapter=${encodeURIComponent(chapter.id)}`}
                    onClick={() => playSound("tap", state.soundEnabled)}
                    className="lux-btn w-full bg-[#6D28D9] px-4 py-2.5 text-sm text-white hover:bg-[#4C1D95]"
                  >
                    <span className="font-devanagari">अभ्यास खेल शुरू करें →</span>
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] pt-3">
              <button
                type="button"
                onClick={() => handleSelectStep(3)}
                className="lux-btn border border-[#e7dff2] bg-white px-3.5 py-2 text-xs text-[#1a1625] hover:bg-[#F6F2FB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="font-devanagari">उदाहरण और गलतियाँ</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {prevChapter && (
                  <Link
                    href={`/grammar/${prevChapter.slug}`}
                    onClick={() => playSound("tap", state.soundEnabled)}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#1a1625] hover:bg-[#F6F2FB]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span className="font-devanagari max-w-[160px] truncate">
                      अध्याय {prevChapter.number}: {prevChapter.titleHi}
                    </span>
                  </Link>
                )}

                {nextChapter && (
                  <Link
                    href={`/grammar/${nextChapter.slug}`}
                    onClick={() => playSound("tap", state.soundEnabled)}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#F6F2FB]"
                  >
                    <span className="font-devanagari max-w-[160px] truncate">
                      अध्याय {nextChapter.number}: {nextChapter.titleHi}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
