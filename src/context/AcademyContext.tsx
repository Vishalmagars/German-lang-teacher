"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { calculateNextReview } from "@/lib/fsrs";
import {
  createDefaultState,
  getTodayKey,
  loadProgressState,
  mergeWithDefaultState,
  saveProgressState,
} from "@/lib/storage";
import type {
  BookmarkItem,
  CEFRLevel,
  ChapterProgressRecord,
  DailyActivityRecord,
  DailyTarget,
  ExplanationMode,
  FlashcardRating,
  MistakeItem,
  StudyMode,
  UserProgressState,
  VocabEntry,
  VocabReviewRecord,
} from "@/types/academy";

export interface AcademyContextValue {
  state: UserProgressState;
  hydrated: boolean;
  setStudyMode: (mode: StudyMode) => void;
  setExplanationMode: (mode: ExplanationMode) => void;
  setFadeHindiByLevel: (fade: boolean) => void;
  toggleSound: () => void;
  setDailyTarget: (target: DailyTarget) => void;
  setLearnerName: (name: string) => void;
  recordVocabReview: (vocabId: string, rating: FlashcardRating) => void;
  recordChapterResult: (
    chapterId: string,
    score: number,
    total: number
  ) => void;
  addMistake: (
    mistake: Omit<MistakeItem, "id" | "count" | "addedAt" | "resolved">
  ) => void;
  resolveMistake: (id: string, resolved?: boolean) => void;
  toggleBookmark: (item: Omit<BookmarkItem, "savedAt">) => void;
  isBookmarked: (id: string) => boolean;
  savePersonalNote: (key: string, note: string) => void;
  importCustomVocab: (entries: VocabEntry[]) => number;
  recordStudyMinutes: (minutes: number) => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => { ok: boolean; error?: string };
  resetAllProgress: () => void;
}

const AcademyContext = createContext<AcademyContextValue | null>(null);

function getYesterdayKey(now = new Date()): string {
  const prev = new Date(now);
  prev.setDate(prev.getDate() - 1);
  return getTodayKey(prev);
}

function createEmptyDailyActivity(): DailyActivityRecord {
  return {
    wordsLearned: 0,
    exercisesDone: 0,
    correctAnswers: 0,
    lessonsCompleted: 0,
    minutesActive: 0,
  };
}

function computeStreakAndActivity(
  prev: UserProgressState,
  delta: Partial<DailyActivityRecord>,
  now = new Date()
): {
  streakDays: number;
  lastActiveDate: string;
  activityByDate: Record<string, DailyActivityRecord>;
} {
  const today = getTodayKey(now);
  const yesterday = getYesterdayKey(now);
  const hasAnyPriorActivity = Object.keys(prev.activityByDate).length > 0;

  let nextStreak = prev.streakDays;
  if (prev.lastActiveDate !== today) {
    if (prev.lastActiveDate === yesterday || !hasAnyPriorActivity) {
      nextStreak = prev.lastActiveDate === yesterday ? prev.streakDays + 1 : 1;
    } else {
      nextStreak = 1;
    }
  }

  const currentToday =
    prev.activityByDate[today] ?? createEmptyDailyActivity();

  const updatedToday: DailyActivityRecord = {
    wordsLearned: currentToday.wordsLearned + (delta.wordsLearned ?? 0),
    exercisesDone: currentToday.exercisesDone + (delta.exercisesDone ?? 0),
    correctAnswers: currentToday.correctAnswers + (delta.correctAnswers ?? 0),
    lessonsCompleted:
      currentToday.lessonsCompleted + (delta.lessonsCompleted ?? 0),
    minutesActive: currentToday.minutesActive + (delta.minutesActive ?? 0),
  };

  return {
    streakDays: Math.max(1, nextStreak),
    lastActiveDate: today,
    activityByDate: {
      ...prev.activityByDate,
      [today]: updatedToday,
    },
  };
}

function estimateCefrLevels(
  vocabProgress: Record<string, VocabReviewRecord>,
  chapterProgress: Record<string, ChapterProgressRecord>
): { enCefrEstimate: CEFRLevel; deCefrEstimate: CEFRLevel } {
  let mastered = 0;
  let recognising = 0;
  let learning = 0;

  for (const record of Object.values(vocabProgress)) {
    if (record.status === "mastered") mastered += 1;
    else if (record.status === "recognising") recognising += 1;
    else if (record.status === "learning") learning += 1;
  }

  let enChapters = 0;
  let deChapters = 0;
  let sharedChapters = 0;

  for (const [id, ch] of Object.entries(chapterProgress)) {
    if (!ch.completed) continue;
    const lower = id.toLowerCase();
    if (lower.endsWith("-en") || lower.includes("_en_")) {
      enChapters += 1;
    } else if (lower.endsWith("-de") || lower.includes("_de_")) {
      deChapters += 1;
    } else {
      sharedChapters += 1;
    }
  }

  const baseVocabScore = mastered * 3 + recognising * 1.5 + learning * 0.5;
  const enPoints = baseVocabScore + (enChapters + sharedChapters) * 8;
  const dePoints = baseVocabScore + (deChapters + sharedChapters) * 8;

  const toLevel = (pts: number): CEFRLevel => {
    if (pts >= 220) return "B2";
    if (pts >= 110) return "B1";
    if (pts >= 36) return "A2";
    return "A1";
  };

  return {
    enCefrEstimate: toLevel(enPoints),
    deCefrEstimate: toLevel(dePoints),
  };
}

export function AcademyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<UserProgressState>(() =>
    createDefaultState()
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loaded = loadProgressState();
      const today = getTodayKey();
      const yesterday = getYesterdayKey();
      const hasActivity = Object.keys(loaded.activityByDate).length > 0;

      let normalized = loaded;
      if (
        hasActivity &&
        loaded.lastActiveDate !== today &&
        loaded.lastActiveDate !== yesterday
      ) {
        normalized = {
          ...loaded,
          streakDays: 1,
        };
      }

      setState(normalized);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveProgressState(state);
  }, [state, hydrated]);

  const setStudyMode = useCallback((mode: StudyMode) => {
    setState((prev) => ({ ...prev, studyMode: mode }));
  }, []);

  const setExplanationMode = useCallback((mode: ExplanationMode) => {
    setState((prev) => ({ ...prev, explanationMode: mode }));
  }, []);

  const setFadeHindiByLevel = useCallback((fade: boolean) => {
    setState((prev) => ({ ...prev, fadeHindiByLevel: fade }));
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const setDailyTarget = useCallback((target: DailyTarget) => {
    setState((prev) => ({ ...prev, dailyTarget: target }));
  }, []);

  const setLearnerName = useCallback((name: string) => {
    const trimmed = name.trim();
    setState((prev) => ({
      ...prev,
      learnerName: trimmed || "Vishal",
    }));
  }, []);

  const recordVocabReview = useCallback(
    (vocabId: string, rating: FlashcardRating) => {
      setState((prev) => {
        const previousRecord = prev.vocabProgress[vocabId];
        const nextRecord = calculateNextReview(previousRecord, rating);
        const isFirstLearn = !previousRecord || previousRecord.status === "new";
        const isCorrect = rating !== "again";

        const nextVocabProgress = {
          ...prev.vocabProgress,
          [vocabId]: nextRecord,
        };

        const activityUpdate = computeStreakAndActivity(prev, {
          wordsLearned: isFirstLearn ? 1 : 0,
          exercisesDone: 1,
          correctAnswers: isCorrect ? 1 : 0,
        });

        const cefr = estimateCefrLevels(
          nextVocabProgress,
          prev.chapterProgress
        );

        return {
          ...prev,
          ...activityUpdate,
          ...cefr,
          vocabProgress: nextVocabProgress,
        };
      });
    },
    []
  );

  const recordChapterResult = useCallback(
    (chapterId: string, score: number, total: number) => {
      const safeTotal = Math.max(1, total);
      const pct = Math.round((score / safeTotal) * 100);
      const passed = pct >= 60;

      setState((prev) => {
        const prevChapter = prev.chapterProgress[chapterId];
        const wasAlreadyCompleted = Boolean(prevChapter?.completed);
        const nextCompleted = wasAlreadyCompleted || passed;

        const nextChapterProgress: Record<string, ChapterProgressRecord> = {
          ...prev.chapterProgress,
          [chapterId]: {
            completed: nextCompleted,
            bestScore: Math.max(prevChapter?.bestScore ?? 0, pct),
            attempts: (prevChapter?.attempts ?? 0) + 1,
            lastAttemptAt: new Date().toISOString(),
          },
        };

        const activityUpdate = computeStreakAndActivity(prev, {
          exercisesDone: safeTotal,
          correctAnswers: Math.max(0, Math.min(safeTotal, score)),
          lessonsCompleted: !wasAlreadyCompleted && nextCompleted ? 1 : 0,
        });

        const cefr = estimateCefrLevels(
          prev.vocabProgress,
          nextChapterProgress
        );

        return {
          ...prev,
          ...activityUpdate,
          ...cefr,
          chapterProgress: nextChapterProgress,
        };
      });
    },
    []
  );

  const addMistake = useCallback(
    (mistake: Omit<MistakeItem, "id" | "count" | "addedAt" | "resolved">) => {
      setState((prev) => {
        const normalizedWrong = mistake.wrong.trim().toLowerCase();
        const existingIdx = prev.mistakeNotebook.findIndex(
          (m) =>
            m.language === mistake.language &&
            m.wrong.trim().toLowerCase() === normalizedWrong &&
            m.correct.trim().toLowerCase() ===
              mistake.correct.trim().toLowerCase()
        );

        if (existingIdx >= 0) {
          const updated = [...prev.mistakeNotebook];
          const existing = updated[existingIdx];
          updated[existingIdx] = {
            ...existing,
            count: existing.count + 1,
            resolved: false,
            addedAt: new Date().toISOString(),
          };
          return { ...prev, mistakeNotebook: updated };
        }

        const newItem: MistakeItem = {
          ...mistake,
          id: `mistake-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          count: 1,
          addedAt: new Date().toISOString(),
          resolved: false,
        };

        return {
          ...prev,
          mistakeNotebook: [newItem, ...prev.mistakeNotebook],
        };
      });
    },
    []
  );

  const resolveMistake = useCallback((id: string, resolved = true) => {
    setState((prev) => ({
      ...prev,
      mistakeNotebook: prev.mistakeNotebook.map((m) =>
        m.id === id ? { ...m, resolved } : m
      ),
    }));
  }, []);

  const toggleBookmark = useCallback(
    (item: Omit<BookmarkItem, "savedAt">) => {
      setState((prev) => {
        const exists = prev.bookmarks.some((b) => b.id === item.id);
        if (exists) {
          return {
            ...prev,
            bookmarks: prev.bookmarks.filter((b) => b.id !== item.id),
          };
        }
        const nextBookmark: BookmarkItem = {
          ...item,
          savedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          bookmarks: [nextBookmark, ...prev.bookmarks],
        };
      });
    },
    []
  );

  const isBookmarked = useCallback(
    (id: string) => state.bookmarks.some((b) => b.id === id),
    [state.bookmarks]
  );

  const savePersonalNote = useCallback((key: string, note: string) => {
    setState((prev) => {
      const nextNotes = { ...prev.personalNotes };
      if (!note.trim()) {
        delete nextNotes[key];
      } else {
        nextNotes[key] = note;
      }
      return {
        ...prev,
        personalNotes: nextNotes,
      };
    });
  }, []);

  const importCustomVocab = useCallback((entries: VocabEntry[]): number => {
    if (!Array.isArray(entries) || entries.length === 0) return 0;

    let addedCount = 0;
    setState((prev) => {
      const existingIds = new Set(prev.customVocab.map((v) => v.id));
      const newEntries: VocabEntry[] = [];

      for (const entry of entries) {
        if (!entry || !entry.id || existingIds.has(entry.id)) continue;
        existingIds.add(entry.id);
        newEntries.push(entry);
      }

      addedCount = newEntries.length;
      if (addedCount === 0) return prev;

      return {
        ...prev,
        customVocab: [...newEntries, ...prev.customVocab],
      };
    });

    return addedCount;
  }, []);

  const recordStudyMinutes = useCallback((minutes: number) => {
    if (minutes <= 0) return;
    setState((prev) => ({
      ...prev,
      ...computeStreakAndActivity(prev, {
        minutesActive: Math.round(minutes),
      }),
    }));
  }, []);

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importBackupJson = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<UserProgressState>;
        if (!parsed || typeof parsed !== "object") {
          return { ok: false, error: "Invalid JSON backup structure." };
        }
        const merged = mergeWithDefaultState(parsed);
        setState(merged);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "Could not parse JSON. Please check your backup file.",
        };
      }
    },
    []
  );

  const resetAllProgress = useCallback(() => {
    const fresh = createDefaultState();
    setState(fresh);
    saveProgressState(fresh);
  }, []);

  const value = useMemo<AcademyContextValue>(
    () => ({
      state,
      hydrated,
      setStudyMode,
      setExplanationMode,
      setFadeHindiByLevel,
      toggleSound,
      setDailyTarget,
      setLearnerName,
      recordVocabReview,
      recordChapterResult,
      addMistake,
      resolveMistake,
      toggleBookmark,
      isBookmarked,
      savePersonalNote,
      importCustomVocab,
      recordStudyMinutes,
      exportBackupJson,
      importBackupJson,
      resetAllProgress,
    }),
    [
      state,
      hydrated,
      setStudyMode,
      setExplanationMode,
      setFadeHindiByLevel,
      toggleSound,
      setDailyTarget,
      setLearnerName,
      recordVocabReview,
      recordChapterResult,
      addMistake,
      resolveMistake,
      toggleBookmark,
      isBookmarked,
      savePersonalNote,
      importCustomVocab,
      recordStudyMinutes,
      exportBackupJson,
      importBackupJson,
      resetAllProgress,
    ]
  );

  return (
    <AcademyContext.Provider value={value}>{children}</AcademyContext.Provider>
  );
}

export function useAcademy(): AcademyContextValue {
  const ctx = useContext(AcademyContext);
  if (!ctx) {
    throw new Error("useAcademy must be used inside an AcademyProvider");
  }
  return ctx;
}
