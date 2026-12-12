"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bookmark,
  Brain,
  CheckCircle2,
  Eye,
  FileText,
  Layers,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { isDueForReview, selectRandomRecallIds } from "@/lib/fsrs";
import { playSound } from "@/lib/sounds";
import { S2_CHAPTERS } from "@/data/s2-essentials";
import { VOCAB_ENTRIES } from "@/data/s4-vocabulary";
import type {
  CEFRLevel,
  FlashcardRating,
  GermanGender,
} from "@/types/academy";
import {
  BookmarkToggleButton,
  CefrPill,
  GenderBadge,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

interface UnifiedFlashcard {
  id: string;
  hindi: string;
  cefr: CEFRLevel;
  badge: string;
  enWord: string;
  enPronHi: string;
  enExample: string;
  enExamplePronHi: string;
  enExampleHi: string;
  deWord: string;
  deArticle: GermanGender;
  deHint?: string;
  dePronHi: string;
  deExample: string;
  deExamplePronHi: string;
  deExampleHi: string;
}

const GERMAN_KEYS = ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"] as const;

const POS_LABELS_HI: Record<string, string> = {
  noun: "संज्ञा",
  verb: "क्रिया",
  adjective: "विशेषण",
  adverb: "क्रिया-विशेषण",
  phrase: "वाक्यांश",
  connector: "योजक",
};

export default function FlashcardsClient() {
  const {
    state,
    recordVocabReview,
    resolveMistake,
    toggleBookmark,
    savePersonalNote,
    recordStudyMinutes,
  } = useAcademy();

  const [activeTab, setActiveTab] = useState<"fsrs" | "recall" | "diary">(
    "fsrs"
  );

  // Tab 1: Flashcards state
  const [showDeckSettings, setShowDeckSettings] = useState(false);
  const [deckFilter, setDeckFilter] = useState<"smart" | "due" | "all">(
    "smart"
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);

  // Tab 2: Recall check state
  const [recallIds, setRecallIds] = useState<string[]>([]);
  const [recallIdx, setRecallIdx] = useState(0);
  const [recallGuess, setRecallGuess] = useState("");
  const [recallRevealed, setRecallRevealed] = useState(false);
  const [recallScore, setRecallScore] = useState({ right: 0, total: 0 });
  const [recallDone, setRecallDone] = useState(false);

  // Tab 3: Diary sub-tabs state
  const [diarySubTab, setDiarySubTab] = useState<
    "mistakes" | "bookmarks" | "notes"
  >("mistakes");
  const [mistakeFilter, setMistakeFilter] = useState<
    "active" | "resolved" | "all"
  >("active");

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  // Build unified flashcard pool from custom vocab + S4 vocab + S2 essentials
  const allCards = useMemo<UnifiedFlashcard[]>(() => {
    const map = new Map<string, UnifiedFlashcard>();

    for (const v of [...state.customVocab, ...VOCAB_ENTRIES]) {
      map.set(v.id, {
        id: v.id,
        hindi: v.hindi,
        cefr: v.cefr,
        badge: POS_LABELS_HI[v.partOfSpeech] ?? v.partOfSpeech,
        enWord: v.en.word,
        enPronHi: v.en.pronHi,
        enExample: v.en.example,
        enExamplePronHi: v.en.examplePronHi,
        enExampleHi: v.en.exampleHi,
        deWord: v.de.word,
        deArticle: v.de.article,
        deHint: v.de.plural
          ? `बहुवचन: ${v.de.plural}`
          : v.de.conjugationHint,
        dePronHi: v.de.pronHi,
        deExample: v.de.example,
        deExamplePronHi: v.de.examplePronHi,
        deExampleHi: v.de.exampleHi,
      });
    }

    for (const ch of S2_CHAPTERS) {
      for (const w of ch.words) {
        if (map.has(w.id)) continue;
        map.set(w.id, {
          id: w.id,
          hindi: w.hindi,
          cefr: ch.cefr,
          badge: w.categoryHi,
          enWord: w.en.word,
          enPronHi: w.en.pronHi,
          enExample: w.en.example,
          enExamplePronHi: w.en.examplePronHi,
          enExampleHi: w.en.exampleHi,
          deWord: w.de.word,
          deArticle: w.de.gender ?? null,
          dePronHi: w.de.pronHi,
          deExample: w.de.example,
          deExamplePronHi: w.de.examplePronHi,
          deExampleHi: w.de.exampleHi,
        });
      }
    }

    return Array.from(map.values());
  }, [state.customVocab]);

  const cardById = useMemo(() => {
    const m = new Map<string, UnifiedFlashcard>();
    for (const c of allCards) m.set(c.id, c);
    return m;
  }, [allCards]);

  const dueCards = useMemo(
    () => allCards.filter((c) => isDueForReview(state.vocabProgress[c.id])),
    [allCards, state.vocabProgress]
  );

  const fsrsDeck = useMemo(() => {
    if (deckFilter === "due") return dueCards;
    if (deckFilter === "all") return allCards;
    const newCards = allCards.filter((c) => {
      const st = state.vocabProgress[c.id]?.status;
      return !st || st === "new";
    });
    const combined = [...dueCards, ...newCards];
    return combined.length > 0 ? combined : allCards.slice(0, 20);
  }, [deckFilter, dueCards, allCards, state.vocabProgress]);

  const currentCard = fsrsDeck[cardIndex % Math.max(1, fsrsDeck.length)];

  const handleFlip = useCallback(() => {
    playSound("flip", state.soundEnabled);
    setIsFlipped((prev) => !prev);
  }, [state.soundEnabled]);

  const handleRateCard = useCallback(
    (rating: FlashcardRating) => {
      if (!currentCard) return;
      recordVocabReview(currentCard.id, rating);
      if (sessionReviewed > 0 && sessionReviewed % 10 === 0) {
        recordStudyMinutes(3);
      }
      playSound(
        rating === "again"
          ? "tap"
          : rating === "easy"
            ? "celebrate"
            : "success",
        state.soundEnabled
      );
      setSessionReviewed((n) => n + 1);
      setIsFlipped(false);
      setCardIndex((prev) => (prev + 1 < fsrsDeck.length ? prev + 1 : 0));
    },
    [
      currentCard,
      recordVocabReview,
      recordStudyMinutes,
      sessionReviewed,
      state.soundEnabled,
      fsrsDeck.length,
    ]
  );

  // Keyboard shortcuts for Tab 1 (Space to flip, 1-4 to rate)
  useEffect(() => {
    if (activeTab !== "fsrs" || !currentCard) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        handleFlip();
      } else if (isFlipped) {
        if (e.key === "1") handleRateCard("again");
        else if (e.key === "2") handleRateCard("hard");
        else if (e.key === "3") handleRateCard("good");
        else if (e.key === "4") handleRateCard("easy");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, currentCard, isFlipped, handleFlip, handleRateCard]);

  // Start / Refresh Recall Check
  const startRecallSprint = useCallback(() => {
    const ids = selectRandomRecallIds(
      state.vocabProgress,
      allCards.map((c) => c.id),
      12
    );
    setRecallIds(ids);
    setRecallIdx(0);
    setRecallGuess("");
    setRecallRevealed(false);
    setRecallScore({ right: 0, total: 0 });
    setRecallDone(false);
  }, [state.vocabProgress, allCards]);

  const activeRecallCard = recallIds[recallIdx]
    ? cardById.get(recallIds[recallIdx])
    : undefined;

  const handleGradeRecall = (knewIt: boolean) => {
    if (!activeRecallCard) return;
    recordVocabReview(activeRecallCard.id, knewIt ? "good" : "again");
    playSound(knewIt ? "success" : "error", state.soundEnabled);
    const nextRight = recallScore.right + (knewIt ? 1 : 0);
    const nextTotal = recallScore.total + 1;
    setRecallScore({ right: nextRight, total: nextTotal });

    if (recallIdx + 1 >= recallIds.length) {
      setRecallDone(true);
      recordStudyMinutes(4);
      playSound("celebrate", state.soundEnabled);
    } else {
      setRecallIdx((i) => i + 1);
      setRecallGuess("");
      setRecallRevealed(false);
    }
  };

  const activeMistakeCount = useMemo(
    () => state.mistakeNotebook.filter((m) => !m.resolved).length,
    [state.mistakeNotebook]
  );

  const filteredMistakes = useMemo(() => {
    return state.mistakeNotebook.filter((m) => {
      if (mistakeFilter === "active") return !m.resolved;
      if (mistakeFilter === "resolved") return m.resolved;
      return true;
    });
  }, [state.mistakeNotebook, mistakeFilter]);

  const personalNoteEntries = useMemo(
    () => Object.entries(state.personalNotes),
    [state.personalNotes]
  );

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      <SectionHeader
        badge="स्मार्ट दोहराव केंद्र"
        title="शब्द कार्ड, याददाश्त जाँच और मेरी डायरी"
        titleHi="सही समय पर शब्दों का दोहराव करें"
        subtitle="एक शांत कार्ड से शब्द दोहराएँ, बिना देखे याद करने की जाँच करें, और अपनी गलतियाँ सुधारें।"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-[#e7dff2] bg-[#f6f2fb] px-2.5 py-1 font-devanagari text-[12px] font-semibold text-[#4c1d95]">
              {dueCards.length} दोहराव बाकी
            </span>
            <span
              className={`rounded-md border px-2.5 py-1 font-devanagari text-[12px] font-semibold ${
                activeMistakeCount > 0
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {activeMistakeCount} गलतियाँ
            </span>
          </div>
        }
      />

      {/* 3 Simple Hindi Tabs */}
      <div className="lux-panel mb-4 grid grid-cols-3 gap-1 p-1">
        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            setActiveTab("fsrs");
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 font-devanagari text-[12px] font-bold transition sm:text-[13px] ${
            activeTab === "fsrs"
              ? "bg-[#6d28d9] text-white"
              : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
          }`}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">शब्द कार्ड (दोहराव)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            if (recallIds.length === 0) {
              startRecallSprint();
            }
            setActiveTab("recall");
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 font-devanagari text-[12px] font-bold transition sm:text-[13px] ${
            activeTab === "recall"
              ? "bg-[#6d28d9] text-white"
              : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
          }`}
        >
          <Brain className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">याददाश्त जाँच</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            setActiveTab("diary");
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 font-devanagari text-[12px] font-bold transition sm:text-[13px] ${
            activeTab === "diary"
              ? "bg-[#6d28d9] text-white"
              : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">मेरी डायरी ({activeMistakeCount})</span>
        </button>
      </div>

      {/* TAB 1: शब्द कार्ड (दोहराव) */}
      {activeTab === "fsrs" && (
        <div className="mx-auto max-w-xl space-y-3">
          {/* Subtle Deck Settings Toggle */}
          <div className="flex items-center justify-between px-1">
            <span className="font-devanagari text-xs font-semibold text-[#6b647a]">
              आज दोहराए गए: <strong className="text-[#4c1d95]">{sessionReviewed}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setShowDeckSettings((p) => !p);
              }}
              className="lux-btn border border-[#e7dff2] bg-white px-2.5 py-1 text-xs text-[#4c1d95] hover:bg-[#f6f2fb]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>⚙️ डेक बदलें</span>
            </button>
          </div>

          {showDeckSettings && (
            <div className="lux-panel flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: "smart", label: `स्मार्ट कतार (${fsrsDeck.length})` },
                    { id: "due", label: `दोहराव बाकी (${dueCards.length})` },
                    { id: "all", label: `सभी शब्द (${allCards.length})` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setDeckFilter(opt.id);
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 font-devanagari text-[12px] font-semibold transition ${
                      deckFilter === opt.id
                        ? "bg-[#6d28d9] text-white"
                        : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {fsrsDeck.length === 0 || !currentCard ? (
            <div className="lux-panel p-8 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-emerald-700" />
              <h3 className="font-devanagari mt-2.5 text-[18px] font-bold text-[#1a1625]">
                शाबाश! आज के सभी दोहराव पूरे हो गए!
              </h3>
              <p className="font-devanagari mt-1 text-[13px] text-[#6b647a]">
                नए शब्द सीखने के लिए स्मार्ट कतार खोलें।
              </p>
              <button
                type="button"
                onClick={() => {
                  setDeckFilter("smart");
                  setCardIndex(0);
                }}
                className="lux-btn mt-4 min-h-[40px] bg-[#6d28d9] px-4 py-2 text-[13px] text-white hover:bg-[#4c1d95]"
              >
                स्मार्ट कतार शुरू करें
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Calm Centered Flashcard */}
              <div
                role="button"
                tabIndex={0}
                onClick={handleFlip}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleFlip();
                }}
                className="lux-panel cursor-pointer overflow-hidden transition hover:border-[#6d28d9]/50"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2">
                  <div className="flex items-center gap-2">
                    <CefrPill level={currentCard.cefr} />
                    <span className="rounded-md bg-white px-2 py-0.5 font-devanagari text-[11px] font-semibold text-[#4c1d95]">
                      {currentCard.badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold text-[#6b647a]">
                      {(cardIndex % fsrsDeck.length) + 1} / {fsrsDeck.length}
                    </span>
                    <BookmarkToggleButton
                      id={currentCard.id}
                      type="vocab"
                      title={`${currentCard.hindi} — ${currentCard.enWord} / ${currentCard.deWord}`}
                      subtitle="शब्द कार्ड से सेव किया गया"
                      href="/flashcards"
                      compact
                    />
                  </div>
                </div>

                <div className="bg-[#faf9fc] px-5 py-7 text-center">
                  <p className="font-devanagari text-[11px] font-bold text-[#6d28d9]">
                    हिंदी शब्द
                  </p>
                  <h2 className="font-devanagari mt-1.5 text-[24px] font-bold text-[#1a1625] sm:text-[28px]">
                    {currentCard.hindi}
                  </h2>
                  {!isFlipped && (
                    <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#e7dff2] bg-white px-3.5 py-1 font-devanagari text-[12px] font-semibold text-[#4c1d95]">
                      <Eye className="h-3.5 w-3.5" />
                      अर्थ देखने के लिए कार्ड पर टैप करें
                    </p>
                  )}
                </div>

                {isFlipped && (
                  <div
                    className={`grid divide-y divide-[#e7dff2] border-t border-[#e7dff2] bg-white ${
                      showEn && showDe
                        ? "sm:grid-cols-2 sm:divide-x sm:divide-y-0"
                        : "grid-cols-1"
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {showEn && (
                      <div className="space-y-1.5 p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#6b647a]">
                          English (अंग्रेज़ी)
                        </p>
                        <p className="text-[17px] font-bold text-[#1a1625]">
                          {currentCard.enWord}
                        </p>
                        <PronunciationChip
                          pronHi={currentCard.enPronHi}
                          language="en"
                          size="sm"
                        />
                        <div className="mt-2 rounded-lg bg-[#faf9fc] px-2.5 py-2 text-[12px]">
                          <p className="font-semibold text-[#1a1625]">
                            {currentCard.enExample}
                          </p>
                          {currentCard.enExamplePronHi && (
                            <p className="font-devanagari mt-0.5 text-[#6b647a]">
                              {currentCard.enExamplePronHi}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {showDe && (
                      <div className="space-y-1.5 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#6b647a]">
                            Deutsch (जर्मन)
                          </p>
                          {currentCard.deArticle && (
                            <GenderBadge article={currentCard.deArticle} />
                          )}
                        </div>
                        <p className="text-[17px] font-bold text-[#1a1625]">
                          {currentCard.deArticle &&
                          currentCard.deArticle !== "plural"
                            ? `${currentCard.deArticle} `
                            : ""}
                          {currentCard.deWord}
                        </p>
                        {currentCard.deHint && (
                          <p className="text-[12px] font-medium text-[#4c1d95]">
                            {currentCard.deHint}
                          </p>
                        )}
                        <PronunciationChip
                          pronHi={currentCard.dePronHi}
                          language="de"
                          size="sm"
                        />
                        <div className="mt-2 rounded-lg bg-[#faf9fc] px-2.5 py-2 text-[12px]">
                          <p className="font-semibold text-[#1a1625]">
                            {currentCard.deExample}
                          </p>
                          {currentCard.deExamplePronHi && (
                            <p className="font-devanagari mt-0.5 text-[#6b647a]">
                              {currentCard.deExamplePronHi}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Intuitive Hindi Rating Buttons */}
              {isFlipped ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => handleRateCard("again")}
                    className="min-h-[46px] rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-center transition hover:bg-red-100"
                  >
                    <p className="font-devanagari text-[13px] font-bold text-red-800">
                      1. भूल गया
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard("hard")}
                    className="min-h-[46px] rounded-xl border border-[#e7dff2] bg-[#f6f2fb] px-3 py-2 text-center transition hover:bg-[#ede9fe]"
                  >
                    <p className="font-devanagari text-[13px] font-bold text-[#4c1d95]">
                      2. थोड़ा कठिन
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard("good")}
                    className="min-h-[46px] rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-center transition hover:bg-emerald-100"
                  >
                    <p className="font-devanagari text-[13px] font-bold text-emerald-800">
                      3. याद है
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard("easy")}
                    className="min-h-[46px] rounded-xl border border-emerald-600 bg-emerald-600 px-3 py-2 text-center text-white transition hover:bg-emerald-700"
                  >
                    <p className="font-devanagari text-[13px] font-bold">
                      4. बहुत आसान!
                    </p>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleFlip}
                  className="lux-btn min-h-[44px] w-full bg-[#6d28d9] py-2.5 text-[14px] text-white hover:bg-[#4c1d95]"
                >
                  उत्तर देखें
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: याददाश्त जाँच */}
      {activeTab === "recall" && (
        <div className="mx-auto max-w-xl">
          {recallDone ? (
            <div className="lux-panel p-6 text-center">
              <Sparkles className="mx-auto h-9 w-9 text-[#6d28d9]" />
              <h2 className="font-devanagari mt-2.5 text-[18px] font-bold text-[#1a1625]">
                याददाश्त जाँच पूरी हुई!
              </h2>
              <p
                className={`font-devanagari mt-1 text-[14px] font-semibold ${
                  recallScore.right >= recallScore.total / 2
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                परिणाम: {recallScore.right} / {recallScore.total} शब्द सही याद थे
              </p>
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  startRecallSprint();
                }}
                className="lux-btn mt-4 min-h-[40px] bg-[#6d28d9] px-4 py-2 text-[13px] text-white hover:bg-[#4c1d95]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>फिर से 12 शब्दों की जाँच शुरू करें</span>
              </button>
            </div>
          ) : activeRecallCard ? (
            <div className="lux-panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5 font-devanagari text-[12px] font-semibold">
                <span className="text-[#4c1d95]">
                  शब्द {recallIdx + 1} / {recallIds.length}
                </span>
                <span className="text-[#1a1625]">
                  सही:{" "}
                  <span className="text-emerald-700">{recallScore.right}</span>/
                  {recallScore.total}
                </span>
              </div>

              <div className="space-y-4 p-4">
                <div className="rounded-xl border border-[#e7dff2] bg-[#faf9fc] px-4 py-5 text-center">
                  <p className="font-devanagari text-[11px] font-bold text-[#6d28d9]">
                    बिना देखे याद करें
                  </p>
                  <h2 className="font-devanagari mt-1 text-[22px] font-bold text-[#1a1625]">
                    {activeRecallCard.hindi}
                  </h2>
                </div>

                {showDe && !recallRevealed && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-devanagari text-[11px] font-semibold text-[#6b647a]">
                      जर्मन अक्षर:
                    </span>
                    {GERMAN_KEYS.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setRecallGuess((prev) => prev + ch);
                        }}
                        className="min-h-[30px] min-w-[30px] rounded-md border border-[#e7dff2] bg-[#f6f2fb] px-2 text-xs font-bold text-[#4c1d95] hover:bg-[#ede9fe]"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={recallGuess}
                  onChange={(e) => setRecallGuess(e.target.value)}
                  placeholder="याद से अंग्रेज़ी या जर्मन शब्द लिखें (वैकल्पिक)..."
                  className="min-h-[42px] w-full rounded-lg border border-[#e7dff2] bg-white px-3 py-2 text-[14px] text-[#1a1625] outline-none focus:border-[#6d28d9] focus:ring-2 focus:ring-[#ede9fe]"
                />

                {!recallRevealed ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("flip", state.soundEnabled);
                      setRecallRevealed(true);
                    }}
                    className="lux-btn min-h-[44px] w-full bg-[#6d28d9] py-2 text-[14px] text-white hover:bg-[#4c1d95]"
                  >
                    उत्तर देखें
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div
                      className={`grid divide-y divide-[#e7dff2] overflow-hidden rounded-xl border border-[#e7dff2] ${
                        showEn && showDe
                          ? "sm:grid-cols-2 sm:divide-x sm:divide-y-0"
                          : "grid-cols-1"
                      }`}
                    >
                      {showEn && (
                        <div className="space-y-1 bg-white p-3">
                          <p className="text-[11px] font-bold uppercase text-[#6b647a]">
                            English (अंग्रेज़ी)
                          </p>
                          <p className="text-[15px] font-bold text-[#1a1625]">
                            {activeRecallCard.enWord}
                          </p>
                          <PronunciationChip
                            pronHi={activeRecallCard.enPronHi}
                            language="en"
                            size="sm"
                          />
                        </div>
                      )}
                      {showDe && (
                        <div className="space-y-1 bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-bold uppercase text-[#6b647a]">
                              Deutsch (जर्मन)
                            </p>
                            {activeRecallCard.deArticle && (
                              <GenderBadge article={activeRecallCard.deArticle} />
                            )}
                          </div>
                          <p className="text-[15px] font-bold text-[#1a1625]">
                            {activeRecallCard.deArticle &&
                            activeRecallCard.deArticle !== "plural"
                              ? `${activeRecallCard.deArticle} `
                              : ""}
                            {activeRecallCard.deWord}
                          </p>
                          <PronunciationChip
                            pronHi={activeRecallCard.dePronHi}
                            language="de"
                            size="sm"
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleGradeRecall(false)}
                        className="min-h-[44px] rounded-xl border border-red-300 bg-red-50 py-2 font-devanagari text-[13px] font-bold text-red-700 hover:bg-red-100"
                      >
                        भूल गया ✗
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGradeRecall(true)}
                        className="min-h-[44px] rounded-xl bg-emerald-700 py-2 font-devanagari text-[13px] font-bold text-white hover:bg-emerald-800"
                      >
                        याद था ✓
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 3: मेरी डायरी (3 Sub-Tabs: गलतियाँ, सेव किए गए, नोट्स) */}
      {activeTab === "diary" && (
        <div className="space-y-4">
          {/* 3 Sub-tabs inside मेरी डायरी */}
          <div className="lux-panel grid grid-cols-3 gap-1 p-1 sm:mx-auto sm:max-w-lg">
            <button
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setDiarySubTab("mistakes");
              }}
              className={`min-h-[38px] rounded-lg px-2 py-1 font-devanagari text-xs font-bold transition ${
                diarySubTab === "mistakes"
                  ? "bg-[#6d28d9] text-white"
                  : "text-[#6b647a] hover:bg-[#f6f2fb]"
              }`}
            >
              गलतियाँ ({activeMistakeCount})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setDiarySubTab("bookmarks");
              }}
              className={`min-h-[38px] rounded-lg px-2 py-1 font-devanagari text-xs font-bold transition ${
                diarySubTab === "bookmarks"
                  ? "bg-[#6d28d9] text-white"
                  : "text-[#6b647a] hover:bg-[#f6f2fb]"
              }`}
            >
              सेव किए गए ({state.bookmarks.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setDiarySubTab("notes");
              }}
              className={`min-h-[38px] rounded-lg px-2 py-1 font-devanagari text-xs font-bold transition ${
                diarySubTab === "notes"
                  ? "bg-[#6d28d9] text-white"
                  : "text-[#6b647a] hover:bg-[#f6f2fb]"
              }`}
            >
              नोट्स ({personalNoteEntries.length})
            </button>
          </div>

          {/* Sub-tab 1: गलतियाँ */}
          {diarySubTab === "mistakes" && (
            <section className="lux-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <h2 className="font-devanagari text-[15px] font-bold text-[#1a1625]">
                    गलतियों की डायरी
                  </h2>
                </div>

                <div className="flex gap-1 rounded-lg border border-[#e7dff2] bg-white p-0.5">
                  {(
                    [
                      { id: "active", label: "बाकी" },
                      { id: "resolved", label: "सुधारी गई" },
                      { id: "all", label: "सभी" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMistakeFilter(f.id)}
                      className={`min-h-[32px] rounded-md px-2.5 py-0.5 font-devanagari text-[12px] font-semibold transition ${
                        mistakeFilter === f.id
                          ? "bg-[#6d28d9] text-white"
                          : "text-[#6b647a] hover:bg-[#f6f2fb]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMistakes.length === 0 ? (
                <div className="p-8 text-center font-devanagari text-[13px] text-[#6b647a]">
                  यहाँ अभी कोई गलती नहीं है। अभ्यास खेल में गलत उत्तर अपने आप यहाँ सेव होते हैं।
                </div>
              ) : (
                <div className="divide-y divide-[#e7dff2]">
                  {filteredMistakes.map((m) => (
                    <div key={m.id} className="space-y-2 px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#ede9fe] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4c1d95]">
                            {m.language === "de" ? "जर्मन" : "अंग्रेज़ी"}
                          </span>
                          <span className="font-devanagari text-[12px] font-medium text-[#6b647a]">
                            {m.count} बार दोहराई गई
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            playSound("success", state.soundEnabled);
                            resolveMistake(m.id, !m.resolved);
                          }}
                          className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 font-devanagari text-[12px] font-semibold transition ${
                            m.resolved
                              ? "border-[#e7dff2] bg-white text-[#6b647a] hover:bg-[#f6f2fb]"
                              : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          {m.resolved ? (
                            <>
                              <RotateCcw className="h-3 w-3" /> फिर खोलें
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> सुधार लिया ✓
                            </>
                          )}
                        </button>
                      </div>

                      <p className="font-devanagari text-[14px] font-semibold text-[#1a1625]">
                        {m.hindi}
                      </p>

                      <div className="grid gap-1.5 text-[13px] sm:grid-cols-2">
                        <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-medium text-red-800 line-through">
                          ✗ {m.wrong}
                        </p>
                        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800">
                          ✓ {m.correct}
                        </p>
                      </div>

                      <p className="font-devanagari text-[12px] text-[#6b647a]">
                        {m.explanationHi}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Sub-tab 2: सेव किए गए */}
          {diarySubTab === "bookmarks" && (
            <section className="lux-panel overflow-hidden">
              <div className="flex items-center gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
                <Bookmark className="h-4 w-4 text-[#6d28d9]" />
                <h2 className="font-devanagari text-[15px] font-bold text-[#1a1625]">
                  सेव किए गए शब्द और वाक्य ({state.bookmarks.length})
                </h2>
              </div>

              {state.bookmarks.length === 0 ? (
                <p className="p-8 text-center font-devanagari text-[13px] text-[#6b647a]">
                  किसी भी शब्द, व्याकरण नियम या वाक्य पैटर्न पर बुकमार्क आइकन दबाकर उसे यहाँ सेव करें।
                </p>
              ) : (
                <div className="divide-y divide-[#e7dff2]">
                  {state.bookmarks.map((b) => (
                    <div
                      key={b.id}
                      className="lux-row flex items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <Link href={b.href} className="min-w-0 flex-1">
                        <span className="inline-block rounded bg-[#ede9fe] px-1.5 py-0.5 font-devanagari text-[10px] font-bold text-[#4c1d95]">
                          {b.type === "vocab"
                            ? "शब्द"
                            : b.type === "grammar"
                              ? "व्याकरण"
                              : b.type === "pattern"
                                ? "वाक्य पैटर्न"
                                : "बातचीत"}
                        </span>
                        <p className="mt-0.5 truncate text-[13px] font-semibold text-[#1a1625] hover:text-[#6d28d9]">
                          {b.title}
                        </p>
                        <p className="truncate text-[12px] text-[#6b647a]">
                          {b.subtitle}
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          toggleBookmark(b);
                        }}
                        aria-label="हटाएँ"
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6b647a] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Sub-tab 3: नोट्स */}
          {diarySubTab === "notes" && (
            <section className="lux-panel overflow-hidden">
              <div className="flex items-center gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
                <FileText className="h-4 w-4 text-[#6d28d9]" />
                <h2 className="font-devanagari text-[15px] font-bold text-[#1a1625]">
                  मेरे व्यक्तिगत नोट्स ({personalNoteEntries.length})
                </h2>
              </div>

              {personalNoteEntries.length === 0 ? (
                <p className="p-8 text-center font-devanagari text-[13px] text-[#6b647a]">
                  व्याकरण पाठों में लिखे गए आपके नोट्स यहाँ अपने आप दिखाई देंगे।
                </p>
              ) : (
                <div className="divide-y divide-[#e7dff2]">
                  {personalNoteEntries.map(([key, text]) => (
                    <div key={key} className="space-y-1 px-4 py-3 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-semibold text-[#4c1d95]">
                          {key}
                        </span>
                        <button
                          type="button"
                          onClick={() => savePersonalNote(key, "")}
                          className="min-h-[32px] px-2 font-devanagari text-[12px] font-semibold text-red-600 hover:underline"
                        >
                          हटाएँ
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap text-[#1a1625]">
                        {text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
