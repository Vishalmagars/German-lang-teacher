"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Upload,
} from "lucide-react";
import { CefrPill } from "@/components/StudyHelpers";
import { useAcademy } from "@/context/AcademyContext";
import { S1_CHAPTERS } from "@/data/s1-foundation";
import { S2_CHAPTERS } from "@/data/s2-essentials";
import { S3_CHAPTERS } from "@/data/s3-grammar";
import { VOCAB_ENTRIES } from "@/data/s4-vocabulary";
import { S5_MODULES } from "@/data/s5-wordforms";
import { DIALOGUE_SCENARIOS } from "@/data/s6-sentences";
import { isDueForReview } from "@/lib/fsrs";
import { playSound } from "@/lib/sounds";
import { getTodayKey } from "@/lib/storage";
import type { CEFRLevel, DailyTarget } from "@/types/academy";

const CEFR_ORDER: CEFRLevel[] = ["A1", "A2", "B1", "B2"];
const DAILY_TARGET_OPTIONS: DailyTarget[] = [10, 20, 40, 50];

function getLast14Days(): { key: string; label: string }[] {
  const days: { key: string; label: string }[] = [];
  const base = new Date();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    days.push({
      key: getTodayKey(d),
      label: d.toLocaleDateString("hi-IN", {
        day: "numeric",
        month: "short",
      }),
    });
  }
  return days;
}

interface PathStep {
  stepNumber: number;
  titleHi: string;
  subtitleHi: string;
  done: number;
  total: number;
  completed: boolean;
  href: string;
}

export function DashboardClient() {
  const {
    state,
    hydrated,
    setDailyTarget,
    setLearnerName,
    setFadeHindiByLevel,
    exportBackupJson,
    importBackupJson,
    resetAllProgress,
  } = useAcademy();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(state.learnerName);
  const [nameSavedNotice, setNameSavedNotice] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const todayKey = getTodayKey();
  const todayActivity = state.activityByDate[todayKey];
  const todayProgressCount =
    (todayActivity?.wordsLearned ?? 0) + (todayActivity?.exercisesDone ?? 0);

  const allVocab = useMemo(
    () => [...VOCAB_ENTRIES, ...state.customVocab],
    [state.customVocab]
  );

  const stats = useMemo(() => {
    const vocabValues = Object.values(state.vocabProgress);
    const wordsLearned = vocabValues.filter(
      (v) => v.status !== "new"
    ).length;
    const wordsMastered = vocabValues.filter(
      (v) => v.status === "mastered"
    ).length;
    const dueCardsCount = vocabValues.filter((v) =>
      isDueForReview(v)
    ).length;
    return {
      wordsLearned,
      wordsMastered,
      dueCardsCount,
    };
  }, [state.vocabProgress]);

  const countCompletedIn = (ids: string[]) =>
    ids.filter((id) => state.chapterProgress[id]?.completed).length;

  const s1Done = countCompletedIn(S1_CHAPTERS.map((c) => c.id));
  const s2Done = countCompletedIn(S2_CHAPTERS.map((c) => c.id));
  const s3Done = countCompletedIn(S3_CHAPTERS.map((c) => c.id));
  const s4Done = stats.wordsLearned;
  const s5Done = countCompletedIn(S5_MODULES.map((m) => m.id));
  const s6Done = countCompletedIn(DIALOGUE_SCENARIOS.map((d) => d.id));

  const nextRecommendation = useMemo(() => {
    const nextS1 = S1_CHAPTERS.find(
      (ch) => !state.chapterProgress[ch.id]?.completed
    );
    if (nextS1) {
      return {
        stepTag: `कदम 1 · पाठ ${nextS1.number}`,
        titleHi: nextS1.titleHi,
        href: "/foundation",
      };
    }

    const nextS2 = S2_CHAPTERS.find(
      (ch) => !state.chapterProgress[ch.id]?.completed
    );
    if (nextS2) {
      return {
        stepTag: `कदम 2 · पाठ ${nextS2.number}`,
        titleHi: nextS2.titleHi,
        href: "/essentials",
      };
    }

    const nextS3 = S3_CHAPTERS.find(
      (ch) => !state.chapterProgress[ch.id]?.completed
    );
    if (nextS3) {
      return {
        stepTag: `कदम 3 · अध्याय ${nextS3.number}`,
        titleHi: nextS3.titleHi,
        href: `/grammar/${nextS3.slug}`,
      };
    }

    const nextS5 = S5_MODULES.find(
      (mod) => !state.chapterProgress[mod.id]?.completed
    );
    if (nextS5) {
      return {
        stepTag: `कदम 5 · पाठ ${nextS5.number}`,
        titleHi: nextS5.titleHi,
        href: "/word-forms",
      };
    }

    const nextS6 = DIALOGUE_SCENARIOS.find(
      (sc) => !state.chapterProgress[sc.id]?.completed
    );
    if (nextS6) {
      return {
        stepTag: `कदम 6 · संवाद ${nextS6.number}`,
        titleHi: nextS6.titleHi,
        href: "/sentences",
      };
    }

    if (stats.dueCardsCount > 0) {
      return {
        stepTag: "स्मार्ट दोहराव",
        titleHi: `${stats.dueCardsCount} कार्ड दोहराव के लिए तैयार हैं`,
        href: "/flashcards",
      };
    }

    return {
      stepTag: "अभ्यास खेल",
      titleHi: "20 प्रश्नों का मिश्रित अभ्यास खेलें",
      href: "/practice",
    };
  }, [state.chapterProgress, stats.dueCardsCount]);

  const sixSteps: PathStep[] = [
    {
      stepNumber: 1,
      titleHi: "ध्वनि और आधार",
      subtitleHi: "अक्षर, मात्राएँ और बोलने के नियम",
      done: hydrated ? s1Done : 0,
      total: S1_CHAPTERS.length,
      completed: hydrated && s1Done >= S1_CHAPTERS.length,
      href: "/foundation",
    },
    {
      stepNumber: 2,
      titleHi: "ज़रूरी शब्द",
      subtitleHi: "रोज़मर्रा के बोलचाल के शब्द",
      done: hydrated ? s2Done : 0,
      total: S2_CHAPTERS.length,
      completed: hydrated && s2Done >= S2_CHAPTERS.length,
      href: "/essentials",
    },
    {
      stepNumber: 3,
      titleHi: "व्याकरण मार्ग",
      subtitleHi: "वाक्य बनाने के आसान नियम",
      done: hydrated ? s3Done : 0,
      total: S3_CHAPTERS.length,
      completed: hydrated && s3Done >= S3_CHAPTERS.length,
      href: "/grammar",
    },
    {
      stepNumber: 4,
      titleHi: "शब्दावली",
      subtitleHi: "विषय के अनुसार ज़रूरी शब्द-भंडार",
      done: hydrated ? s4Done : 0,
      total: allVocab.length,
      completed: hydrated && s4Done >= 50,
      href: "/vocabulary",
    },
    {
      stepNumber: 5,
      titleHi: "शब्द रूप",
      subtitleHi: "क्रिया, बहुवचन और विशेषण रूप",
      done: hydrated ? s5Done : 0,
      total: S5_MODULES.length,
      completed: hydrated && s5Done >= S5_MODULES.length,
      href: "/word-forms",
    },
    {
      stepNumber: 6,
      titleHi: "वाक्य और संवाद",
      subtitleHi: "लाइव वाक्य बनाना और असली बातचीत",
      done: hydrated ? s6Done : 0,
      total: DIALOGUE_SCENARIOS.length,
      completed: hydrated && s6Done >= DIALOGUE_SCENARIOS.length,
      href: "/sentences",
    },
  ];

  const last14Days = useMemo(() => getLast14Days(), []);
  const displayName = hydrated ? state.learnerName : "विशाल";
  const dailyGoalReached = hydrated && todayProgressCount >= state.dailyTarget;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    playSound("success", state.soundEnabled);
    setLearnerName(nameDraft);
    setNameSavedNotice(true);
    setTimeout(() => setNameSavedNotice(false), 2000);
  };

  const handleExportJson = () => {
    playSound("success", state.soundEnabled);
    const json = exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bhashabridge-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice({
      type: "ok",
      text: "बैकअप फ़ाइल डाउनलोड हो गई।",
    });
  };

  const handleImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importBackupJson(text);
      if (result.ok) {
        playSound("celebrate", state.soundEnabled);
        setBackupNotice({
          type: "ok",
          text: "बैकअप से प्रगति वापस आ गई।",
        });
      } else {
        playSound("error", state.soundEnabled);
        setBackupNotice({
          type: "err",
          text: "यह बैकअप फ़ाइल सही नहीं है।",
        });
      }
    } catch {
      playSound("error", state.soundEnabled);
      setBackupNotice({
        type: "err",
        text: "फ़ाइल पढ़ने में समस्या हुई।",
      });
    } finally {
      e.target.value = "";
    }
  };

  const renderCefrTrack = (labelHi: string, currentLevel: CEFRLevel) => {
    const currentIndex = CEFR_ORDER.indexOf(currentLevel);

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-devanagari text-[13px] font-semibold text-[#1a1625]">
            {labelHi}
          </span>
          <CefrPill level={currentLevel} />
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {CEFR_ORDER.map((lvl, idx) => {
            const reached = idx <= currentIndex;
            const isCurrent = idx === currentIndex;
            return (
              <div key={lvl} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    reached ? "bg-emerald-600" : "bg-[#EDE9FE]"
                  }`}
                />
                <div
                  className={`text-[11px] font-mono text-center ${
                    isCurrent
                      ? "font-bold text-emerald-700"
                      : reached
                        ? "font-semibold text-[#1a1625]"
                        : "text-[#6b647a]"
                  }`}
                >
                  {lvl}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* 1. शांत स्वागत और आज का मुख्य कदम */}
      <section className="lux-panel overflow-hidden">
        <div className="bg-gradient-to-br from-[#F6F2FB] via-white to-[#FAF9FC] p-5 sm:p-6">
          <span className="font-devanagari inline-flex items-center rounded-md bg-[#EDE9FE] px-2.5 py-0.5 text-xs font-bold text-[#4C1D95]">
            {nextRecommendation.stepTag}
          </span>

          <h1 className="font-devanagari mt-2.5 text-xl font-bold tracking-tight text-[#1a1625] sm:text-2xl">
            नमस्ते {displayName}! आज का कदम
          </h1>

          <p className="font-devanagari mt-1 text-sm text-[#6b647a] sm:text-base">
            अगला पाठ: <span className="font-semibold text-[#1a1625]">{nextRecommendation.titleHi}</span>
          </p>

          <div className="mt-4">
            <Link
              href={nextRecommendation.href}
              onClick={() => playSound("tap", state.soundEnabled)}
              className="lux-btn w-full sm:w-auto bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-5 py-3 text-sm sm:text-base rounded-xl shadow-sm"
            >
              <span className="font-devanagari">अभी सीखना शुरू करें →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. आज की स्थिति (2-आइटम पट्टी) + 6-कदम का रास्ता */}
      <section className="lux-panel grid grid-cols-2 divide-x divide-[#e7dff2]">
        <div className="p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#6b647a]">
            <span
              className={`h-2 w-2 rounded-full ${
                dailyGoalReached ? "bg-emerald-600" : "bg-emerald-500"
              }`}
            />
            <span className="font-devanagari">आज का लक्ष्य</span>
          </div>
          <p className="font-devanagari mt-1 text-lg font-bold text-[#1a1625] sm:text-xl">
            {hydrated ? todayProgressCount : 0} / {state.dailyTarget}
          </p>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#6b647a]">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span className="font-devanagari">लगातार दिन</span>
          </div>
          <p className="font-devanagari mt-1 text-lg font-bold text-[#1a1625] sm:text-xl">
            {hydrated ? state.streakDays : 1} दिन
          </p>
        </div>
      </section>

      <section className="lux-panel overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F6F2FB]/80 border-b border-[#e7dff2] flex items-center justify-between">
          <h2 className="font-devanagari text-xs font-bold text-[#4C1D95] sm:text-sm">
            सीखने का आसान रास्ता (कदम 1 से 6)
          </h2>
          <span className="font-devanagari text-xs text-[#6b647a]">
            एक कदम एक बार
          </span>
        </div>

        <div className="divide-y divide-[#e7dff2]">
          {sixSteps.map((step) => {
            const hasStarted = step.done > 0;
            return (
              <Link
                key={step.stepNumber}
                href={step.href}
                onClick={() => playSound("tap", state.soundEnabled)}
                className="lux-row px-4 py-3 flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-label={step.completed ? "पूरा हुआ" : "प्रगति"}
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                      step.completed
                        ? "bg-emerald-600"
                        : hasStarted
                          ? "bg-emerald-400"
                          : "bg-[#EDE9FE]"
                    }`}
                  />

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-devanagari text-xs font-bold text-[#6D28D9]">
                        कदम {step.stepNumber}
                      </span>
                      <span className="font-devanagari text-sm font-bold text-[#1a1625] group-hover:text-[#6D28D9] transition-colors sm:text-[15px]">
                        {step.titleHi}
                      </span>
                    </div>
                    <p className="font-devanagari text-xs text-[#6b647a] truncate">
                      {step.subtitleHi}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-mono font-semibold ${
                      step.completed
                        ? "bg-emerald-50 text-emerald-700"
                        : hasStarted
                          ? "bg-emerald-50/70 text-emerald-700"
                          : "bg-[#F6F2FB] text-[#6b647a]"
                    }`}
                  >
                    {step.done}/{step.total}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#6b647a] group-hover:text-[#6D28D9] group-hover:translate-x-0.5 transition-all" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. छुपा हुआ "⚙️ सेटिंग्स और पूरी प्रगति" पैनल */}
      <section className="lux-panel overflow-hidden">
        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            if (!settingsOpen) {
              setNameDraft(state.learnerName);
            }
            setSettingsOpen((prev) => !prev);
          }}
          aria-expanded={settingsOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F6F2FB]/70 transition-colors cursor-pointer"
        >
          <span className="font-devanagari text-sm font-semibold text-[#4C1D95]">
            ⚙️ सेटिंग्स और पूरी प्रगति
          </span>
          {settingsOpen ? (
            <ChevronUp className="h-4 w-4 text-[#6D28D9]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#6b647a]" />
          )}
        </button>

        {settingsOpen && (
          <div className="border-t border-[#e7dff2] p-4 space-y-5 bg-[#FAF9FC]/50">
            {/* नाम और रोज़ का लक्ष्य */}
            <div className="grid gap-4 sm:grid-cols-2">
              <form onSubmit={handleSaveName} className="space-y-1.5">
                <label
                  htmlFor="learner-name-input"
                  className="font-devanagari block text-xs font-bold text-[#4C1D95]"
                >
                  आपका नाम
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="learner-name-input"
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="अपना नाम लिखें"
                    maxLength={28}
                    className="w-full rounded-lg border border-[#e7dff2] bg-white px-3 py-1.5 text-sm font-semibold text-[#1a1625] focus:border-[#6D28D9] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="lux-btn bg-[#6D28D9] hover:bg-[#4C1D95] text-white px-3 py-1.5 text-xs shrink-0"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span className="font-devanagari">सेव करें</span>
                  </button>
                </div>
                {nameSavedNotice && (
                  <p className="font-devanagari text-xs font-semibold text-emerald-700">
                    ✓ नाम सेव हो गया
                  </p>
                )}
              </form>

              <div className="space-y-1.5">
                <span className="font-devanagari block text-xs font-bold text-[#4C1D95]">
                  रोज़ का अभ्यास लक्ष्य
                </span>
                <div
                  role="group"
                  aria-label="रोज़ का लक्ष्य"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F6F2FB] border border-[#e7dff2] p-1"
                >
                  {DAILY_TARGET_OPTIONS.map((opt) => {
                    const active = state.dailyTarget === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setDailyTarget(opt);
                        }}
                        className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "bg-[#6D28D9] text-white"
                            : "text-[#6b647a] hover:text-[#1a1625]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* B1/B2 हिंदी मदद विकल्प */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e7dff2] bg-white px-3 py-2.5">
              <div>
                <p className="font-devanagari text-xs font-bold text-[#1a1625]">
                  B1/B2 स्तर पर हिंदी मदद धीरे-धीरे छुपाएँ
                </p>
                <p className="font-devanagari text-[11px] text-[#6b647a]">
                  चालू होने पर उच्च स्तर के पाठ में हिंदी व्याख्या बटन से दिखेगी।
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setFadeHindiByLevel(!state.fadeHindiByLevel);
                }}
                aria-pressed={state.fadeHindiByLevel}
                className={`lux-btn border px-3 py-1 text-xs ${
                  state.fadeHindiByLevel
                    ? "border-[#6D28D9] bg-[#F6F2FB] text-[#4C1D95]"
                    : "border-[#e7dff2] bg-white text-[#6b647a]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    state.fadeHindiByLevel ? "bg-emerald-600" : "bg-[#d6c8eb]"
                  }`}
                />
                <span className="font-devanagari">
                  {state.fadeHindiByLevel ? "चालू" : "बंद"}
                </span>
              </button>
            </div>

            {/* CEFR A1–B2 स्तर */}
            <div className="rounded-lg border border-[#e7dff2] bg-white p-3.5 space-y-3">
              <h3 className="font-devanagari text-xs font-bold text-[#4C1D95]">
                अनुमानित भाषा स्तर (CEFR A1–B2)
              </h3>
              {state.studyMode === "both" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {renderCefrTrack("English स्तर", state.enCefrEstimate)}
                  {renderCefrTrack("Deutsch स्तर", state.deCefrEstimate)}
                </div>
              ) : state.studyMode === "en" ? (
                renderCefrTrack("English स्तर", state.enCefrEstimate)
              ) : (
                renderCefrTrack("Deutsch स्तर", state.deCefrEstimate)
              )}
            </div>

            {/* पिछले 14 दिन के बिंदु */}
            <div className="rounded-lg border border-[#e7dff2] bg-white p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-devanagari text-xs font-bold text-[#4C1D95]">
                  पिछले 14 दिनों का अभ्यास
                </p>
                <p className="font-devanagari text-[11px] text-[#6b647a]">
                  कुल सीखे गए शब्द: {hydrated ? stats.wordsLearned : 0} · पक्के शब्द:{" "}
                  {hydrated ? stats.wordsMastered : 0}
                </p>
              </div>
              <div className="flex items-center gap-1.5" title="पिछले 14 दिन">
                {last14Days.map((day) => {
                  const rec = hydrated
                    ? state.activityByDate[day.key]
                    : undefined;
                  const score =
                    (rec?.wordsLearned ?? 0) + (rec?.exercisesDone ?? 0);
                  const isToday = day.key === todayKey;

                  const dotColor =
                    score === 0
                      ? "bg-[#EDE9FE]"
                      : score < 10
                        ? "bg-emerald-300"
                        : "bg-emerald-600";

                  return (
                    <span
                      key={day.key}
                      title={`${day.label}: ${score} अभ्यास`}
                      className={`h-3 w-3 rounded-full ${dotColor} ${
                        isToday ? "ring-1 ring-[#6D28D9] ring-offset-1" : ""
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* बैकअप और रीसेट */}
            <div className="border-t border-[#e7dff2] pt-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#F6F2FB]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="font-devanagari">बैकअप डाउनलोड (JSON)</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      fileInputRef.current?.click();
                    }}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#F6F2FB]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span className="font-devanagari">बैकअप अपलोड (JSON)</span>
                  </button>
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setConfirmReset(true);
                    }}
                    className="lux-btn border border-red-200 bg-white px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="font-devanagari">प्रगति रीसेट करें</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-devanagari text-xs font-semibold text-red-600">
                      क्या सब कुछ मिटा दें?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playSound("error", state.soundEnabled);
                        resetAllProgress();
                        setConfirmReset(false);
                        setBackupNotice({
                          type: "ok",
                          text: "सारी प्रगति रीसेट हो गई।",
                        });
                      }}
                      className="lux-btn bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 text-xs"
                    >
                      हाँ, रीसेट करें
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="lux-btn border border-[#e7dff2] bg-white px-2.5 py-1 text-xs text-[#6b647a]"
                    >
                      रद्द करें
                    </button>
                  </div>
                )}
              </div>

              {backupNotice && (
                <p
                  className={`font-devanagari text-xs font-semibold ${
                    backupNotice.type === "ok"
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {backupNotice.text}
                </p>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
