"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { EXERCISE_BANK, buildDynamicTest } from "@/data/exercises";
import { S2_CHAPTERS } from "@/data/s2-essentials";
import { VOCAB_ENTRIES } from "@/data/s4-vocabulary";
import type {
  ExerciseQuestion,
  QuestionType,
  SectionId,
  StudyMode,
} from "@/types/academy";
import {
  CefrPill,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

type SectionFilter = "all" | SectionId;
type GameMode = "quick5" | "match" | "challenge10" | "mega20";

interface AnsweredRecord {
  question: ExerciseQuestion;
  userAnswer: string;
  isCorrect: boolean;
}

interface MatchPairItem {
  id: string;
  hindi: string;
  target: string;
  pronHi: string;
  lang: "en" | "de";
}

interface MatchRoundData {
  roundNumber: number;
  langLabel: string;
  leftCards: MatchPairItem[];
  rightCards: MatchPairItem[];
}

const QUESTION_TYPE_LABELS_HI: Record<QuestionType, string> = {
  mcq: "सही विकल्प चुनें",
  fill_blank: "खाली स्थान भरें",
  translate_hi_target: "हिंदी → अनुवाद करें",
  translate_target_hi: "अर्थ पहचानें → हिंदी",
  arrange: "शब्द सही क्रम में लगाएँ",
  find_mistake: "गलती सुधारें",
  construct: "वाक्य बनाएँ",
};

const SECTION_FILTERS: Array<{ id: SectionFilter; label: string }> = [
  { id: "all", label: "सभी विषय" },
  { id: "s1", label: "S1 ध्वनि" },
  { id: "s2", label: "S2 बुनियाद" },
  { id: "s3", label: "S3 व्याकरण" },
  { id: "s4", label: "S4 शब्द" },
  { id: "s5", label: "S5 रूप" },
  { id: "s6", label: "S6 वाक्य" },
];

const GERMAN_KEYS = ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"] as const;

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:'"¿¡()–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function checkQuestionAnswer(
  question: ExerciseQuestion,
  userAnswer: string
): boolean {
  const normUser = normalizeText(userAnswer);
  if (!normUser) return false;
  if (normUser === normalizeText(question.correctAnswer)) return true;
  if (question.acceptableAnswers && question.acceptableAnswers.length > 0) {
    return question.acceptableAnswers.some(
      (alt) => normalizeText(alt) === normUser
    );
  }
  return false;
}

function createMatchRounds(studyMode: StudyMode): MatchRoundData[] {
  const pool: Array<{
    id: string;
    hindi: string;
    enTarget: string;
    enPron: string;
    deTarget: string;
    dePron: string;
  }> = [];

  for (const v of VOCAB_ENTRIES) {
    const dePrefix =
      v.de.article && v.de.article !== "plural" ? `${v.de.article} ` : "";
    pool.push({
      id: v.id,
      hindi: v.hindi,
      enTarget: v.en.word,
      enPron: v.en.pronHi,
      deTarget: `${dePrefix}${v.de.word}`,
      dePron: v.de.pronHi,
    });
  }

  for (const ch of S2_CHAPTERS) {
    for (const w of ch.words) {
      const dePrefix =
        w.de.gender && w.de.gender !== "plural" ? `${w.de.gender} ` : "";
      pool.push({
        id: w.id,
        hindi: w.hindi,
        enTarget: w.en.word,
        enPron: w.en.pronHi,
        deTarget: `${dePrefix}${w.de.word}`,
        dePron: w.de.pronHi,
      });
    }
  }

  const picked = shuffleArray(pool).slice(0, 12);
  const rounds: MatchRoundData[] = [];

  for (let r = 0; r < 3; r += 1) {
    const slice = picked.slice(r * 4, r * 4 + 4);
    if (slice.length < 4) break;
    const roundLang: "en" | "de" =
      studyMode === "en"
        ? "en"
        : studyMode === "de"
          ? "de"
          : r % 2 === 0
            ? "en"
            : "de";

    const items: MatchPairItem[] = slice.map((item) => ({
      id: item.id,
      hindi: item.hindi,
      target: roundLang === "de" ? item.deTarget : item.enTarget,
      pronHi: roundLang === "de" ? item.dePron : item.enPron,
      lang: roundLang,
    }));

    rounds.push({
      roundNumber: r + 1,
      langLabel: roundLang === "de" ? "जर्मन (Deutsch)" : "अंग्रेज़ी (English)",
      leftCards: shuffleArray(items),
      rightCards: shuffleArray(items),
    });
  }

  return rounds;
}

export default function PracticeClient() {
  const searchParams = useSearchParams();
  const initialSectionParam = searchParams.get("section");
  const initialChapterParam = searchParams.get("chapter") ?? "";

  const parsedInitialSection: SectionFilter =
    initialSectionParam === "s1" ||
    initialSectionParam === "s2" ||
    initialSectionParam === "s3" ||
    initialSectionParam === "s4" ||
    initialSectionParam === "s5" ||
    initialSectionParam === "s6"
      ? initialSectionParam
      : "all";

  return (
    <PracticeSession
      key={`${parsedInitialSection}:${initialChapterParam}`}
      parsedInitialSection={parsedInitialSection}
      initialChapterParam={initialChapterParam}
    />
  );
}

function PracticeSession({
  parsedInitialSection,
  initialChapterParam,
}: {
  parsedInitialSection: SectionFilter;
  initialChapterParam: string;
}) {
  const { state, addMistake, recordChapterResult, recordStudyMinutes } =
    useAcademy();

  const [gameMode, setGameMode] = useState<GameMode>("quick5");
  const [sectionFilter, setSectionFilter] =
    useState<SectionFilter>(parsedInitialSection);
  const [chapterFilter, setChapterFilter] =
    useState<string>(initialChapterParam);
  const [testSeed, setTestSeed] = useState<number>(0);

  // Gamified Score & Combo state
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  // Quiz state (5 / 10 / 20 questions)
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [textInput, setTextInput] = useState<string>("");
  const [arrangedIndices, setArrangedIndices] = useState<number[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState<string[]>([]);
  const [submittedResult, setSubmittedResult] = useState<{
    isCorrect: boolean;
    userAnswer: string;
  } | null>(null);
  const [history, setHistory] = useState<AnsweredRecord[]>([]);
  const [finished, setFinished] = useState(false);
  const [showMistakesDrawer, setShowMistakesDrawer] = useState(false);

  // Match Pairs game state
  const [matchRounds, setMatchRounds] = useState<MatchRoundData[]>(() =>
    createMatchRounds(state.studyMode)
  );
  const [matchRoundIdx, setMatchRoundIdx] = useState(0);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPairKey, setWrongPairKey] = useState<string | null>(null);
  const [matchTotalAttempts, setMatchTotalAttempts] = useState(0);
  const [matchCorrectPairs, setMatchCorrectPairs] = useState(0);

  const targetCount =
    gameMode === "quick5" ? 5 : gameMode === "challenge10" ? 10 : 20;

  const questions: ExerciseQuestion[] = useMemo(() => {
    void testSeed;
    const generated = buildDynamicTest({
      section: sectionFilter === "all" ? undefined : sectionFilter,
      chapterId: chapterFilter || undefined,
      studyMode: state.studyMode,
      count: targetCount,
    });
    if (generated.length > 0) return generated.slice(0, targetCount);
    return EXERCISE_BANK.slice(0, targetCount);
  }, [sectionFilter, chapterFilter, state.studyMode, testSeed, targetCount]);

  const currentQuestion: ExerciseQuestion | undefined = questions[currentIdx];

  const arrangedSentence = useMemo(() => {
    if (!currentQuestion?.scrambledTokens) return "";
    return arrangedIndices
      .map((idx) => currentQuestion.scrambledTokens?.[idx] ?? "")
      .filter(Boolean)
      .join(" ");
  }, [currentQuestion, arrangedIndices]);

  const resetInputs = useCallback(() => {
    setSelectedOption("");
    setTextInput("");
    setArrangedIndices([]);
    setHintUsed(false);
    setEliminatedOptions([]);
    setSubmittedResult(null);
  }, []);

  const handleStartNewGame = useCallback(
    (
      nextMode?: GameMode,
      nextSection?: SectionFilter,
      clearChapter = false
    ) => {
      playSound("tap", state.soundEnabled);
      const effectiveMode = nextMode ?? gameMode;
      if (nextMode !== undefined) setGameMode(nextMode);
      if (nextSection !== undefined) setSectionFilter(nextSection);
      if (clearChapter) setChapterFilter("");

      setTestSeed((s) => s + 1);
      setXp(0);
      setStreak(0);
      setBestStreak(0);
      setCurrentIdx(0);
      setHistory([]);
      setFinished(false);
      setShowMistakesDrawer(false);
      resetInputs();

      if (effectiveMode === "match") {
        setMatchRounds(createMatchRounds(state.studyMode));
        setMatchRoundIdx(0);
        setSelectedLeftId(null);
        setMatchedIds([]);
        setWrongPairKey(null);
        setMatchTotalAttempts(0);
        setMatchCorrectPairs(0);
      }
    },
    [gameMode, state.soundEnabled, state.studyMode, resetInputs]
  );

  const evaluateAnswer = useCallback(
    (answerToCheck: string) => {
      if (!currentQuestion || submittedResult) return;
      const clean = answerToCheck.trim();
      if (!clean) return;

      const isCorrect = checkQuestionAnswer(currentQuestion, clean);
      setSubmittedResult({ isCorrect, userAnswer: clean });
      setHistory((prev) => [
        ...prev,
        { question: currentQuestion, userAnswer: clean, isCorrect },
      ]);

      if (isCorrect) {
        playSound("success", state.soundEnabled);
        const nextStreak = streak + 1;
        const comboBonus = nextStreak >= 2 ? 5 : 0;
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));
        setXp((prev) => prev + 10 + comboBonus);
      } else {
        playSound("error", state.soundEnabled);
        setStreak(0);
        addMistake({
          language: currentQuestion.language,
          wrong: clean,
          correct: currentQuestion.correctAnswer,
          hindi: currentQuestion.promptHi,
          explanationHi: currentQuestion.explanationHi,
          source:
            chapterFilter ||
            currentQuestion.chapterId ||
            currentQuestion.section,
        });
      }
    },
    [
      currentQuestion,
      submittedResult,
      state.soundEnabled,
      streak,
      addMistake,
      chapterFilter,
    ]
  );

  const handleNextQuestion = useCallback(() => {
    if (!submittedResult) return;
    if (currentIdx + 1 >= questions.length) {
      const correctCount = history.filter((h) => h.isCorrect).length;
      const recordId = chapterFilter || `practice-${sectionFilter}`;
      recordChapterResult(recordId, correctCount, questions.length);
      recordStudyMinutes(Math.max(2, Math.round(questions.length * 0.4)));
      setFinished(true);
      playSound("celebrate", state.soundEnabled);
      return;
    }
    playSound("tap", state.soundEnabled);
    setCurrentIdx((i) => i + 1);
    resetInputs();
  }, [
    submittedResult,
    currentIdx,
    questions.length,
    history,
    chapterFilter,
    sectionFilter,
    recordChapterResult,
    recordStudyMinutes,
    state.soundEnabled,
    resetInputs,
  ]);

  const handleUseHint = () => {
    if (!currentQuestion || hintUsed || submittedResult) return;
    playSound("flip", state.soundEnabled);
    setHintUsed(true);

    if (currentQuestion.options && currentQuestion.options.length > 2) {
      const wrongOpts = currentQuestion.options.filter(
        (opt) =>
          normalizeText(opt) !== normalizeText(currentQuestion.correctAnswer)
      );
      const toRemove = shuffleArray(wrongOpts).slice(0, 2);
      setEliminatedOptions(toRemove);
    }
  };

  // Keyboard shortcuts: 1-4 instant MCQ tap, Enter to submit/continue
  useEffect(() => {
    if (gameMode === "match" || finished || !currentQuestion) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT");

      if (
        !submittedResult &&
        !isTyping &&
        currentQuestion.options &&
        currentQuestion.options.length > 0 &&
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        const opt = currentQuestion.options[idx];
        if (opt && !eliminatedOptions.includes(opt)) {
          e.preventDefault();
          setSelectedOption(opt);
          evaluateAnswer(opt);
        }
        return;
      }

      if (e.key === "Enter") {
        if (submittedResult) {
          e.preventDefault();
          handleNextQuestion();
        } else if (currentQuestion.type === "arrange" && arrangedSentence) {
          e.preventDefault();
          evaluateAnswer(arrangedSentence);
        } else if (
          (!currentQuestion.options || currentQuestion.options.length === 0) &&
          textInput.trim()
        ) {
          e.preventDefault();
          evaluateAnswer(textInput);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    gameMode,
    finished,
    currentQuestion,
    submittedResult,
    eliminatedOptions,
    arrangedSentence,
    textInput,
    handleNextQuestion,
    evaluateAnswer,
  ]);

  // Match Pairs handlers
  const activeMatchRound = matchRounds[matchRoundIdx];

  const handleTapMatchRight = (rightItem: MatchPairItem) => {
    if (!selectedLeftId || matchedIds.includes(rightItem.id)) return;
    setMatchTotalAttempts((n) => n + 1);

    if (selectedLeftId === rightItem.id) {
      playSound("success", state.soundEnabled);
      const nextMatched = [...matchedIds, rightItem.id];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setWrongPairKey(null);
      setMatchCorrectPairs((c) => c + 1);

      const nextStreak = streak + 1;
      const bonus = nextStreak >= 2 ? 5 : 0;
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setXp((prev) => prev + 10 + bonus);

      if (activeMatchRound && nextMatched.length === activeMatchRound.leftCards.length) {
        if (matchRoundIdx + 1 >= matchRounds.length) {
          recordChapterResult("practice-match", 12, 12);
          recordStudyMinutes(3);
          setTimeout(() => {
            setFinished(true);
            playSound("celebrate", state.soundEnabled);
          }, 350);
        } else {
          setTimeout(() => {
            playSound("flip", state.soundEnabled);
            setMatchRoundIdx((idx) => idx + 1);
            setMatchedIds([]);
            setSelectedLeftId(null);
          }, 420);
        }
      }
    } else {
      playSound("error", state.soundEnabled);
      setStreak(0);
      setWrongPairKey(`${selectedLeftId}:${rightItem.id}`);
      setTimeout(() => {
        setWrongPairKey(null);
        setSelectedLeftId(null);
      }, 450);
    }
  };

  const correctTotal = useMemo(
    () => history.filter((h) => h.isCorrect).length,
    [history]
  );

  const wrongHistory = useMemo(
    () => history.filter((h) => !h.isCorrect),
    [history]
  );

  const accuracyPct =
    gameMode === "match"
      ? matchTotalAttempts > 0
        ? Math.min(100, Math.round((matchCorrectPairs / matchTotalAttempts) * 100))
        : 100
      : questions.length > 0
        ? Math.round((correctTotal / Math.max(1, history.length)) * 100)
        : 0;

  const starCount = accuracyPct >= 80 ? 3 : accuracyPct >= 50 ? 2 : 1;

  const hintFirstWord = currentQuestion
    ? currentQuestion.correctAnswer.split(" ").slice(0, 2).join(" ")
    : "";

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6">
      <SectionHeader
        badge="अभ्यास खेल मैदान"
        title="मज़ेदार भाषा खेल"
        titleHi="खेल-खेल में अंग्रेज़ी और जर्मन पक्की करें"
        subtitle="त्वरित 5 सवाल, जोड़ी मिलाओ खेल, या चैलेंज चुनें — हर सही जवाब पर XP और स्ट्रीक पाएँ!"
        rightSlot={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#e7dff2] bg-[#f6f2fb] px-2.5 py-1.5 text-xs font-bold text-[#4c1d95]">
              <Zap className="h-3.5 w-3.5 text-[#6d28d9]" />
              <span>{xp} XP</span>
            </span>
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700">
                <Flame className="h-3.5 w-3.5" />
                <span>{streak}x लगातार सही!</span>
              </span>
            )}
          </div>
        }
      />

      {/* Game Mode Selector */}
      <section className="lux-panel mb-3 grid grid-cols-2 gap-1.5 p-1.5 sm:grid-cols-4">
        {(
          [
            { id: "quick5", label: "⚡ त्वरित खेल (5 सवाल)" },
            { id: "match", label: "🃏 जोड़ी मिलाओ" },
            { id: "challenge10", label: "🎯 10-सवाल चैलेंज" },
            { id: "mega20", label: "🏆 20-सवाल मेगा राउंड" },
          ] as const
        ).map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => handleStartNewGame(mode.id)}
            className={`min-h-[40px] rounded-lg px-2.5 py-1.5 font-devanagari text-[12px] font-bold transition ${
              gameMode === mode.id
                ? "bg-[#6d28d9] text-white"
                : "text-[#4c1d95] hover:bg-[#f6f2fb]"
            }`}
          >
            {mode.label}
          </button>
        ))}
      </section>

      {/* Topic Filter Strip (for Question Modes) */}
      {gameMode !== "match" && (
        <section className="lux-panel mb-4 flex flex-wrap items-center justify-between gap-2 p-2">
          <div className="flex flex-1 items-center gap-1 overflow-x-auto pb-0.5 sm:flex-wrap">
            {SECTION_FILTERS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleStartNewGame(gameMode, sec.id, true)}
                className={`min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 font-devanagari text-[12px] font-semibold transition ${
                  sectionFilter === sec.id
                    ? "bg-[#6d28d9] text-white"
                    : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleStartNewGame(gameMode)}
            className="lux-btn min-h-[34px] border border-[#e7dff2] bg-[#f6f2fb] px-3 py-1 text-[12px] text-[#4c1d95] hover:bg-[#ede9fe]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>नया खेल</span>
          </button>
        </section>
      )}

      {/* CELEBRATION SUMMARY */}
      {finished ? (
        <section className="lux-panel overflow-hidden">
          <div className="p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ede9fe] text-[#6d28d9]">
              <Trophy className="h-7 w-7" />
            </div>

            <p className="mt-3 text-2xl tracking-widest">
              {"⭐".repeat(starCount)}
            </p>

            <h2 className="font-devanagari mt-2 text-xl font-bold text-[#1a1625]">
              {accuracyPct >= 80
                ? "शानदार प्रदर्शन! आपने कमाल कर दिया!"
                : accuracyPct >= 50
                  ? "बहुत बढ़िया! अच्छी कोशिश!"
                  : "बढ़िया शुरुआत! अभ्यास से आप और तेज़ होंगे!"}
            </h2>

            {/* Fun Game Stats */}
            <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#e7dff2] bg-[#FAF9FC] p-3">
                <p className="font-devanagari text-[11px] font-semibold text-[#6b647a]">
                  कुल XP
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#6d28d9]">
                  +{xp}
                </p>
              </div>
              <div className="rounded-xl border border-[#e7dff2] bg-[#FAF9FC] p-3">
                <p className="font-devanagari text-[11px] font-semibold text-[#6b647a]">
                  सर्वश्रेष्ठ स्ट्रीक
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#4c1d95]">
                  🔥 {bestStreak}x
                </p>
              </div>
              <div className="rounded-xl border border-[#e7dff2] bg-[#FAF9FC] p-3">
                <p className="font-devanagari text-[11px] font-semibold text-[#6b647a]">
                  सटीकता
                </p>
                <p className="mt-0.5 text-lg font-bold text-emerald-700">
                  {accuracyPct}%
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleStartNewGame(gameMode)}
                className="lux-btn min-h-[42px] bg-[#6d28d9] px-5 py-2 text-[13px] text-white hover:bg-[#4c1d95]"
              >
                <span>फिर से खेलें →</span>
              </button>
              <Link
                href="/flashcards"
                onClick={() => playSound("tap", state.soundEnabled)}
                className="lux-btn min-h-[42px] border border-[#e7dff2] bg-[#f6f2fb] px-4 py-2 text-[13px] text-[#4c1d95] hover:bg-[#ede9fe]"
              >
                <span>मेरी डायरी देखें</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Optional Collapsed Mistakes Drawer */}
          {wrongHistory.length > 0 && (
            <div className="border-t border-[#e7dff2]">
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setShowMistakesDrawer((p) => !p);
                }}
                className="flex w-full items-center justify-between bg-[#FAF9FC] px-4 py-3 font-devanagari text-[13px] font-bold text-[#4c1d95] hover:bg-[#f6f2fb]"
              >
                <span>गलतियाँ देखें ({wrongHistory.length})</span>
                {showMistakesDrawer ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showMistakesDrawer && (
                <div className="divide-y divide-[#e7dff2]">
                  {wrongHistory.map((rec, i) => (
                    <div
                      key={`${rec.question.id}-${i}`}
                      className="space-y-1 px-4 py-3 text-[13px]"
                    >
                      <p className="font-devanagari font-semibold text-[#1a1625]">
                        {rec.question.promptHi}
                      </p>
                      <div className="flex flex-wrap gap-3 text-[12px]">
                        <span className="font-semibold text-red-600">
                          आपका उत्तर: {rec.userAnswer}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          सही उत्तर: {rec.question.correctAnswer}
                        </span>
                      </div>
                      <p className="font-devanagari text-[12px] text-[#6b647a]">
                        {rec.question.explanationHi}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ) : gameMode === "match" && activeMatchRound ? (
        /* INTERACTIVE MATCH PAIRS GAME */
        <section className="lux-panel overflow-hidden">
          <div className="border-b border-[#e7dff2] bg-[#faf9fc] px-4 py-3">
            <div className="mb-2 flex items-center justify-between text-[12px] font-semibold">
              <span className="font-devanagari text-[#4c1d95]">
                राउंड {activeMatchRound.roundNumber} / {matchRounds.length} ·{" "}
                {activeMatchRound.langLabel}
              </span>
              <span className="font-devanagari text-emerald-700">
                मिली जोड़ियाँ: {matchedIds.length} /{" "}
                {activeMatchRound.leftCards.length}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ede9fe]">
              <div
                className="h-full rounded-full bg-[#6d28d9] transition-all duration-300"
                style={{
                  width: `${Math.round(((matchRoundIdx * 4 + matchedIds.length) / (matchRounds.length * 4)) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-3 p-4">
            <p className="font-devanagari text-center text-[13px] font-semibold text-[#4c1d95]">
              बाएँ तरफ़ हिंदी शब्द पर टैप करें, फिर दाएँ तरफ़ उसकी सही जोड़ी चुनें!
            </p>

            <div className="grid grid-cols-2 gap-3">
              {/* Left Column: Hindi Cards */}
              <div className="space-y-2">
                {activeMatchRound.leftCards.map((item) => {
                  const isMatched = matchedIds.includes(item.id);
                  const isSelected = selectedLeftId === item.id;
                  const isWrong = wrongPairKey?.startsWith(`${item.id}:`);

                  return (
                    <button
                      key={`left-${item.id}`}
                      type="button"
                      disabled={isMatched}
                      onClick={() => {
                        playSound("tap", state.soundEnabled);
                        setSelectedLeftId(isSelected ? null : item.id);
                      }}
                      className={`min-h-[64px] w-full rounded-xl border p-3 text-left transition ${
                        isMatched
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 opacity-60"
                          : isWrong
                            ? "border-red-400 bg-red-50 text-red-800"
                            : isSelected
                              ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                              : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
                      }`}
                    >
                      <p className="font-devanagari text-[14px] font-bold">
                        {isMatched ? `✓ ${item.hindi}` : item.hindi}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Target EN/DE Cards */}
              <div className="space-y-2">
                {activeMatchRound.rightCards.map((item) => {
                  const isMatched = matchedIds.includes(item.id);
                  const isWrong = wrongPairKey?.endsWith(`:${item.id}`);

                  return (
                    <button
                      key={`right-${item.id}`}
                      type="button"
                      disabled={isMatched || !selectedLeftId}
                      onClick={() => handleTapMatchRight(item)}
                      className={`min-h-[64px] w-full rounded-xl border p-3 text-left transition ${
                        isMatched
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 opacity-60"
                          : isWrong
                            ? "border-red-400 bg-red-50 text-red-800"
                            : selectedLeftId
                              ? "border-[#6d28d9]/40 bg-[#faf9fc] text-[#1a1625] hover:border-[#6d28d9] hover:bg-[#f6f2fb]"
                              : "border-[#e7dff2] bg-white text-[#6b647a]"
                      }`}
                    >
                      <p className="text-[14px] font-bold">
                        {isMatched ? `✓ ${item.target}` : item.target}
                      </p>
                      <p className="font-devanagari text-[11px] opacity-80">
                        {item.pronHi}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      ) : currentQuestion ? (
        /* QUESTION GAME STAGE (5 / 10 / 20) */
        <section className="lux-panel overflow-hidden">
          {/* Progress & Live XP/Streak Bar */}
          <div className="border-b border-[#e7dff2] bg-[#faf9fc] px-4 py-3">
            <div className="mb-2 flex items-center justify-between text-[12px] font-semibold">
              <span className="font-devanagari text-[#1a1625]">
                सवाल {currentIdx + 1} / {questions.length}
              </span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-[#6d28d9]">
                  <Zap className="h-3.5 w-3.5" />
                  {xp} XP
                </span>
                {streak > 0 && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Flame className="h-3.5 w-3.5" />
                    {streak}x कॉम्बो
                  </span>
                )}
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ede9fe]">
              <div
                className="h-full rounded-full bg-[#6d28d9] transition-all duration-300"
                style={{
                  width: `${Math.round(((currentIdx + 1) / questions.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-4 p-4">
            {/* Meta Badges + Hint Button */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-[#6d28d9] px-2 py-0.5 text-[11px] font-semibold text-white">
                  {currentQuestion.language === "de"
                    ? "जर्मन (Deutsch)"
                    : "अंग्रेज़ी (English)"}
                </span>
                <span className="rounded-md bg-[#f6f2fb] px-2 py-0.5 font-devanagari text-[11px] font-semibold text-[#4c1d95]">
                  {QUESTION_TYPE_LABELS_HI[currentQuestion.type]}
                </span>
                <CefrPill level={currentQuestion.cefr} />
              </div>

              {!submittedResult && (
                <button
                  type="button"
                  disabled={hintUsed}
                  onClick={handleUseHint}
                  className="lux-btn border border-[#e7dff2] bg-[#f6f2fb] px-3 py-1 text-xs text-[#4c1d95] hover:bg-[#ede9fe]"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-[#6d28d9]" />
                  <span>{hintUsed ? "मदद सक्रिय" : "💡 मदद लें"}</span>
                </button>
              )}
            </div>

            {/* Clean Hindi Prompt Box */}
            <div className="rounded-xl border border-[#e7dff2] bg-[#f6f2fb] p-3.5">
              <p className="font-devanagari text-[16px] font-bold text-[#1a1625] sm:text-[18px]">
                {currentQuestion.promptHi}
              </p>
              {currentQuestion.targetSentence && (
                <p className="mt-2.5 rounded-lg border border-[#e7dff2] bg-white px-3 py-2 text-[15px] font-bold text-[#4c1d95]">
                  {currentQuestion.targetSentence}
                </p>
              )}
              {currentQuestion.type === "translate_target_hi" &&
                currentQuestion.pronHi && (
                  <div className="mt-2.5">
                    <PronunciationChip
                      pronHi={currentQuestion.pronHi}
                      language={currentQuestion.language}
                      size="sm"
                    />
                  </div>
                )}

              {/* Hint Box for Non-MCQ or Text/Arrange Questions */}
              {hintUsed &&
                (!currentQuestion.options ||
                  currentQuestion.options.length <= 2) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#6d28d9]/30 bg-white px-3 py-2 text-xs">
                    <span className="font-devanagari font-bold text-[#4c1d95]">
                      💡 संकेत: &ldquo;{hintFirstWord}...&rdquo;
                    </span>
                    {currentQuestion.pronHi && (
                      <PronunciationChip
                        pronHi={currentQuestion.pronHi}
                        language={currentQuestion.language}
                        size="sm"
                      />
                    )}
                  </div>
                )}
            </div>

            {/* Interactive Answer Zone */}
            <div>
              {currentQuestion.type === "arrange" &&
              currentQuestion.scrambledTokens ? (
                <div className="space-y-3">
                  <div className="min-h-[54px] rounded-xl border border-dashed border-[#6d28d9]/40 bg-[#faf9fc] p-2.5">
                    {arrangedIndices.length === 0 ? (
                      <p className="py-1.5 text-center font-devanagari text-[12px] font-medium text-[#6b647a]">
                        नीचे दिए गए शब्दों को सही क्रम में टैप करें...
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {arrangedIndices.map((tokenIdx, pos) => (
                          <button
                            key={`${tokenIdx}-${pos}`}
                            type="button"
                            disabled={Boolean(submittedResult)}
                            onClick={() => {
                              playSound("tap", state.soundEnabled);
                              setArrangedIndices((prev) =>
                                prev.filter((_, i) => i !== pos)
                              );
                            }}
                            className="min-h-[40px] rounded-lg bg-[#6d28d9] px-3 py-1.5 text-[14px] font-semibold text-white hover:bg-[#4c1d95]"
                          >
                            {currentQuestion.scrambledTokens?.[tokenIdx]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {currentQuestion.scrambledTokens.map((token, idx) => {
                      const used = arrangedIndices.includes(idx);
                      return (
                        <button
                          key={`${token}-${idx}`}
                          type="button"
                          disabled={used || Boolean(submittedResult)}
                          onClick={() => {
                            playSound("tap", state.soundEnabled);
                            setArrangedIndices((prev) => [...prev, idx]);
                          }}
                          className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-[14px] font-semibold transition ${
                            used
                              ? "border-[#e7dff2] bg-[#faf9fc] text-[#6b647a]/40"
                              : "border-[#e7dff2] bg-white text-[#1a1625] hover:border-[#6d28d9] hover:bg-[#f6f2fb]"
                          }`}
                        >
                          {token}
                        </button>
                      );
                    })}

                    {!submittedResult && arrangedIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setArrangedIndices([]);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#e7dff2] px-3 py-1.5 text-[12px] font-semibold text-[#6b647a] hover:bg-[#f6f2fb]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        साफ़ करें
                      </button>
                    )}
                  </div>
                </div>
              ) : currentQuestion.options &&
                currentQuestion.options.length > 0 ? (
                /* 1-TAP MCQ OPTIONS */
                <div className="divide-y divide-[#e7dff2] overflow-hidden rounded-xl border border-[#e7dff2]">
                  {currentQuestion.options.map((opt, idx) => {
                    const isEliminated = eliminatedOptions.includes(opt);
                    const isSelected = selectedOption === opt;
                    const isCorrectOpt =
                      normalizeText(opt) ===
                      normalizeText(currentQuestion.correctAnswer);

                    let rowClass =
                      "bg-white text-[#1a1625] hover:bg-[#faf7fd]";
                    let keyBadgeClass = "bg-[#f6f2fb] text-[#4c1d95]";

                    if (isEliminated && !submittedResult) {
                      rowClass =
                        "bg-[#FAF9FC] text-[#6b647a]/40 line-through cursor-not-allowed";
                      keyBadgeClass = "bg-[#ede9fe]/40 text-[#6b647a]/40";
                    } else if (submittedResult) {
                      if (isCorrectOpt) {
                        rowClass = "bg-emerald-50 text-emerald-900";
                        keyBadgeClass = "bg-emerald-600 text-white";
                      } else if (isSelected && !isCorrectOpt) {
                        rowClass = "bg-red-50 text-red-900";
                        keyBadgeClass = "bg-red-600 text-white";
                      } else {
                        rowClass = "bg-[#faf9fc] text-[#6b647a]";
                        keyBadgeClass = "bg-[#ede9fe]/50 text-[#6b647a]";
                      }
                    }

                    return (
                      <button
                        key={`${opt}-${idx}`}
                        type="button"
                        disabled={Boolean(submittedResult) || isEliminated}
                        onClick={() => {
                          setSelectedOption(opt);
                          evaluateAnswer(opt);
                        }}
                        className={`flex min-h-[46px] w-full items-center gap-3 px-3.5 py-2.5 text-left text-[14px] font-semibold transition ${rowClass}`}
                      >
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[12px] font-bold ${keyBadgeClass}`}
                        >
                          {idx + 1}
                        </span>
                        <span className="flex-1">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* TEXT INPUT WITH GERMAN QUICK-TAP KEYS */
                <div className="space-y-2">
                  {currentQuestion.language === "de" && !submittedResult && (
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
                            setTextInput((prev) => prev + ch);
                          }}
                          className="min-h-[32px] min-w-[32px] rounded-md border border-[#e7dff2] bg-[#f6f2fb] px-2 text-sm font-bold text-[#4c1d95] hover:bg-[#ede9fe]"
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    disabled={Boolean(submittedResult)}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="यहाँ अपना उत्तर लिखें..."
                    className="min-h-[44px] w-full rounded-xl border border-[#e7dff2] bg-white px-3.5 py-2.5 text-[15px] font-medium text-[#1a1625] outline-none focus:border-[#6d28d9] focus:ring-2 focus:ring-[#ede9fe]"
                  />
                </div>
              )}
            </div>

            {/* Instant Green / Red Feedback Banner */}
            {submittedResult && (
              <div
                className={`rounded-xl border p-3.5 ${
                  submittedResult.isCorrect
                    ? "border-emerald-300 bg-emerald-50"
                    : "border-red-300 bg-red-50"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {submittedResult.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  )}
                  <div className="min-w-0 space-y-1.5">
                    <p
                      className={`font-devanagari text-[14px] font-bold ${
                        submittedResult.isCorrect
                          ? "text-emerald-900"
                          : "text-red-900"
                      }`}
                    >
                      {submittedResult.isCorrect
                        ? "शाबाश! बिल्कुल सही जवाब (+10 XP)!"
                        : `कोई बात नहीं! सही उत्तर: ${currentQuestion.correctAnswer}`}
                    </p>
                    {currentQuestion.pronHi && (
                      <div>
                        <PronunciationChip
                          pronHi={currentQuestion.pronHi}
                          language={currentQuestion.language}
                          size="sm"
                        />
                      </div>
                    )}
                    <p className="font-devanagari text-[13px] leading-snug text-[#1a1625]">
                      {currentQuestion.explanationHi}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="flex justify-end border-t border-[#e7dff2] bg-[#faf9fc] px-4 py-3">
            {!submittedResult ? (
              currentQuestion.type === "arrange" ||
              !currentQuestion.options ||
              currentQuestion.options.length === 0 ? (
                <button
                  type="button"
                  disabled={
                    currentQuestion.type === "arrange"
                      ? !arrangedSentence.trim()
                      : !textInput.trim()
                  }
                  onClick={() =>
                    evaluateAnswer(
                      currentQuestion.type === "arrange"
                        ? arrangedSentence
                        : textInput
                    )
                  }
                  className="lux-btn min-h-[40px] bg-[#6d28d9] px-5 py-2 text-[14px] text-white hover:bg-[#4c1d95]"
                >
                  <span>उत्तर जाँचें</span>
                  <Sparkles className="h-4 w-4" />
                </button>
              ) : (
                <span className="font-devanagari text-xs font-medium text-[#6b647a]">
                  सही विकल्प पर टैप करें — तुरंत जाँच होगी!
                </span>
              )
            ) : (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="lux-btn min-h-[40px] bg-emerald-700 px-5 py-2 text-[14px] text-white hover:bg-emerald-800"
              >
                <span>
                  {currentIdx + 1 >= questions.length
                    ? "परिणाम देखें"
                    : "अगला सवाल →"}
                </span>
              </button>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
