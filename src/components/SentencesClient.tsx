"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Layers,
  MessageSquare,
  Search,
  Shuffle,
  Sparkles,
  Wand2,
  XCircle,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import {
  DIALOGUE_SCENARIOS,
  PATTERN_CATEGORIES,
  SENTENCE_PATTERNS,
} from "@/data/s6-sentences";
import type {
  CEFRLevel,
  DialogueScenario,
  SentencePattern,
} from "@/types/academy";
import {
  BookmarkToggleButton,
  CefrPill,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

interface PatternManifestCategory {
  id: string;
  nameHi: string;
  nameEn: string;
  count: number;
}

interface PatternManifest {
  totalPatterns: number;
  categories: PatternManifestCategory[];
}

interface JsonPatternItem {
  id: string;
  categoryId: string;
  cefr: CEFRLevel;
  formulaHi: string;
  hi: string;
  en: string;
  enP: string;
  de: string;
  deP: string;
  tipHi: string;
}

const PATTERNS_PAGE_SIZE = 15;
const GERMAN_KEYS = ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"] as const;

function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,!?;:'"¿¡()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function SentencesClient() {
  const {
    state,
    recordChapterResult,
    recordStudyMinutes,
    toggleBookmark,
    isBookmarked,
  } = useAcademy();

  const [activeTab, setActiveTab] = useState<"lab" | "library" | "scenarios">(
    "lab"
  );

  // Tab 1: Sentence Lab state
  const [selectedPatternId, setSelectedPatternId] = useState<string>(
    SENTENCE_PATTERNS[0]?.id ?? "pat-everyday-needs"
  );
  const [activeSlotStep, setActiveSlotStep] = useState<0 | 1 | 2 | 3>(0);
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [slotChoice, setSlotChoice] = useState<{
    subjectId?: string;
    actionId?: string;
    objectId?: string;
    timeId?: string;
  }>({});

  // Tab 2: 5,500+ Pattern Library state
  const [patternsManifest, setPatternsManifest] =
    useState<PatternManifest | null>(null);
  const [libraryCatId, setLibraryCatId] = useState<string | null>(null);
  const [patternsCache, setPatternsCache] = useState<
    Record<string, JsonPatternItem[]>
  >({});
  const [loadingPatternCatId, setLoadingPatternCatId] = useState<string | null>(
    null
  );
  const [patternSearch, setPatternSearch] = useState("");
  const [patternCefr, setPatternCefr] = useState<"ALL" | CEFRLevel>("ALL");
  const [patternPage, setPatternPage] = useState(1);

  // Tab 3: Conversation Scenarios (chat turn-by-turn) state
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    DIALOGUE_SCENARIOS[0]?.id ?? "scen-1"
  );
  const [visibleTurns, setVisibleTurns] = useState<number>(1);
  const [showVocabDrawer, setShowVocabDrawer] = useState<boolean>(false);
  const [blankAnswers, setBlankAnswers] = useState<Record<string, string>>({});
  const [roleplayInputEn, setRoleplayInputEn] = useState("");
  const [roleplayInputDe, setRoleplayInputDe] = useState("");
  const [roleplayChecked, setRoleplayChecked] = useState(false);

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  // Fetch 5,500-pattern manifest on mount
  useEffect(() => {
    let active = true;
    fetch("/data/patterns-manifest.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PatternManifest | null) => {
        if (active && data && Array.isArray(data.categories)) {
          setPatternsManifest(data);
        }
      })
      .catch(() => {
        // Fallback to PATTERN_CATEGORIES
      });
    return () => {
      active = false;
    };
  }, []);

  const manifestCategories = useMemo<PatternManifestCategory[]>(() => {
    if (
      patternsManifest?.categories &&
      patternsManifest.categories.length > 0
    ) {
      return patternsManifest.categories;
    }
    return PATTERN_CATEGORIES.map((c) => ({
      id: c.id,
      nameHi: c.nameHi,
      nameEn: c.name,
      count: c.targetPatterns,
    }));
  }, [patternsManifest]);

  const totalTargetPatterns = useMemo(() => {
    if (patternsManifest?.totalPatterns) return patternsManifest.totalPatterns;
    return manifestCategories.reduce((sum, cat) => sum + cat.count, 0);
  }, [patternsManifest, manifestCategories]);

  // Tab 1 helpers
  const activePattern: SentencePattern | undefined = useMemo(
    () =>
      SENTENCE_PATTERNS.find((p) => p.id === selectedPatternId) ??
      SENTENCE_PATTERNS[0],
    [selectedPatternId]
  );

  const chosenSubject =
    activePattern?.subjects.find((s) => s.id === slotChoice.subjectId) ??
    activePattern?.subjects[0];
  const chosenAction =
    activePattern?.actions.find((a) => a.id === slotChoice.actionId) ??
    activePattern?.actions[0];
  const chosenObject =
    activePattern?.objects.find((o) => o.id === slotChoice.objectId) ??
    activePattern?.objects[0];
  const chosenTime = activePattern?.times?.length
    ? activePattern.times.find((t) => t.id === slotChoice.timeId) ??
      activePattern.times[0]
    : undefined;

  const builtHindi = [
    chosenSubject?.hindi,
    chosenTime?.hindi,
    chosenObject?.hindi,
    chosenAction?.hindi,
  ]
    .filter(Boolean)
    .join(" ");

  const builtEn = [
    chosenSubject?.en,
    chosenAction?.en,
    chosenObject?.en,
    chosenTime?.en,
  ]
    .filter(Boolean)
    .join(" ");

  const builtEnPronHi = [
    chosenSubject?.enPronHi,
    chosenAction?.enPronHi,
    chosenObject?.enPronHi,
    chosenTime?.enPronHi,
  ]
    .filter(Boolean)
    .join(" ");

  const builtDe = [
    chosenSubject?.de,
    chosenAction?.de,
    chosenTime?.de,
    chosenObject?.de,
  ]
    .filter(Boolean)
    .join(" ");

  const builtDePronHi = [
    chosenSubject?.dePronHi,
    chosenAction?.dePronHi,
    chosenTime?.dePronHi,
    chosenObject?.dePronHi,
  ]
    .filter(Boolean)
    .join(" ");

  const handleRandomizeSlots = () => {
    if (!activePattern) return;
    playSound("flip", state.soundEnabled);
    const pick = <T extends { id: string }>(arr?: T[]) =>
      arr && arr.length > 0
        ? arr[Math.floor(Math.random() * arr.length)]?.id
        : undefined;
    setSlotChoice({
      subjectId: pick(activePattern.subjects),
      actionId: pick(activePattern.actions),
      objectId: pick(activePattern.objects),
      timeId: pick(activePattern.times),
    });
  };

  // Tab 2 helpers: lazy-load /data/patterns/<categoryId>.json
  const handleSelectPatternCategory = async (catId: string) => {
    playSound("tap", state.soundEnabled);
    setLibraryCatId(catId);
    setPatternPage(1);
    setPatternSearch("");
    setPatternCefr("ALL");

    if (patternsCache[catId]) return;

    setLoadingPatternCatId(catId);
    try {
      const res = await fetch(
        `/data/patterns/${encodeURIComponent(catId)}.json`
      );
      if (res.ok) {
        const data = (await res.json()) as JsonPatternItem[];
        if (Array.isArray(data) && data.length > 0) {
          setPatternsCache((prev) => ({ ...prev, [catId]: data }));
        }
      }
    } catch {
      // Fallback handled below
    } finally {
      setLoadingPatternCatId((prev) => (prev === catId ? null : prev));
    }
  };

  const activeLibraryCategoryMeta = useMemo(
    () => manifestCategories.find((c) => c.id === libraryCatId) ?? null,
    [manifestCategories, libraryCatId]
  );

  const activeCategoryPatterns = useMemo<JsonPatternItem[]>(() => {
    if (!libraryCatId) return [];
    const cached = patternsCache[libraryCatId];
    if (cached && cached.length > 0) return cached;

    // Graceful fallback from static SENTENCE_PATTERNS if JSON is still generating
    const staticMatches = SENTENCE_PATTERNS.filter(
      (p) => p.categoryId === libraryCatId
    );
    const fallbackList: JsonPatternItem[] = [];
    for (const pat of staticMatches) {
      for (const s of pat.subjects) {
        for (const a of pat.actions) {
          const o = pat.objects[0];
          const t = pat.times?.[0];
          fallbackList.push({
            id: `${pat.id}-${s.id}-${a.id}`,
            categoryId: pat.categoryId,
            cefr: pat.cefr,
            formulaHi: pat.hiFormula,
            hi: [s.hindi, t?.hindi, o?.hindi, a.hindi]
              .filter(Boolean)
              .join(" "),
            en: [s.en, a.en, o?.en, t?.en].filter(Boolean).join(" "),
            enP: [s.enPronHi, a.enPronHi, o?.enPronHi, t?.enPronHi]
              .filter(Boolean)
              .join(" "),
            de: [s.de, a.de, t?.de, o?.de].filter(Boolean).join(" "),
            deP: [s.dePronHi, a.dePronHi, t?.dePronHi, o?.dePronHi]
              .filter(Boolean)
              .join(" "),
            tipHi: pat.grammarNoteHi,
          });
        }
      }
    }
    return fallbackList;
  }, [libraryCatId, patternsCache]);

  const filteredLibraryPatterns = useMemo(() => {
    const q = patternSearch.trim().toLowerCase();
    return activeCategoryPatterns.filter((item) => {
      if (patternCefr !== "ALL" && item.cefr !== patternCefr) return false;
      if (!q) return true;
      return (
        item.hi.toLowerCase().includes(q) ||
        item.en.toLowerCase().includes(q) ||
        item.de.toLowerCase().includes(q) ||
        item.enP.toLowerCase().includes(q) ||
        item.deP.toLowerCase().includes(q) ||
        item.formulaHi.toLowerCase().includes(q)
      );
    });
  }, [activeCategoryPatterns, patternSearch, patternCefr]);

  const patternTotalPages = Math.max(
    1,
    Math.ceil(filteredLibraryPatterns.length / PATTERNS_PAGE_SIZE)
  );
  const safePatternPage = Math.min(patternPage, patternTotalPages);
  const paginatedLibraryPatterns = useMemo(() => {
    const start = (safePatternPage - 1) * PATTERNS_PAGE_SIZE;
    return filteredLibraryPatterns.slice(start, start + PATTERNS_PAGE_SIZE);
  }, [filteredLibraryPatterns, safePatternPage]);

  // Tab 3 helpers: Conversation Scenarios
  const activeScenario: DialogueScenario | undefined = useMemo(
    () =>
      DIALOGUE_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
      DIALOGUE_SCENARIOS[0],
    [selectedScenarioId]
  );

  const totalScenarioLines = activeScenario?.lines.length ?? 0;
  const safeVisibleTurns = Math.min(
    Math.max(1, visibleTurns),
    Math.max(1, totalScenarioLines)
  );
  const revealedLines = useMemo(
    () => activeScenario?.lines.slice(0, safeVisibleTurns) ?? [],
    [activeScenario, safeVisibleTurns]
  );
  const latestLine = revealedLines[revealedLines.length - 1];
  const latestHasUnansweredBlank = Boolean(
    latestLine?.isUserTurn &&
      ((showEn &&
        latestLine.blankEn &&
        !blankAnswers[`${latestLine.id}-en`]) ||
        (showDe &&
          latestLine.blankDe &&
          !blankAnswers[`${latestLine.id}-de`]))
  );
  const allTurnsRevealed =
    totalScenarioLines > 0 && safeVisibleTurns >= totalScenarioLines;

  const handleSelectBlankOption = (
    key: string,
    option: string,
    correct: string
  ) => {
    setBlankAnswers((prev) => ({ ...prev, [key]: option }));
    if (option === correct) {
      playSound("success", state.soundEnabled);
    } else {
      playSound("error", state.soundEnabled);
    }
  };

  const handleCheckRoleplay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScenario) return;
    setRoleplayChecked(true);
    const enOk =
      !showEn ||
      normalizeAnswer(roleplayInputEn) ===
        normalizeAnswer(activeScenario.expectedEn);
    const deOk =
      !showDe ||
      normalizeAnswer(roleplayInputDe) ===
        normalizeAnswer(activeScenario.expectedDe);

    if (enOk && deOk) {
      playSound("celebrate", state.soundEnabled);
      recordChapterResult(activeScenario.id, 10, 10);
      recordStudyMinutes(5);
    } else {
      playSound("tap", state.soundEnabled);
    }
  };

  const slotSteps = [
    {
      index: 0 as const,
      titleHi: "1. कर्ता चुनें",
      chosenHi: chosenSubject?.hindi ?? "—",
    },
    {
      index: 1 as const,
      titleHi: "2. क्रिया चुनें",
      chosenHi: chosenAction?.hindi ?? "—",
    },
    {
      index: 2 as const,
      titleHi: "3. कर्म चुनें",
      chosenHi: chosenObject?.hindi ?? "—",
    },
    {
      index: 3 as const,
      titleHi: "4. समय / संदर्भ",
      chosenHi: chosenTime?.hindi ?? "वैकल्पिक",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      <SectionHeader
        badge="भाग 6 · वाक्य और बातचीत"
        title="वाक्य निर्माण प्रयोगशाला और 5,500+ पैटर्न"
        titleHi={`${totalTargetPatterns.toLocaleString("en-IN")}+ वाक्य पैटर्न और असली बातचीत`}
        subtitle="कदम-दर-कदम वाक्य बनाएँ, 5,500+ तैयार पैटर्न खोजें, और चैट-शैली संवाद से बोलने का अभ्यास करें।"
        rightSlot={
          <Link
            href="/practice?section=s6"
            onClick={() => playSound("tap", state.soundEnabled)}
            className="lux-btn min-h-[38px] bg-[#6d28d9] px-3.5 py-2 text-[12px] text-white hover:bg-[#4c1d95]"
          >
            <span>वाक्य खेल खेलें</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* Clean 3-Tab Hindi Switcher */}
      <div className="lux-panel mb-4 grid grid-cols-1 gap-1 p-1 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            setActiveTab("lab");
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
            activeTab === "lab"
              ? "bg-[#6d28d9] text-white"
              : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
          }`}
        >
          <Wand2 className="h-4 w-4 shrink-0" />
          <span>1. वाक्य बनाएँ (Lab)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            setActiveTab("library");
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
            activeTab === "library"
              ? "bg-[#6d28d9] text-white"
              : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span>
            2. {totalTargetPatterns.toLocaleString("en-IN")}+ पैटर्न लाइब्रेरी
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playSound("tap", state.soundEnabled);
            setActiveTab("scenarios");
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
            activeTab === "scenarios"
              ? "bg-[#6d28d9] text-white"
              : "text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
          }`}
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span>3. असली बातचीत ({DIALOGUE_SCENARIOS.length})</span>
        </button>
      </div>

      {/* TAB 1: STEP-BY-STEP SENTENCE LAB */}
      {activeTab === "lab" && activePattern && (
        <div className="space-y-4">
          {/* Pattern Selector Strip (Hindi titles) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {SENTENCE_PATTERNS.map((pat) => {
              const active = pat.id === activePattern.id;
              return (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => {
                    playSound("tap", state.soundEnabled);
                    setSelectedPatternId(pat.id);
                    setSlotChoice({});
                    setActiveSlotStep(0);
                  }}
                  className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition ${
                    active
                      ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                      : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-devanagari text-[12px] font-bold">
                        {pat.titleHi}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#f6f2fb] text-[#4c1d95]"
                        }`}
                      >
                        {pat.cefr}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live 3-Language Sentence Panel */}
          <section className="lux-panel overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e7dff2] px-4 py-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CefrPill level={activePattern.cefr} />
                  <span className="rounded-md bg-[#f6f2fb] px-2 py-0.5 font-devanagari text-[11px] font-semibold text-[#4c1d95]">
                    लाइव वाक्य प्रयोगशाला
                  </span>
                </div>
                <h2 className="font-devanagari text-[16px] font-bold text-[#1a1625] sm:text-[18px]">
                  {activePattern.titleHi}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRandomizeSlots}
                  className="lux-btn min-h-[38px] border border-[#e7dff2] bg-[#f6f2fb] px-3 py-1.5 text-[12px] text-[#4c1d95] hover:bg-[#ede9fe]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>मिक्स करें</span>
                </button>
                <BookmarkToggleButton
                  id={`pattern-${activePattern.id}`}
                  type="pattern"
                  title={activePattern.titleHi}
                  subtitle={`${builtHindi} — ${builtEn}`}
                  href="/sentences"
                  compact
                />
              </div>
            </div>

            {/* Live 3-Language Sentence Output */}
            <div className="divide-y divide-[#e7dff2] bg-[#faf9fc]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md bg-[#ede9fe] font-devanagari text-[11px] font-bold text-[#4c1d95]">
                    हिंदी
                  </span>
                  <p className="font-devanagari text-[15px] font-bold text-[#1a1625]">
                    {builtHindi}
                  </p>
                </div>
                <span className="font-devanagari text-[11px] font-medium text-[#6b647a]">
                  सूत्र: {activePattern.hiFormula}
                </span>
              </div>

              {showEn && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md bg-[#ede9fe] text-[11px] font-bold text-[#4c1d95]">
                      EN
                    </span>
                    <p className="text-[15px] font-bold text-[#1a1625]">
                      {builtEn}
                    </p>
                    <PronunciationChip
                      pronHi={builtEnPronHi}
                      language="en"
                      size="sm"
                    />
                  </div>
                </div>
              )}

              {showDe && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md bg-[#ede9fe] text-[11px] font-bold text-[#4c1d95]">
                      DE
                    </span>
                    <p className="text-[15px] font-bold text-[#1a1625]">
                      {builtDe}
                    </p>
                    <PronunciationChip
                      pronHi={builtDePronHi}
                      language="de"
                      size="sm"
                    />
                  </div>
                </div>
              )}

              <div className="bg-[#f6f2fb] px-4 py-2 font-devanagari text-[13px] text-[#4c1d95]">
                <span className="font-bold">व्याकरण टिप:</span>{" "}
                {activePattern.grammarNoteHi}
              </div>
            </div>

            {/* Step-by-Step Guided Slot Builder (1. कर्ता -> 2. क्रिया -> 3. कर्म -> 4. समय) */}
            <div className="border-t border-[#e7dff2] p-3.5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {slotSteps.map((step) => {
                    const isActive =
                      !showAllSlots && activeSlotStep === step.index;
                    return (
                      <button
                        key={step.index}
                        type="button"
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setShowAllSlots(false);
                          setActiveSlotStep(step.index);
                        }}
                        className={`rounded-lg border px-2.5 py-2 text-left transition ${
                          isActive
                            ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                            : "border-[#e7dff2] bg-[#faf9fc] text-[#1a1625] hover:bg-[#f6f2fb]"
                        }`}
                      >
                        <p className="font-devanagari text-[11px] font-bold">
                          {step.titleHi}
                        </p>
                        <p
                          className={`font-devanagari mt-0.5 truncate text-[12px] font-semibold ${
                            isActive ? "text-purple-100" : "text-[#4c1d95]"
                          }`}
                        >
                          {step.chosenHi}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playSound("tap", state.soundEnabled);
                    setShowAllSlots((p) => !p);
                  }}
                  className="lux-btn border border-[#e7dff2] bg-white px-3 py-2 text-xs text-[#4c1d95] hover:bg-[#f6f2fb]"
                >
                  {showAllSlots ? "1-कदम मोड" : "सभी स्लॉट देखें"}
                </button>
              </div>

              {!showAllSlots ? (
                /* Focused 1-Step Slot Picker */
                <div className="rounded-xl border border-[#e7dff2] bg-[#faf9fc] p-3">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <p className="font-devanagari text-[13px] font-bold text-[#4c1d95]">
                      {slotSteps[activeSlotStep].titleHi}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={activeSlotStep === 0}
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setActiveSlotStep((s) =>
                            Math.max(0, s - 1) as 0 | 1 | 2 | 3
                          );
                        }}
                        className="lux-btn border border-[#e7dff2] bg-white px-2.5 py-1 text-xs text-[#4c1d95] hover:bg-[#f6f2fb]"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>पिछला</span>
                      </button>
                      <button
                        type="button"
                        disabled={activeSlotStep === 3}
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setActiveSlotStep((s) =>
                            Math.min(3, s + 1) as 0 | 1 | 2 | 3
                          );
                        }}
                        className="lux-btn bg-[#6d28d9] px-2.5 py-1 text-xs text-white hover:bg-[#4c1d95]"
                      >
                        <span>अगला चरण</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {activeSlotStep === 3 &&
                  (!activePattern.times || activePattern.times.length === 0) ? (
                    <p className="rounded-lg bg-white px-3 py-3 text-center font-devanagari text-xs text-[#6b647a]">
                      इस वाक्य पैटर्न में समय का अलग स्लॉट नहीं है।
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(activeSlotStep === 0
                        ? activePattern.subjects
                        : activeSlotStep === 1
                          ? activePattern.actions
                          : activeSlotStep === 2
                            ? activePattern.objects
                            : activePattern.times ?? []
                      ).map((opt) => {
                        const chosenId =
                          activeSlotStep === 0
                            ? chosenSubject?.id
                            : activeSlotStep === 1
                              ? chosenAction?.id
                              : activeSlotStep === 2
                                ? chosenObject?.id
                                : chosenTime?.id;
                        const active = chosenId === opt.id;

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              playSound("tap", state.soundEnabled);
                              setSlotChoice((p) => {
                                if (activeSlotStep === 0)
                                  return { ...p, subjectId: opt.id };
                                if (activeSlotStep === 1)
                                  return { ...p, actionId: opt.id };
                                if (activeSlotStep === 2)
                                  return { ...p, objectId: opt.id };
                                return { ...p, timeId: opt.id };
                              });
                            }}
                            className={`min-h-[44px] rounded-lg border px-3 py-2 text-left transition ${
                              active
                                ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                                : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
                            }`}
                          >
                            <p className="font-devanagari text-[13px] font-bold">
                              {opt.hindi}
                            </p>
                            <p
                              className={`text-[11px] ${
                                active ? "text-purple-100" : "text-[#6b647a]"
                              }`}
                            >
                              {showEn ? opt.en : ""}
                              {showEn && showDe ? " · " : ""}
                              {showDe ? opt.de : ""}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* Optional All-4-Columns Grid */
                <div className="grid divide-y divide-[#e7dff2] rounded-xl border border-[#e7dff2] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                  {[
                    {
                      title: "1. कर्ता",
                      items: activePattern.subjects,
                      chosenId: chosenSubject?.id,
                      onPick: (id: string) =>
                        setSlotChoice((p) => ({ ...p, subjectId: id })),
                    },
                    {
                      title: "2. क्रिया",
                      items: activePattern.actions,
                      chosenId: chosenAction?.id,
                      onPick: (id: string) =>
                        setSlotChoice((p) => ({ ...p, actionId: id })),
                    },
                    {
                      title: "3. कर्म",
                      items: activePattern.objects,
                      chosenId: chosenObject?.id,
                      onPick: (id: string) =>
                        setSlotChoice((p) => ({ ...p, objectId: id })),
                    },
                    {
                      title: "4. समय",
                      items: activePattern.times ?? [],
                      chosenId: chosenTime?.id,
                      onPick: (id: string) =>
                        setSlotChoice((p) => ({ ...p, timeId: id })),
                    },
                  ].map((col) => (
                    <div key={col.title} className="p-3">
                      <p className="mb-2 font-devanagari text-[12px] font-bold text-[#4c1d95]">
                        {col.title}
                      </p>
                      {col.items.length === 0 ? (
                        <p className="rounded-lg bg-[#faf9fc] px-2.5 py-2 font-devanagari text-[11px] text-[#6b647a]">
                          वैकल्पिक नहीं
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {col.items.map((opt) => {
                            const active = col.chosenId === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  playSound("tap", state.soundEnabled);
                                  col.onPick(opt.id);
                                }}
                                className={`min-h-[38px] w-full rounded-lg border px-2.5 py-1.5 text-left transition ${
                                  active
                                    ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                                    : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
                                }`}
                              >
                                <p className="font-devanagari text-[12px] font-semibold">
                                  {opt.hindi}
                                </p>
                                <p
                                  className={`text-[10px] ${
                                    active
                                      ? "text-purple-100"
                                      : "text-[#6b647a]"
                                  }`}
                                >
                                  {showEn ? opt.en : ""}
                                  {showEn && showDe ? " · " : ""}
                                  {showDe ? opt.de : ""}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: 5,500+ PATTERN LIBRARY */}
      {activeTab === "library" && (
        <div className="space-y-4">
          {!libraryCatId ? (
            /* Category Picker for 5,500+ Patterns */
            <section className="lux-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[#6d28d9]" />
                  <h2 className="font-devanagari text-[14px] font-bold text-[#1a1625] sm:text-[15px]">
                    20 विषयों में {totalTargetPatterns.toLocaleString("en-IN")}{" "}
                    तैयार वाक्य पैटर्न
                  </h2>
                </div>
                <span className="font-devanagari text-[12px] font-semibold text-[#4c1d95]">
                  किसी भी विषय पर टैप करें
                </span>
              </div>

              <div className="grid divide-y divide-[#e7dff2] sm:grid-cols-2 lg:grid-cols-4">
                {manifestCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectPatternCategory(cat.id)}
                    className="flex min-h-[56px] items-center justify-between gap-2 border-[#e7dff2] bg-white px-4 py-3 text-left transition hover:bg-[#faf7fd] sm:border-r"
                  >
                    <p className="font-devanagari text-[13px] font-bold text-[#1a1625]">
                      {cat.nameHi}
                    </p>
                    <span className="shrink-0 rounded-md bg-[#f6f2fb] px-2 py-0.5 text-[11px] font-bold text-[#4c1d95]">
                      {cat.count}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            /* Loaded Category Patterns (Paginated 15 per page) */
            <section className="space-y-3">
              <div className="lux-panel flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setLibraryCatId(null);
                    }}
                    className="lux-btn border border-[#e7dff2] bg-[#FAF9FC] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>सभी विषय</span>
                  </button>
                  <div>
                    <h2 className="font-devanagari text-sm font-bold text-[#1a1625]">
                      {activeLibraryCategoryMeta?.nameHi}
                    </h2>
                    <p className="text-[11px] text-[#6b647a]">
                      कुल {filteredLibraryPatterns.length.toLocaleString("en-IN")}{" "}
                      पैटर्न
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b647a]" />
                    <input
                      type="search"
                      value={patternSearch}
                      onChange={(e) => {
                        setPatternSearch(e.target.value);
                        setPatternPage(1);
                      }}
                      placeholder="पैटर्न खोजें (हिंदी, EN, DE)..."
                      className="w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] py-1.5 pl-8 pr-2.5 text-xs text-[#1a1625] outline-none focus:border-[#6d28d9] focus:bg-white"
                    />
                  </div>

                  <div className="flex items-center gap-0.5 rounded-lg border border-[#e7dff2] bg-[#f6f2fb] p-0.5">
                    {(["ALL", "A1", "A2", "B1", "B2"] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setPatternCefr(lvl);
                          setPatternPage(1);
                        }}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          patternCefr === lvl
                            ? "bg-[#6d28d9] text-white"
                            : "text-[#6b647a] hover:text-[#1a1625]"
                        }`}
                      >
                        {lvl === "ALL" ? "सभी" : lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {loadingPatternCatId === libraryCatId ? (
                <div className="lux-panel flex items-center justify-center gap-2 p-8 text-sm font-semibold text-[#4c1d95]">
                  <Sparkles className="h-4 w-4 animate-pulse text-[#6d28d9]" />
                  <span className="font-devanagari">
                    पैटर्न लाइब्रेरी लोड हो रही है...
                  </span>
                </div>
              ) : paginatedLibraryPatterns.length === 0 ? (
                <div className="lux-panel p-8 text-center">
                  <p className="font-devanagari text-sm font-bold text-[#1a1625]">
                    इस खोज के लिए कोई पैटर्न नहीं मिला।
                  </p>
                </div>
              ) : (
                <div className="lux-panel overflow-hidden">
                  <div className="divide-y divide-[#e7dff2]">
                    {paginatedLibraryPatterns.map((item) => {
                      const saved = isBookmarked(item.id);
                      return (
                        <div key={item.id} className="space-y-2 p-3.5 sm:p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <CefrPill level={item.cefr} />
                              <span className="rounded-md bg-[#f6f2fb] px-2 py-0.5 font-devanagari text-[11px] font-semibold text-[#4c1d95]">
                                {item.formulaHi}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                playSound("tap", state.soundEnabled);
                                toggleBookmark({
                                  id: item.id,
                                  type: "pattern",
                                  title: item.hi,
                                  subtitle: `${item.en} · ${item.de}`,
                                  href: "/sentences",
                                });
                              }}
                              className={`lux-btn border px-2.5 py-1 text-[11px] ${
                                saved
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                  : "border-[#e7dff2] bg-white text-[#4c1d95] hover:bg-[#f6f2fb]"
                              }`}
                            >
                              {saved ? (
                                <>
                                  <BookmarkCheck className="h-3.5 w-3.5 text-emerald-700" />
                                  <span>सेव किया गया ✓</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="h-3.5 w-3.5" />
                                  <span>सीखने में जोड़ें / सेव करें</span>
                                </>
                              )}
                            </button>
                          </div>

                          <p className="font-devanagari text-[15px] font-bold text-[#1a1625]">
                            {item.hi}
                          </p>

                          <div
                            className={`grid gap-2 ${
                              showEn && showDe ? "sm:grid-cols-2" : "grid-cols-1"
                            }`}
                          >
                            {showEn && (
                              <div className="rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-3 py-2">
                                <p className="text-[10px] font-bold uppercase text-[#6d28d9]">
                                  English
                                </p>
                                <p className="text-[13px] font-bold text-[#1a1625]">
                                  {item.en}
                                </p>
                                <div className="mt-1">
                                  <PronunciationChip
                                    pronHi={item.enP}
                                    language="en"
                                    size="sm"
                                  />
                                </div>
                              </div>
                            )}

                            {showDe && (
                              <div className="rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-3 py-2">
                                <p className="text-[10px] font-bold uppercase text-[#4c1d95]">
                                  Deutsch
                                </p>
                                <p className="text-[13px] font-bold text-[#1a1625]">
                                  {item.de}
                                </p>
                                <div className="mt-1">
                                  <PronunciationChip
                                    pronHi={item.deP}
                                    language="de"
                                    size="sm"
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          {item.tipHi && (
                            <p className="font-devanagari text-[12px] text-[#6b647a]">
                              💡 {item.tipHi}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Footer (15 per page) */}
                  {patternTotalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] bg-[#FAF9FC] px-4 py-2.5 text-xs">
                      <button
                        type="button"
                        disabled={safePatternPage <= 1}
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setPatternPage((p) => Math.max(1, p - 1));
                        }}
                        className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4c1d95] hover:bg-[#f6f2fb]"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>पिछला पेज</span>
                      </button>

                      <span className="font-devanagari font-semibold text-[#4c1d95]">
                        पेज {safePatternPage} / {patternTotalPages}
                      </span>

                      <button
                        type="button"
                        disabled={safePatternPage >= patternTotalPages}
                        onClick={() => {
                          playSound("tap", state.soundEnabled);
                          setPatternPage((p) =>
                            Math.min(patternTotalPages, p + 1)
                          );
                        }}
                        className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4c1d95] hover:bg-[#f6f2fb]"
                      >
                        <span>अगला पेज</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 3: CHAT-STYLE TURN-BY-TURN CONVERSATION SCENARIOS */}
      {activeTab === "scenarios" && activeScenario && (
        <div className="space-y-4">
          {/* Scenario Selector Strip (Hindi titles) */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {DIALOGUE_SCENARIOS.map((scen) => {
              const active = scen.id === activeScenario.id;
              const done = Boolean(state.chapterProgress[scen.id]?.completed);
              return (
                <button
                  key={scen.id}
                  type="button"
                  onClick={() => {
                    playSound("tap", state.soundEnabled);
                    setSelectedScenarioId(scen.id);
                    setVisibleTurns(1);
                    setBlankAnswers({});
                    setRoleplayInputEn("");
                    setRoleplayInputDe("");
                    setRoleplayChecked(false);
                  }}
                  className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition ${
                    active
                      ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                      : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#f6f2fb] text-[#4c1d95]"
                    }`}
                  >
                    {scen.number}
                  </span>
                  <div className="min-w-0">
                    <p className="font-devanagari text-[12px] font-bold leading-tight">
                      {scen.titleHi}
                    </p>
                    <p
                      className={`font-devanagari text-[10px] ${
                        active ? "text-purple-100" : "text-[#6b647a]"
                      }`}
                    >
                      {scen.categoryHi} · {scen.cefr}
                    </p>
                  </div>
                  {done && (
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-emerald-200" : "text-emerald-600"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Situation Header + Optional Key Vocab */}
          <section className="lux-panel overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#ede9fe] px-2 py-0.5 font-devanagari text-[11px] font-semibold text-[#4c1d95]">
                    परिस्थिति {activeScenario.number} ·{" "}
                    {activeScenario.categoryHi}
                  </span>
                  <CefrPill level={activeScenario.cefr} />
                </div>
                <h2 className="font-devanagari text-[16px] font-bold text-[#1a1625] sm:text-[18px]">
                  {activeScenario.titleHi}
                </h2>
                <p className="font-devanagari text-[13px] text-[#4c1d95]">
                  {activeScenario.situationHi}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {activeScenario.keyVocab.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setShowVocabDrawer((p) => !p);
                    }}
                    className="lux-btn border border-[#e7dff2] bg-[#f6f2fb] px-3 py-1.5 text-xs text-[#4c1d95] hover:bg-[#ede9fe]"
                  >
                    {showVocabDrawer
                      ? "ज़रूरी शब्द छुपाएँ"
                      : `ज़रूरी शब्द (${activeScenario.keyVocab.length})`}
                  </button>
                )}
                <BookmarkToggleButton
                  id={`scenario-${activeScenario.id}`}
                  type="scenario"
                  title={activeScenario.titleHi}
                  subtitle={activeScenario.categoryHi}
                  href="/sentences"
                  compact
                />
              </div>
            </div>

            {showVocabDrawer && activeScenario.keyVocab.length > 0 && (
              <div className="border-t border-[#e7dff2]">
                <div className="grid divide-y divide-[#e7dff2] bg-[#FAF9FC] sm:grid-cols-2 lg:grid-cols-3">
                  {activeScenario.keyVocab.map((kv, i) => (
                    <div
                      key={`${kv.hindi}-${i}`}
                      className="border-[#e7dff2] px-4 py-2 text-[12px] sm:border-r"
                    >
                      <p className="font-devanagari font-bold text-[#1a1625]">
                        {kv.hindi}
                      </p>
                      {showEn && (
                        <p className="text-[#4c1d95]">
                          EN: <span className="font-semibold">{kv.en}</span>{" "}
                          <span className="font-devanagari text-[#6b647a]">
                            ({kv.enPronHi})
                          </span>
                        </p>
                      )}
                      {showDe && (
                        <p className="text-[#4c1d95]">
                          DE: <span className="font-semibold">{kv.de}</span>{" "}
                          <span className="font-devanagari text-[#6b647a]">
                            ({kv.dePronHi})
                          </span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Chat-Style Turn-by-Turn Dialogue Thread */}
          <section className="lux-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
              <h3 className="font-devanagari text-[14px] font-bold text-[#1a1625]">
                बातचीत (संवाद {safeVisibleTurns} / {totalScenarioLines})
              </h3>

              {!allTurnsRevealed && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("tap", state.soundEnabled);
                    setVisibleTurns(totalScenarioLines);
                  }}
                  className="text-xs font-semibold text-[#6d28d9] hover:underline"
                >
                  सभी संवाद एक साथ देखें
                </button>
              )}
            </div>

            <div className="space-y-3 bg-[#FAF9FC] p-4">
              {revealedLines.map((line) => {
                const enBlankKey = `${line.id}-en`;
                const deBlankKey = `${line.id}-de`;
                const enSelected = blankAnswers[enBlankKey];
                const deSelected = blankAnswers[deBlankKey];

                return (
                  <div
                    key={line.id}
                    className={`flex ${
                      line.isUserTurn ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`w-full max-w-2xl rounded-2xl border p-3.5 shadow-2xs ${
                        line.isUserTurn
                          ? "border-[#6d28d9]/30 bg-[#f6f2fb]"
                          : "border-[#e7dff2] bg-white"
                      }`}
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 font-devanagari text-[11px] font-bold ${
                            line.isUserTurn
                              ? "bg-[#6d28d9] text-white"
                              : "bg-[#ede9fe] text-[#4c1d95]"
                          }`}
                        >
                          {line.speakerRoleHi}
                        </span>
                        <span className="font-devanagari text-[13px] font-bold text-[#1a1625]">
                          {line.hindi}
                        </span>
                      </div>

                      <div
                        className={`grid gap-2.5 ${
                          showEn && showDe ? "md:grid-cols-2" : "grid-cols-1"
                        }`}
                      >
                        {showEn && (
                          <div className="space-y-1.5 rounded-xl border border-[#e7dff2] bg-white px-3 py-2">
                            <span className="text-[10px] font-bold uppercase text-[#6b647a]">
                              English
                            </span>
                            {line.blankEn ? (
                              <div className="space-y-2">
                                <p className="text-[14px] font-semibold text-[#1a1625]">
                                  {line.blankEn.before}{" "}
                                  <span
                                    className={`inline-block min-w-[64px] rounded border px-2 py-0.5 text-center text-[13px] ${
                                      enSelected
                                        ? enSelected === line.blankEn.answer
                                          ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                                          : "border-red-400 bg-red-50 text-red-700"
                                        : "border-dashed border-[#6d28d9]/50 bg-[#f6f2fb] text-[#4c1d95]"
                                    }`}
                                  >
                                    {enSelected ?? "____"}
                                  </span>{" "}
                                  {line.blankEn.after}
                                </p>
                                <p className="font-devanagari text-[11px] font-semibold text-[#6d28d9]">
                                  सही शब्द चुनें:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {line.blankEn.options.map((opt) => {
                                    const picked = enSelected === opt;
                                    const isCorrect =
                                      opt === line.blankEn?.answer;
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() =>
                                          handleSelectBlankOption(
                                            enBlankKey,
                                            opt,
                                            line.blankEn?.answer ?? ""
                                          )
                                        }
                                        className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                                          picked
                                            ? isCorrect
                                              ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                                              : "border-red-400 bg-red-50 text-red-700"
                                            : "border-[#e7dff2] bg-[#faf9fc] text-[#1a1625] hover:bg-[#f6f2fb]"
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : (
                              <p className="text-[14px] font-semibold text-[#1a1625]">
                                {line.en}
                              </p>
                            )}
                            <PronunciationChip
                              pronHi={line.enPronHi}
                              language="en"
                              size="sm"
                            />
                          </div>
                        )}

                        {showDe && (
                          <div className="space-y-1.5 rounded-xl border border-[#e7dff2] bg-white px-3 py-2">
                            <span className="text-[10px] font-bold uppercase text-[#6b647a]">
                              Deutsch
                            </span>
                            {line.blankDe ? (
                              <div className="space-y-2">
                                <p className="text-[14px] font-semibold text-[#1a1625]">
                                  {line.blankDe.before}{" "}
                                  <span
                                    className={`inline-block min-w-[64px] rounded border px-2 py-0.5 text-center text-[13px] ${
                                      deSelected
                                        ? deSelected === line.blankDe.answer
                                          ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                                          : "border-red-400 bg-red-50 text-red-700"
                                        : "border-dashed border-[#6d28d9]/50 bg-[#f6f2fb] text-[#4c1d95]"
                                    }`}
                                  >
                                    {deSelected ?? "____"}
                                  </span>{" "}
                                  {line.blankDe.after}
                                </p>
                                <p className="font-devanagari text-[11px] font-semibold text-[#6d28d9]">
                                  सही शब्द चुनें:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {line.blankDe.options.map((opt) => {
                                    const picked = deSelected === opt;
                                    const isCorrect =
                                      opt === line.blankDe?.answer;
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() =>
                                          handleSelectBlankOption(
                                            deBlankKey,
                                            opt,
                                            line.blankDe?.answer ?? ""
                                          )
                                        }
                                        className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                                          picked
                                            ? isCorrect
                                              ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                                              : "border-red-400 bg-red-50 text-red-700"
                                            : "border-[#e7dff2] bg-[#faf9fc] text-[#1a1625] hover:bg-[#f6f2fb]"
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : (
                              <p className="text-[14px] font-semibold text-[#1a1625]">
                                {line.de}
                              </p>
                            )}
                            <PronunciationChip
                              pronHi={line.dePronHi}
                              language="de"
                              size="sm"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Next Turn CTA Bar */}
            {!allTurnsRevealed && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] bg-white px-4 py-3">
                <span className="font-devanagari text-xs font-medium text-[#6b647a]">
                  {latestHasUnansweredBlank
                    ? "ऊपर अपनी बारी का खाली स्थान भरें या आगे बढ़ें।"
                    : "बातचीत आगे बढ़ाने के लिए टैप करें:"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playSound("flip", state.soundEnabled);
                    setVisibleTurns((t) =>
                      Math.min(totalScenarioLines, t + 1)
                    );
                  }}
                  className="lux-btn min-h-[40px] bg-[#6d28d9] px-4 py-2 text-[13px] text-white hover:bg-[#4c1d95]"
                >
                  <span>अगला संवाद →</span>
                </button>
              </div>
            )}
          </section>

          {/* Interactive Roleplay Check (revealed once all dialogue turns are shown) */}
          {allTurnsRevealed && (
            <section className="lux-panel overflow-hidden">
              <div className="flex items-center gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
                <Sparkles className="h-4 w-4 text-[#6d28d9]" />
                <h3 className="font-devanagari text-[14px] font-bold text-[#1a1625]">
                  रोलप्ले जाँच — अब आपकी बारी!
                </h3>
              </div>

              <div className="space-y-3 p-4">
                <p className="rounded-lg border border-[#e7dff2] bg-[#faf9fc] px-3 py-2 font-devanagari text-[14px] font-semibold text-[#4c1d95]">
                  {activeScenario.roleplayPromptHi}
                </p>

                <form onSubmit={handleCheckRoleplay} className="space-y-3">
                  <div
                    className={`grid gap-3 ${
                      showEn && showDe ? "md:grid-cols-2" : "grid-cols-1"
                    }`}
                  >
                    {showEn && (
                      <div>
                        <label className="mb-1 block font-devanagari text-[12px] font-semibold text-[#6b647a]">
                          अंग्रेज़ी में उत्तर लिखें:
                        </label>
                        <input
                          type="text"
                          value={roleplayInputEn}
                          onChange={(e) => {
                            setRoleplayInputEn(e.target.value);
                            setRoleplayChecked(false);
                          }}
                          placeholder="अंग्रेज़ी वाक्य लिखें..."
                          className="min-h-[40px] w-full rounded-lg border border-[#e7dff2] bg-white px-3 py-2 text-[14px] text-[#1a1625] outline-none focus:border-[#6d28d9] focus:ring-2 focus:ring-[#ede9fe]"
                        />
                      </div>
                    )}

                    {showDe && (
                      <div>
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                          <label className="font-devanagari text-[12px] font-semibold text-[#6b647a]">
                            जर्मन में उत्तर लिखें:
                          </label>
                          <div className="flex items-center gap-1">
                            {GERMAN_KEYS.map((ch) => (
                              <button
                                key={ch}
                                type="button"
                                onClick={() => {
                                  playSound("tap", state.soundEnabled);
                                  setRoleplayInputDe((prev) => prev + ch);
                                  setRoleplayChecked(false);
                                }}
                                className="rounded border border-[#e7dff2] bg-[#f6f2fb] px-1.5 py-0.5 text-xs font-bold text-[#4c1d95] hover:bg-[#ede9fe]"
                              >
                                {ch}
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="text"
                          value={roleplayInputDe}
                          onChange={(e) => {
                            setRoleplayInputDe(e.target.value);
                            setRoleplayChecked(false);
                          }}
                          placeholder="जर्मन वाक्य लिखें..."
                          className="min-h-[40px] w-full rounded-lg border border-[#e7dff2] bg-white px-3 py-2 text-[14px] text-[#1a1625] outline-none focus:border-[#6d28d9] focus:ring-2 focus:ring-[#ede9fe]"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="lux-btn min-h-[40px] bg-[#6d28d9] px-4 py-2 text-[13px] text-white hover:bg-[#4c1d95]"
                  >
                    उत्तर जाँचें
                  </button>
                </form>

                {roleplayChecked && (
                  <div className="divide-y divide-[#e7dff2] rounded-lg border border-[#e7dff2] bg-[#faf9fc]">
                    {showEn && (
                      <div className="flex items-start gap-2 px-3 py-2 text-[13px]">
                        {normalizeAnswer(roleplayInputEn) ===
                        normalizeAnswer(activeScenario.expectedEn) ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        )}
                        <p className="font-semibold text-[#1a1625]">
                          सही अंग्रेज़ी वाक्य: {activeScenario.expectedEn}
                        </p>
                      </div>
                    )}
                    {showDe && (
                      <div className="flex items-start gap-2 px-3 py-2 text-[13px]">
                        {normalizeAnswer(roleplayInputDe) ===
                        normalizeAnswer(activeScenario.expectedDe) ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        )}
                        <div className="space-y-1">
                          <p className="font-semibold text-[#1a1625]">
                            सही जर्मन वाक्य: {activeScenario.expectedDe}
                          </p>
                          <PronunciationChip
                            pronHi={activeScenario.expectedDePronHi}
                            language="de"
                            size="sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
