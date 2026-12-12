"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  List,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { VOCAB_CATEGORIES, VOCAB_ENTRIES } from "@/data/s4-vocabulary";
import type {
  CEFRLevel,
  GermanGender,
  VocabEntry,
  VocabStatus,
} from "@/types/academy";
import {
  BookmarkToggleButton,
  CefrPill,
  GenderBadge,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

type CefrFilter = "ALL" | CEFRLevel;
type StatusFilter = "all" | VocabStatus;
type ViewMode = "focus" | "list";

interface VocabManifestCategory {
  id: string;
  nameHi: string;
  nameEn: string;
  icon: string;
  count: number;
  cefrFocus: string;
}

interface VocabManifest {
  totalEntries: number;
  totalWordsBothLanguages: number;
  categories: VocabManifestCategory[];
}

interface RawJsonVocabItem {
  id: string;
  categoryId: string;
  cefr: CEFRLevel;
  pos: string;
  hi: string;
  en: string;
  enP: string;
  de: string;
  art: GermanGender;
  pl?: string;
  conj?: string;
  deP: string;
  exHi: string;
  exEn: string;
  exDe: string;
  exDeP: string;
}

const PAGE_SIZE = 20;

const POS_LABELS_HI: Record<VocabEntry["partOfSpeech"], string> = {
  noun: "संज्ञा",
  verb: "क्रिया",
  adjective: "विशेषण",
  adverb: "क्रिया-विशेषण",
  phrase: "वाक्यांश",
  connector: "योजक",
};

const STATUS_LABELS_HI: Record<VocabStatus, string> = {
  new: "नया",
  learning: "सीख रहे",
  recognising: "पहचानते हैं",
  mastered: "पक्का याद",
};

function normalizePos(rawPos: string): VocabEntry["partOfSpeech"] {
  const lower = rawPos.toLowerCase();
  if (
    lower === "noun" ||
    lower === "verb" ||
    lower === "adjective" ||
    lower === "adverb" ||
    lower === "phrase" ||
    lower === "connector"
  ) {
    return lower;
  }
  return "noun";
}

function mapRawJsonToVocabEntry(item: RawJsonVocabItem): VocabEntry {
  return {
    id: item.id,
    categoryId: item.categoryId,
    cefr:
      item.cefr === "A2" || item.cefr === "B1" || item.cefr === "B2"
        ? item.cefr
        : "A1",
    partOfSpeech: normalizePos(item.pos),
    hindi: item.hi,
    en: {
      word: item.en,
      pronHi: item.enP || item.en,
      example: item.exEn || `${item.en}`,
      examplePronHi: "",
      exampleHi: item.exHi || item.hi,
    },
    de: {
      word: item.de,
      article: item.art ?? null,
      plural: item.pl,
      conjugationHint: item.conj,
      pronHi: item.deP || item.de,
      example: item.exDe || `${item.de}`,
      examplePronHi: item.exDeP || "",
      exampleHi: item.exHi || item.hi,
    },
  };
}

function parseCsvLines(raw: string, defaultCategoryId: string): VocabEntry[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: VocabEntry[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && line.toLowerCase().startsWith("hindi,")) continue;
    const cols = line.split(",").map((c) => c.trim());
    if (cols.length < 4) continue;
    const [
      hindi,
      enWord,
      enPronHi = "",
      deWord,
      deArticleRaw = "",
      dePronHi = "",
      categoryId = defaultCategoryId,
      cefrRaw = "A1",
    ] = cols;
    if (!hindi || !enWord || !deWord) continue;

    const normalizedGender = deArticleRaw.toLowerCase();
    const article: GermanGender =
      normalizedGender === "der" ||
      normalizedGender === "die" ||
      normalizedGender === "das" ||
      normalizedGender === "plural"
        ? normalizedGender
        : null;

    const upperCefr = cefrRaw.toUpperCase();
    const cefr: CEFRLevel =
      upperCefr === "A2" || upperCefr === "B1" || upperCefr === "B2"
        ? upperCefr
        : "A1";

    entries.push({
      id: `custom-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      categoryId: categoryId || defaultCategoryId,
      cefr,
      partOfSpeech: "noun",
      hindi,
      en: {
        word: enWord,
        pronHi: enPronHi || enWord,
        example: `I use "${enWord}" today.`,
        examplePronHi: enPronHi || enWord,
        exampleHi: `मैं आज "${hindi}" का उपयोग करता हूँ।`,
      },
      de: {
        word: deWord,
        article,
        pronHi: dePronHi || deWord,
        example: `Das Wort ist "${deWord}".`,
        examplePronHi: dePronHi || deWord,
        exampleHi: `यह शब्द "${hindi}" है।`,
      },
    });
  }
  return entries;
}

export default function VocabularyClient() {
  const { state, recordVocabReview, importCustomVocab } = useAcademy();

  // Manifest & lazy-loaded category cache
  const [manifest, setManifest] = useState<VocabManifest | null>(null);
  const [categoryCache, setCategoryCache] = useState<
    Record<string, VocabEntry[]>
  >({});
  const [loadingCategoryId, setLoadingCategoryId] = useState<string | null>(
    null
  );

  // Guided 2-step flow state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [viewMode, setViewMode] = useState<ViewMode>("focus");
  const [focusIdx, setFocusIdx] = useState(0);
  const [focusDone, setFocusDone] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Secondary Search & Filter panel
  const [showToolsPanel, setShowToolsPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Custom Import Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [importTab, setImportTab] = useState<"single" | "bulk">("single");
  const [singleHindi, setSingleHindi] = useState("");
  const [singleEn, setSingleEn] = useState("");
  const [singleEnPron, setSingleEnPron] = useState("");
  const [singleDe, setSingleDe] = useState("");
  const [singleDeArticle, setSingleDeArticle] = useState<GermanGender>("der");
  const [singleDePron, setSingleDePron] = useState("");
  const [singleCategory, setSingleCategory] = useState<string>(
    VOCAB_CATEGORIES[0]?.id ?? "daily-use"
  );
  const [singleCefr, setSingleCefr] = useState<CEFRLevel>("A1");
  const [bulkText, setBulkText] = useState("");
  const [importFeedback, setImportFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  // Fetch vocab manifest on mount with graceful fallback
  useEffect(() => {
    let active = true;
    fetch("/data/vocab-manifest.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: VocabManifest | null) => {
        if (active && data && Array.isArray(data.categories)) {
          setManifest(data);
        }
      })
      .catch(() => {
        // Fallback silently to VOCAB_CATEGORIES
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo<VocabManifestCategory[]>(() => {
    if (manifest?.categories && manifest.categories.length > 0) {
      return manifest.categories;
    }
    return VOCAB_CATEGORIES.map((c) => ({
      id: c.id,
      nameHi: c.nameHi,
      nameEn: c.name,
      icon: c.icon,
      count: c.targetPerLanguage,
      cefrFocus: c.cefrFocus,
    }));
  }, [manifest]);

  const totalEntriesCount = useMemo(() => {
    if (manifest?.totalEntries) return manifest.totalEntries;
    return categories.reduce((sum, cat) => sum + cat.count, 0);
  }, [manifest, categories]);

  const totalBothLanguagesCount = useMemo(() => {
    if (manifest?.totalWordsBothLanguages) {
      return manifest.totalWordsBothLanguages;
    }
    return totalEntriesCount * 2;
  }, [manifest, totalEntriesCount]);

  // Lazy-load category JSON when tapped
  const handleSelectCategory = async (catId: string) => {
    playSound("tap", state.soundEnabled);
    setSelectedCategoryId(catId);
    setViewMode("focus");
    setFocusIdx(0);
    setFocusDone(false);
    setCurrentPage(1);
    setExpandedId(null);

    if (categoryCache[catId]) {
      return;
    }

    setLoadingCategoryId(catId);
    try {
      const res = await fetch(`/data/vocab/${encodeURIComponent(catId)}.json`);
      if (res.ok) {
        const raw = (await res.json()) as RawJsonVocabItem[];
        if (Array.isArray(raw) && raw.length > 0) {
          const mapped = raw.map(mapRawJsonToVocabEntry);
          setCategoryCache((prev) => ({ ...prev, [catId]: mapped }));
        }
      }
    } catch {
      // Fallback to static VOCAB_ENTRIES
    } finally {
      setLoadingCategoryId((prev) => (prev === catId ? null : prev));
    }
  };

  // Pool of loaded + fallback + custom entries for active category or global search
  const activeCategoryPool = useMemo<VocabEntry[]>(() => {
    if (!selectedCategoryId) {
      const cachedAll = Object.values(categoryCache).flat();
      const map = new Map<string, VocabEntry>();
      for (const e of [...state.customVocab, ...cachedAll, ...VOCAB_ENTRIES]) {
        if (!map.has(e.id)) map.set(e.id, e);
      }
      return Array.from(map.values());
    }

    const customInCat = state.customVocab.filter(
      (e) => e.categoryId === selectedCategoryId
    );
    const jsonInCat = categoryCache[selectedCategoryId];
    if (jsonInCat && jsonInCat.length > 0) {
      return [...customInCat, ...jsonInCat];
    }
    const fallbackInCat = VOCAB_ENTRIES.filter(
      (e) => e.categoryId === selectedCategoryId
    );
    return [...customInCat, ...fallbackInCat];
  }, [selectedCategoryId, categoryCache, state.customVocab]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeCategoryPool.filter((entry) => {
      if (cefrFilter !== "ALL" && entry.cefr !== cefrFilter) return false;
      const currentStatus: VocabStatus =
        state.vocabProgress[entry.id]?.status ?? "new";
      if (statusFilter !== "all" && currentStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.hindi.toLowerCase().includes(q) ||
        entry.en.word.toLowerCase().includes(q) ||
        entry.de.word.toLowerCase().includes(q) ||
        entry.en.pronHi.toLowerCase().includes(q) ||
        entry.de.pronHi.toLowerCase().includes(q)
      );
    });
  }, [
    activeCategoryPool,
    cefrFilter,
    statusFilter,
    searchQuery,
    state.vocabProgress,
  ]);

  const statusCounts = useMemo(() => {
    let learning = 0;
    let recognising = 0;
    let mastered = 0;
    for (const rec of Object.values(state.vocabProgress)) {
      if (rec.status === "learning") learning += 1;
      else if (rec.status === "recognising") recognising += 1;
      else if (rec.status === "mastered") mastered += 1;
    }
    return {
      learning,
      recognising,
      mastered,
      studiedTotal: learning + recognising + mastered,
    };
  }, [state.vocabProgress]);

  const activeCategoryMeta = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEntries = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredEntries.slice(start, start + PAGE_SIZE);
  }, [filteredEntries, safePage]);

  const safeFocusIdx = Math.min(
    focusIdx,
    Math.max(0, filteredEntries.length - 1)
  );
  const focusEntry = filteredEntries[safeFocusIdx];

  const handleFocusDecision = (rating: "again" | "good") => {
    if (!focusEntry) return;
    recordVocabReview(focusEntry.id, rating);
    playSound(rating === "again" ? "tap" : "success", state.soundEnabled);
    if (safeFocusIdx + 1 >= filteredEntries.length) {
      setFocusDone(true);
      playSound("celebrate", state.soundEnabled);
    } else {
      setFocusIdx(safeFocusIdx + 1);
    }
  };

  const handleQuickRate = (
    e: React.MouseEvent,
    entryId: string,
    rating: "again" | "hard" | "easy"
  ) => {
    e.stopPropagation();
    recordVocabReview(entryId, rating);
    playSound(rating === "again" ? "tap" : "success", state.soundEnabled);
  };

  const handleAddSingleWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleHindi.trim() || !singleEn.trim() || !singleDe.trim()) {
      setImportFeedback({
        type: "error",
        text: "कृपया हिंदी, अंग्रेज़ी और जर्मन तीनों शब्द भरें।",
      });
      playSound("error", state.soundEnabled);
      return;
    }

    const entry: VocabEntry = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      categoryId: singleCategory,
      cefr: singleCefr,
      partOfSpeech: "noun",
      hindi: singleHindi.trim(),
      en: {
        word: singleEn.trim(),
        pronHi: singleEnPron.trim() || singleEn.trim(),
        example: `Example with ${singleEn.trim()}.`,
        examplePronHi: singleEnPron.trim() || singleEnPron.trim() || singleEn.trim(),
        exampleHi: `${singleHindi.trim()} का उदाहरण।`,
      },
      de: {
        word: singleDe.trim(),
        article: singleDeArticle,
        pronHi: singleDePron.trim() || singleDe.trim(),
        example: `Beispiel mit ${singleDe.trim()}.`,
        examplePronHi: singleDePron.trim() || singleDe.trim(),
        exampleHi: `${singleHindi.trim()} का जर्मन उदाहरण।`,
      },
    };

    importCustomVocab([entry]);
    playSound("celebrate", state.soundEnabled);
    setImportFeedback({
      type: "success",
      text: `"${entry.hindi}" (${entry.en.word} / ${entry.de.word}) आपकी सूची में जुड़ गया!`,
    });
    setSingleHindi("");
    setSingleEn("");
    setSingleEnPron("");
    setSingleDe("");
    setSingleDePron("");
  };

  const handleBulkImport = () => {
    const trimmed = bulkText.trim();
    if (!trimmed) {
      setImportFeedback({
        type: "error",
        text: "कृपया पहले JSON या CSV पंक्तियाँ पेस्ट करें।",
      });
      playSound("error", state.soundEnabled);
      return;
    }

    let parsedEntries: VocabEntry[] = [];
    if (trimmed.startsWith("[")) {
      try {
        const raw = JSON.parse(trimmed) as Array<Partial<VocabEntry>>;
        parsedEntries = raw
          .filter((item) => item && item.hindi && item.en?.word && item.de?.word)
          .map((item, idx) => ({
            id:
              item.id ||
              `custom-json-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            categoryId:
              item.categoryId || categories[0]?.id || "daily-use",
            cefr: item.cefr || "A1",
            partOfSpeech: item.partOfSpeech || "noun",
            hindi: item.hindi ?? "",
            en: {
              word: item.en?.word ?? "",
              pronHi: item.en?.pronHi || item.en?.word || "",
              example: item.en?.example || `${item.en?.word ?? ""}`,
              examplePronHi: item.en?.examplePronHi || item.en?.pronHi || "",
              exampleHi: item.en?.exampleHi || item.hindi || "",
            },
            de: {
              word: item.de?.word ?? "",
              article: item.de?.article ?? null,
              plural: item.de?.plural,
              conjugationHint: item.de?.conjugationHint,
              pronHi: item.de?.pronHi || item.de?.word || "",
              example: item.de?.example || `${item.de?.word ?? ""}`,
              examplePronHi: item.de?.examplePronHi || item.de?.pronHi || "",
              exampleHi: item.de?.exampleHi || item.hindi || "",
            },
          }));
      } catch {
        setImportFeedback({
          type: "error",
          text: "JSON फ़ॉर्मेट सही नहीं है। कृपया ब्रैकेट और कोट्स जाँचें।",
        });
        playSound("error", state.soundEnabled);
        return;
      }
    } else {
      parsedEntries = parseCsvLines(
        trimmed,
        categories[0]?.id ?? "daily-use"
      );
    }

    if (parsedEntries.length === 0) {
      setImportFeedback({
        type: "error",
        text: "कोई सही शब्द नहीं मिला। फ़ॉर्मेट: hindi,enWord,enPronHi,deWord,der/die/das,dePronHi",
      });
      playSound("error", state.soundEnabled);
      return;
    }

    importCustomVocab(parsedEntries);
    playSound("celebrate", state.soundEnabled);
    setImportFeedback({
      type: "success",
      text: `${parsedEntries.length} नए शब्द सफलतापूर्वक जुड़ गए!`,
    });
    setBulkText("");
  };

  const statusPillStyle: Record<VocabStatus, string> = {
    new: "border-[#e7dff2] bg-[#FAF9FC] text-[#6b647a]",
    learning: "border-red-200 bg-red-50 text-red-700",
    recognising: "border-[#e7dff2] bg-[#f6f2fb] text-[#6D28D9]",
    mastered: "border-green-200 bg-green-50 text-green-700",
  };

  const hasActiveSearchOrFilter =
    Boolean(searchQuery.trim()) ||
    cefrFilter !== "ALL" ||
    statusFilter !== "all";

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-5">
      <SectionHeader
        badge="भाग 4 · शब्द-भंडार"
        title="28 श्रेणियों का शब्द-भंडार"
        titleHi={`${totalEntriesCount.toLocaleString("en-IN")} EN + ${totalEntriesCount.toLocaleString("en-IN")} DE = ${totalBothLanguagesCount.toLocaleString("en-IN")} शब्द`}
        subtitle="एक बार में एक विषय चुनें और शांत कार्ड के ज़रिए शब्द पक्के करें — उच्चारण और उदाहरण के साथ।"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setShowToolsPanel((p) => !p);
              }}
              className={`lux-btn border px-3 py-1.5 text-xs ${
                showToolsPanel
                  ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                  : "border-[#e7dff2] bg-white text-[#4C1D95] hover:bg-[#f6f2fb]"
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>खोजें / नया शब्द जोड़ें</span>
            </button>
            <Link
              href="/practice?section=s4"
              onClick={() => playSound("tap", state.soundEnabled)}
              className="lux-btn bg-[#6D28D9] px-3 py-1.5 text-xs text-white hover:bg-[#4C1D95]"
            >
              <span>शब्द खेल खेलें</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* Compact Hindi Progress Summary Strip */}
      <section className="lux-panel mb-3 grid grid-cols-2 divide-y divide-[#e7dff2] overflow-hidden sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        <div className="px-3 py-2.5">
          <p className="font-devanagari text-[11px] font-bold text-[#6b647a]">
            कुल शब्द-भंडार
          </p>
          <p className="mt-0.5 text-sm font-bold text-[#1a1625] sm:text-base">
            {totalBothLanguagesCount.toLocaleString("en-IN")}{" "}
            <span className="font-devanagari text-xs font-normal text-[#6b647a]">
              शब्द (EN+DE)
            </span>
          </p>
        </div>

        <div className="px-3 py-2.5">
          <p className="flex items-center gap-1.5 font-devanagari text-[11px] font-bold text-red-700">
            <span className="h-2 w-2 rounded-full bg-red-600" />
            सीख रहे हैं
          </p>
          <p className="mt-0.5 text-sm font-bold text-[#1a1625] sm:text-base">
            {statusCounts.learning}
          </p>
        </div>

        <div className="px-3 py-2.5">
          <p className="flex items-center gap-1.5 font-devanagari text-[11px] font-bold text-[#6D28D9]">
            <span className="h-2 w-2 rounded-full bg-[#6D28D9]" />
            पहचानते हैं
          </p>
          <p className="mt-0.5 text-sm font-bold text-[#1a1625] sm:text-base">
            {statusCounts.recognising}
          </p>
        </div>

        <div className="px-3 py-2.5">
          <p className="flex items-center gap-1.5 font-devanagari text-[11px] font-bold text-green-700">
            <span className="h-2 w-2 rounded-full bg-green-600" />
            पक्का याद
          </p>
          <p className="mt-0.5 text-sm font-bold text-green-700 sm:text-base">
            {statusCounts.mastered}
          </p>
        </div>
      </section>

      {/* Secondary Search, Filter & Add Word Panel */}
      {showToolsPanel && (
        <section className="lux-panel mb-3 space-y-2.5 p-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b647a]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                  setFocusIdx(0);
                  setFocusDone(false);
                }}
                placeholder="हिंदी, अंग्रेज़ी, जर्मन या उच्चारण खोजें..."
                className="w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] py-2 pl-9 pr-3 text-sm text-[#1a1625] outline-none focus:border-[#6D28D9] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-0.5 rounded-lg border border-[#e7dff2] bg-[#f6f2fb] p-0.5">
                {(["ALL", "A1", "A2", "B1", "B2"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setCefrFilter(lvl);
                      setCurrentPage(1);
                      setFocusIdx(0);
                      setFocusDone(false);
                    }}
                    className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                      cefrFilter === lvl
                        ? "bg-[#6D28D9] text-white"
                        : "text-[#6b647a] hover:text-[#1a1625]"
                    }`}
                  >
                    {lvl === "ALL" ? "सभी स्तर" : lvl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[#e7dff2] bg-[#f6f2fb] p-0.5">
                {(
                  ["all", "new", "learning", "recognising", "mastered"] as const
                ).map((st) => {
                  const isActive = statusFilter === st;
                  const activeClass =
                    st === "mastered"
                      ? "bg-green-600 text-white"
                      : st === "learning"
                        ? "bg-red-600 text-white"
                        : "bg-[#6D28D9] text-white";

                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        playSound("tap", state.soundEnabled);
                        setStatusFilter(st);
                        setCurrentPage(1);
                        setFocusIdx(0);
                        setFocusDone(false);
                      }}
                      className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                        isActive
                          ? activeClass
                          : "text-[#6b647a] hover:text-[#1a1625]"
                      }`}
                    >
                      {st === "all" ? "सभी स्थिति" : STATUS_LABELS_HI[st]}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setImportFeedback(null);
                  setModalOpen(true);
                }}
                className="lux-btn border border-[#6D28D9]/30 bg-[#f6f2fb] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#ede9fe]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>नया शब्द / CSV जोड़ें</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STEP 1: PICK TOPIC (28 CATEGORIES) */}
      {!selectedCategoryId && !hasActiveSearchOrFilter ? (
        <section className="space-y-3">
          <div className="lux-panel flex flex-wrap items-center justify-between gap-2 bg-[#f6f2fb]/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#6D28D9] text-xs font-bold text-white">
                1
              </span>
              <div>
                <h2 className="font-devanagari text-sm font-bold text-[#1a1625] sm:text-base">
                  चरण 1: विषय चुनें
                </h2>
                <p className="font-devanagari text-xs text-[#6b647a]">
                  नीचे से किसी एक विषय पर टैप करें — 1-शब्द कार्ड तुरंत खुल जाएगा।
                </p>
              </div>
            </div>
            <span className="rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1 text-xs font-semibold text-[#4C1D95]">
              {categories.length} विषय · {totalEntriesCount.toLocaleString("en-IN")} EN +{" "}
              {totalEntriesCount.toLocaleString("en-IN")} DE
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const knownPool =
                categoryCache[cat.id] ??
                VOCAB_ENTRIES.filter((e) => e.categoryId === cat.id);
              const masteredInCat = knownPool.filter(
                (e) => state.vocabProgress[e.id]?.status === "mastered"
              ).length;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className="lux-panel group flex items-center justify-between gap-3 p-3.5 text-left transition hover:border-[#6D28D9]/50 hover:bg-[#faf7fd]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e7dff2] bg-[#f6f2fb] text-lg">
                      {cat.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="font-devanagari truncate text-sm font-bold text-[#1a1625] group-hover:text-[#4C1D95]">
                        {cat.nameHi}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6b647a]">
                        <span className="font-semibold text-[#6D28D9]">
                          {cat.count.toLocaleString("en-IN")} शब्द
                        </span>
                        <span>·</span>
                        <span>स्तर {cat.cefrFocus}</span>
                        {masteredInCat > 0 && (
                          <span className="rounded bg-green-50 px-1.5 py-0.5 font-semibold text-green-700">
                            {masteredInCat} याद
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#6b647a] transition group-hover:translate-x-0.5 group-hover:text-[#6D28D9]" />
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        /* STEP 2: 1-WORD FOCUS FLOW OR PAGINATED LIST */
        <section className="space-y-3">
          {/* Step 2 Header Bar */}
          <div className="lux-panel flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setSelectedCategoryId(null);
                  setSearchQuery("");
                  setCefrFilter("ALL");
                  setStatusFilter("all");
                  setFocusIdx(0);
                  setFocusDone(false);
                }}
                className="lux-btn border border-[#e7dff2] bg-[#FAF9FC] px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>सभी विषय</span>
              </button>

              {activeCategoryMeta ? (
                <div className="flex items-center gap-2">
                  <span className="text-base">{activeCategoryMeta.icon}</span>
                  <div>
                    <p className="font-devanagari text-sm font-bold text-[#1a1625]">
                      {activeCategoryMeta.nameHi}
                    </p>
                    <p className="text-[11px] text-[#6b647a]">
                      कुल {activeCategoryMeta.count.toLocaleString("en-IN")} शब्द ·{" "}
                      {filteredEntries.length.toLocaleString("en-IN")} अभी दिख रहे हैं
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-devanagari text-sm font-bold text-[#1a1625]">
                    खोज परिणाम
                  </p>
                  <p className="text-[11px] text-[#6b647a]">
                    {filteredEntries.length.toLocaleString("en-IN")} शब्द मिले
                  </p>
                </div>
              )}
            </div>

            {/* Focus vs Paginated List Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-[#e7dff2] bg-[#f6f2fb] p-1">
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setViewMode("focus");
                }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "focus"
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#6b647a] hover:text-[#1a1625]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>1-शब्द कार्ड</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setViewMode("list");
                }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "list"
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#6b647a] hover:text-[#1a1625]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>पूरी सूची देखें (पेज वार)</span>
              </button>
            </div>
          </div>

          {loadingCategoryId && (
            <div className="lux-panel flex items-center justify-center gap-2 p-6 text-sm font-semibold text-[#4C1D95]">
              <Sparkles className="h-4 w-4 animate-pulse text-[#6D28D9]" />
              <span className="font-devanagari">
                इस विषय के शब्द लोड हो रहे हैं...
              </span>
            </div>
          )}

          {!loadingCategoryId && filteredEntries.length === 0 ? (
            <div className="lux-panel p-8 text-center">
              <p className="font-devanagari text-sm font-bold text-[#1a1625]">
                इस फ़िल्टर के अनुसार कोई शब्द नहीं मिला।
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCefrFilter("ALL");
                  setStatusFilter("all");
                }}
                className="lux-btn mt-3 bg-[#6D28D9] px-3.5 py-1.5 text-xs text-white hover:bg-[#4C1D95]"
              >
                फ़िल्टर हटाएँ
              </button>
            </div>
          ) : viewMode === "focus" ? (
            /* 1-WORD FOCUS FLOW */
            focusDone ? (
              <div className="lux-panel mx-auto max-w-xl p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-green-600" />
                <h3 className="font-devanagari mt-3 text-lg font-bold text-[#1a1625]">
                  शाबाश! इस सूची के सभी शब्द पूरे हो गए!
                </h3>
                <p className="font-devanagari mt-1 text-xs text-[#6b647a]">
                  आप इन्हें फिर से दोहरा सकते हैं या कोई नया विषय चुन सकते हैं।
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setFocusIdx(0);
                      setFocusDone(false);
                    }}
                    className="lux-btn border border-[#e7dff2] bg-[#f6f2fb] px-4 py-2 text-xs text-[#4C1D95] hover:bg-[#ede9fe]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>फिर से शुरू करें</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setSelectedCategoryId(null);
                      setFocusIdx(0);
                      setFocusDone(false);
                    }}
                    className="lux-btn bg-[#6D28D9] px-4 py-2 text-xs text-white hover:bg-[#4C1D95]"
                  >
                    <span>दूसरा विषय चुनें</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : focusEntry ? (
              <div className="mx-auto max-w-2xl space-y-3">
                <div className="lux-panel overflow-hidden">
                  {/* Top Card Meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[#6D28D9] px-2 py-0.5 text-[11px] font-bold text-white">
                        चरण 2
                      </span>
                      <CefrPill level={focusEntry.cefr} />
                      <span className="rounded border border-[#e7dff2] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4C1D95]">
                        {POS_LABELS_HI[focusEntry.partOfSpeech]}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                          statusPillStyle[
                            state.vocabProgress[focusEntry.id]?.status ?? "new"
                          ]
                        }`}
                      >
                        {
                          STATUS_LABELS_HI[
                            state.vocabProgress[focusEntry.id]?.status ?? "new"
                          ]
                        }
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#6b647a]">
                        शब्द {safeFocusIdx + 1} / {filteredEntries.length}
                      </span>
                      <BookmarkToggleButton
                        id={focusEntry.id}
                        type="vocab"
                        title={`${focusEntry.hindi} — ${focusEntry.en.word} / ${focusEntry.de.word}`}
                        subtitle={`स्तर ${focusEntry.cefr}`}
                        href="/vocabulary"
                        compact
                      />
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-1 w-full bg-[#ede9fe]">
                    <div
                      className="h-full bg-[#6D28D9] transition-all duration-300"
                      style={{
                        width: `${Math.round(((safeFocusIdx + 1) / filteredEntries.length) * 100)}%`,
                      }}
                    />
                  </div>

                  {/* Hindi Meaning */}
                  <div className="border-b border-[#e7dff2] bg-[#FAF9FC] px-4 py-5 text-center">
                    <p className="font-devanagari text-[11px] font-bold text-[#6D28D9]">
                      हिंदी अर्थ
                    </p>
                    <h3 className="font-devanagari mt-1 text-2xl font-bold text-[#1a1625] sm:text-3xl">
                      {focusEntry.hindi}
                    </h3>
                  </div>

                  {/* EN & DE Side-by-Side Details */}
                  <div
                    className={`grid divide-y divide-[#e7dff2] ${
                      showEn && showDe
                        ? "sm:grid-cols-2 sm:divide-x sm:divide-y-0"
                        : "grid-cols-1"
                    }`}
                  >
                    {showEn && (
                      <div className="space-y-2 p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                          English (अंग्रेज़ी)
                        </p>
                        <p className="text-lg font-bold text-[#1a1625]">
                          {focusEntry.en.word}
                        </p>
                        <PronunciationChip
                          pronHi={focusEntry.en.pronHi}
                          language="en"
                          size="sm"
                        />
                        <div className="rounded-lg border border-[#e7dff2] bg-[#FAF9FC] p-2.5 text-xs">
                          <p className="font-semibold text-[#1a1625]">
                            {focusEntry.en.example}
                          </p>
                          {focusEntry.en.examplePronHi && (
                            <p className="font-devanagari mt-0.5 text-[#4C1D95]">
                              उच्.: {focusEntry.en.examplePronHi}
                            </p>
                          )}
                          <p className="font-devanagari mt-1 text-[#6b647a]">
                            {focusEntry.en.exampleHi}
                          </p>
                        </div>
                      </div>
                    )}

                    {showDe && (
                      <div className="space-y-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4C1D95]">
                            Deutsch (जर्मन)
                          </p>
                          {focusEntry.de.article && (
                            <GenderBadge article={focusEntry.de.article} />
                          )}
                        </div>
                        <p className="text-lg font-bold text-[#1a1625]">
                          {focusEntry.de.article &&
                          focusEntry.de.article !== "plural"
                            ? `${focusEntry.de.article} `
                            : ""}
                          {focusEntry.de.word}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <PronunciationChip
                            pronHi={focusEntry.de.pronHi}
                            language="de"
                            size="sm"
                          />
                          {(focusEntry.de.plural ||
                            focusEntry.de.conjugationHint) && (
                            <span className="rounded bg-[#f6f2fb] px-2 py-0.5 text-[11px] font-semibold text-[#4C1D95]">
                              {focusEntry.de.plural
                                ? `बहुवचन: ${focusEntry.de.plural}`
                                : focusEntry.de.conjugationHint}
                            </span>
                          )}
                        </div>
                        <div className="rounded-lg border border-[#e7dff2] bg-[#FAF9FC] p-2.5 text-xs">
                          <p className="font-semibold text-[#1a1625]">
                            {focusEntry.de.example}
                          </p>
                          {focusEntry.de.examplePronHi && (
                            <p className="font-devanagari mt-0.5 text-[#4C1D95]">
                              उच्.: {focusEntry.de.examplePronHi}
                            </p>
                          )}
                          <p className="font-devanagari mt-1 text-[#6b647a]">
                            {focusEntry.de.exampleHi}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2 Simple Hindi Decision Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 border-t border-[#e7dff2] bg-[#FAF9FC] p-3.5">
                    <button
                      type="button"
                      onClick={() => handleFocusDecision("again")}
                      className="lux-btn min-h-[44px] border border-[#e7dff2] bg-white px-3 py-2 text-xs text-[#4C1D95] hover:bg-[#f6f2fb] sm:text-sm"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>बाद में दोहराएँ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFocusDecision("good")}
                      className="lux-btn min-h-[44px] bg-green-600 px-3 py-2 text-xs text-white hover:bg-green-700 sm:text-sm"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>याद हो गया ✓</span>
                    </button>
                  </div>
                </div>

                {/* Subtle Manual Prev / Next */}
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    disabled={safeFocusIdx === 0}
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setFocusIdx((i) => Math.max(0, i - 1));
                    }}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>पिछला शब्द</span>
                  </button>
                  <button
                    type="button"
                    disabled={safeFocusIdx + 1 >= filteredEntries.length}
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setFocusIdx((i) =>
                        Math.min(filteredEntries.length - 1, i + 1)
                      );
                    }}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
                  >
                    <span>अगला शब्द</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : null
          ) : (
            /* PAGINATED FULL LIST (20 WORDS PER PAGE) */
            <section className="lux-panel overflow-hidden">
              <div className="hidden border-b border-[#e7dff2] bg-[#f6f2fb]/75 px-3 py-2 text-[11px] font-bold text-[#4C1D95] md:grid md:grid-cols-12 md:gap-3">
                <div className="col-span-3">हिंदी · स्थिति</div>
                {showEn && (
                  <div className={showDe ? "col-span-3" : "col-span-7"}>
                    English + उच्चारण
                  </div>
                )}
                {showDe && (
                  <div className={showEn ? "col-span-4" : "col-span-7"}>
                    Deutsch + लिंग + उच्चारण
                  </div>
                )}
                <div className="col-span-2 text-right">विवरण</div>
              </div>

              <div className="divide-y divide-[#e7dff2]">
                {paginatedEntries.map((entry) => {
                  const expanded = expandedId === entry.id;
                  const currentStatus: VocabStatus =
                    state.vocabProgress[entry.id]?.status ?? "new";

                  return (
                    <div key={entry.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          playSound("flip", state.soundEnabled);
                          setExpandedId(expanded ? null : entry.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            playSound("flip", state.soundEnabled);
                            setExpandedId(expanded ? null : entry.id);
                          }
                        }}
                        className={`lux-row cursor-pointer px-3 py-2.5 ${
                          expanded ? "bg-[#f6f2fb]/60" : ""
                        }`}
                      >
                        <div className="flex flex-col gap-2 md:grid md:grid-cols-12 md:items-center md:gap-3">
                          <div className="flex items-start justify-between gap-2 md:col-span-3 md:block">
                            <div className="min-w-0">
                              <p className="font-devanagari text-sm font-bold text-[#1a1625] sm:text-[15px]">
                                {entry.hindi}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                <CefrPill level={entry.cefr} />
                                <span className="rounded border border-[#e7dff2] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#6b647a]">
                                  {POS_LABELS_HI[entry.partOfSpeech]}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusPillStyle[currentStatus]}`}
                                >
                                  {STATUS_LABELS_HI[currentStatus]}
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5 md:hidden">
                              <BookmarkToggleButton
                                id={entry.id}
                                type="vocab"
                                title={`${entry.hindi} — ${entry.en.word} / ${entry.de.word}`}
                                subtitle={`स्तर ${entry.cefr}`}
                                href="/vocabulary"
                                compact
                              />
                              {expanded ? (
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
                                  showDe ? "md:col-span-3" : "md:col-span-7"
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
                                    {entry.de.article &&
                                    entry.de.article !== "plural"
                                      ? `${entry.de.article} `
                                      : ""}
                                    {entry.de.word}
                                  </p>
                                  {entry.de.article && (
                                    <GenderBadge article={entry.de.article} />
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2">
                                  <p className="font-devanagari text-xs font-medium text-[#4C1D95]">
                                    {entry.de.pronHi}
                                  </p>
                                  {(entry.de.plural ||
                                    entry.de.conjugationHint) && (
                                    <span className="text-[11px] text-[#6b647a]">
                                      ·{" "}
                                      {entry.de.plural
                                        ? `बहुवचन: ${entry.de.plural}`
                                        : entry.de.conjugationHint}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="hidden items-center justify-end gap-1.5 md:col-span-2 md:flex">
                            <BookmarkToggleButton
                              id={entry.id}
                              type="vocab"
                              title={`${entry.hindi} — ${entry.en.word} / ${entry.de.word}`}
                              subtitle={`स्तर ${entry.cefr}`}
                              href="/vocabulary"
                              compact
                            />
                            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#6D28D9]">
                              {expanded ? "छुपाएँ" : "उदाहरण"}
                              {expanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {expanded && (
                        <div className="border-t border-[#e7dff2] bg-[#f6f2fb]/70 px-3 py-2.5 text-xs sm:px-4">
                          <div
                            className={`grid gap-2.5 ${
                              showEn && showDe
                                ? "md:grid-cols-2"
                                : "grid-cols-1"
                            }`}
                          >
                            {showEn && (
                              <div className="rounded-lg border border-[#e7dff2] bg-white p-2.5">
                                <p className="text-[11px] font-bold text-[#6D28D9]">
                                  अंग्रेज़ी उदाहरण
                                </p>
                                <p className="mt-1 text-sm font-semibold text-[#1a1625]">
                                  {entry.en.example}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                  {entry.en.examplePronHi && (
                                    <PronunciationChip
                                      pronHi={entry.en.examplePronHi}
                                      language="en"
                                      size="sm"
                                    />
                                  )}
                                  <span className="font-devanagari text-[#6b647a]">
                                    {entry.en.exampleHi}
                                  </span>
                                </div>
                              </div>
                            )}

                            {showDe && (
                              <div className="rounded-lg border border-[#e7dff2] bg-white p-2.5">
                                <p className="text-[11px] font-bold text-[#4C1D95]">
                                  जर्मन उदाहरण
                                </p>
                                <p className="mt-1 text-sm font-semibold text-[#1a1625]">
                                  {entry.de.example}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                  {entry.de.examplePronHi && (
                                    <PronunciationChip
                                      pronHi={entry.de.examplePronHi}
                                      language="de"
                                      size="sm"
                                    />
                                  )}
                                  <span className="font-devanagari text-[#6b647a]">
                                    {entry.de.exampleHi}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                            <span className="font-devanagari text-[11px] font-bold text-[#6b647a]">
                              स्थिति चुनें:
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleQuickRate(e, entry.id, "again")
                                }
                                className={`lux-btn border px-2.5 py-1 text-xs ${
                                  currentStatus === "learning"
                                    ? "border-red-600 bg-red-600 text-white"
                                    : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                                }`}
                              >
                                सीख रहे हैं
                              </button>
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleQuickRate(e, entry.id, "hard")
                                }
                                className={`lux-btn border px-2.5 py-1 text-xs ${
                                  currentStatus === "recognising"
                                    ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                                    : "border-[#e7dff2] bg-white text-[#4C1D95] hover:bg-[#EDE9FE]"
                                }`}
                              >
                                पहचानते हैं
                              </button>
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleQuickRate(e, entry.id, "easy")
                                }
                                className={`lux-btn border px-2.5 py-1 text-xs ${
                                  currentStatus === "mastered"
                                    ? "border-green-600 bg-green-600 text-white"
                                    : "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                                }`}
                              >
                                पक्का याद
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pagination Footer (20 per page) */}
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] bg-[#FAF9FC] px-4 py-2.5 text-xs">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setCurrentPage((p) => Math.max(1, p - 1));
                      setExpandedId(null);
                    }}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>पिछला पेज</span>
                  </button>

                  <span className="font-devanagari font-semibold text-[#4C1D95]">
                    पेज {safePage} / {totalPages} (कुल{" "}
                    {filteredEntries.length.toLocaleString("en-IN")} शब्द)
                  </span>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      setExpandedId(null);
                    }}
                    className="lux-btn border border-[#e7dff2] bg-white px-3 py-1.5 text-xs text-[#4C1D95] hover:bg-[#f6f2fb]"
                  >
                    <span>अगला पेज</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </section>
          )}
        </section>
      )}

      {/* Custom Word Add / Import Modal (100% Hindi) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1625]/50 p-3 backdrop-blur-xs">
          <div className="lux-panel max-h-[90vh] w-full max-w-lg overflow-y-auto p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#e7dff2] pb-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#6D28D9]" />
                <h2 className="font-devanagari text-base font-bold text-[#1a1625]">
                  अपना शब्द जोड़ें या इम्पोर्ट करें
                </h2>
              </div>
              <button
                type="button"
                aria-label="बंद करें"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#6b647a] hover:bg-[#f6f2fb] hover:text-[#1a1625]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex gap-1 rounded-lg border border-[#e7dff2] bg-[#f6f2fb] p-1">
              <button
                type="button"
                onClick={() => {
                  setImportTab("single");
                  setImportFeedback(null);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  importTab === "single"
                    ? "bg-white text-[#1a1625] shadow-2xs"
                    : "text-[#6b647a]"
                }`}
              >
                + एक शब्द जोड़ें
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportTab("bulk");
                  setImportFeedback(null);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  importTab === "bulk"
                    ? "bg-white text-[#1a1625] shadow-2xs"
                    : "text-[#6b647a]"
                }`}
              >
                <Upload className="mr-1 inline h-3.5 w-3.5" />
                बल्क JSON / CSV
              </button>
            </div>

            {importFeedback && (
              <div
                className={`mt-2.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  importFeedback.type === "success"
                    ? "border-green-200 bg-green-50 text-green-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {importFeedback.text}
              </div>
            )}

            {importTab === "single" ? (
              <form onSubmit={handleAddSingleWord} className="mt-3 space-y-2.5">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1a1625]">
                      हिंदी अर्थ *
                    </label>
                    <input
                      type="text"
                      value={singleHindi}
                      onChange={(e) => setSingleHindi(e.target.value)}
                      placeholder="जैसे: पानी"
                      className="w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-2.5 py-1.5 text-sm outline-none focus:border-[#6D28D9] focus:bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1a1625]">
                        विषय
                      </label>
                      <select
                        value={singleCategory}
                        onChange={(e) => setSingleCategory(e.target.value)}
                        className="w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-2 py-1.5 text-xs outline-none focus:border-[#6D28D9] focus:bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameHi}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1a1625]">
                        स्तर (CEFR)
                      </label>
                      <select
                        value={singleCefr}
                        onChange={(e) =>
                          setSingleCefr(e.target.value as CEFRLevel)
                        }
                        className="w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] px-2 py-1.5 text-xs outline-none focus:border-[#6D28D9] focus:bg-white"
                      >
                        <option value="A1">A1</option>
                        <option value="A2">A2</option>
                        <option value="B1">B1</option>
                        <option value="B2">B2</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid gap-2.5 rounded-lg border border-[#e7dff2] bg-[#f6f2fb]/60 p-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#4C1D95]">
                      अंग्रेज़ी शब्द *
                    </label>
                    <input
                      type="text"
                      value={singleEn}
                      onChange={(e) => setSingleEn(e.target.value)}
                      placeholder="जैसे: Water"
                      className="w-full rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#6D28D9]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#4C1D95]">
                      अंग्रेज़ी उच्चारण (हिंदी में)
                    </label>
                    <input
                      type="text"
                      value={singleEnPron}
                      onChange={(e) => setSingleEnPron(e.target.value)}
                      placeholder="जैसे: वॉटर"
                      className="w-full rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#6D28D9]"
                    />
                  </div>
                </div>

                <div className="grid gap-2.5 rounded-lg border border-[#e7dff2] bg-[#f6f2fb]/60 p-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#4C1D95]">
                      जर्मन लिंग
                    </label>
                    <select
                      value={singleDeArticle ?? "none"}
                      onChange={(e) => {
                        const v = e.target.value;
                        setSingleDeArticle(
                          v === "none" ? null : (v as GermanGender)
                        );
                      }}
                      className="w-full rounded-lg border border-[#e7dff2] bg-white px-2 py-1.5 text-sm outline-none focus:border-[#6D28D9]"
                    >
                      <option value="der">der (पुल्लिंग)</option>
                      <option value="die">die (स्त्रीलिंग)</option>
                      <option value="das">das (नपुंसकलिंग)</option>
                      <option value="plural">plural (बहुवचन)</option>
                      <option value="none">कोई नहीं / क्रिया</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#4C1D95]">
                      जर्मन शब्द *
                    </label>
                    <input
                      type="text"
                      value={singleDe}
                      onChange={(e) => setSingleDe(e.target.value)}
                      placeholder="जैसे: Wasser"
                      className="w-full rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#6D28D9]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#4C1D95]">
                      जर्मन उच्चारण (हिंदी में)
                    </label>
                    <input
                      type="text"
                      value={singleDePron}
                      onChange={(e) => setSingleDePron(e.target.value)}
                      placeholder="जैसे: वासर"
                      className="w-full rounded-lg border border-[#e7dff2] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#6D28D9]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="lux-btn w-full bg-[#6D28D9] py-2 text-sm text-white hover:bg-[#4C1D95]"
                >
                  शब्द सूची में सेव करें
                </button>
              </form>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="font-devanagari text-xs text-[#6b647a]">
                  CSV पंक्तियाँ (
                  <code className="rounded bg-[#f6f2fb] px-1 text-[#4C1D95]">
                    hindi,enWord,enPronHi,deWord,der/die/das,dePronHi
                  </code>
                  ) या JSON सूची पेस्ट करें।
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setBulkText(
                      `चाय,Tea,टी,Tee,der,टे\nकिताब,Book,बुक,Buch,das,बूख़`
                    )
                  }
                  className="text-xs font-semibold text-[#6D28D9] hover:underline"
                >
                  नमूना CSV भरें
                </button>
                <textarea
                  rows={5}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="चाय,Tea,टी,Tee,der,टे"
                  className="w-full rounded-lg border border-[#e7dff2] bg-[#FAF9FC] p-2.5 font-mono text-xs outline-none focus:border-[#6D28D9] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="lux-btn w-full bg-[#6D28D9] py-2 text-sm text-white hover:bg-[#4C1D95]"
                >
                  सभी शब्द सेव करें
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
