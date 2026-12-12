import type { UserProgressState } from "@/types/academy";

export const STORAGE_KEY = "bhashabridge_academy_v1";

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getTodayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createDefaultState(): UserProgressState {
  const today = getTodayKey();
  return {
    learnerName: "Vishal",
    studyMode: "both",
    explanationMode: "both",
    fadeHindiByLevel: false,
    soundEnabled: true,
    dailyTarget: 20,
    streakDays: 1,
    lastActiveDate: today,
    enCefrEstimate: "A1",
    deCefrEstimate: "A1",
    activityByDate: {},
    vocabProgress: {},
    chapterProgress: {},
    mistakeNotebook: [
      {
        id: "starter-mistake-1",
        language: "de",
        wrong: "Ich bin 25 Jahre.",
        correct: "Ich bin 25 Jahre alt.",
        hindi: "मैं 25 साल का हूँ।",
        explanationHi:
          "जर्मन में उम्र बताते समय वाक्य के अंत में 'alt' (पुराना / साल का) लगाना ज़रूरी है — जैसे अंग्रेज़ी में 'years old' लगता है।",
        source: "Starter Tip · S3 Grammar",
        count: 1,
        addedAt: new Date().toISOString(),
        resolved: false,
      },
    ],
    bookmarks: [],
    personalNotes: {},
    customVocab: [],
  };
}

export function mergeWithDefaultState(
  parsed: Partial<UserProgressState> | null | undefined
): UserProgressState {
  const defaults = createDefaultState();
  if (!parsed || typeof parsed !== "object") {
    return defaults;
  }

  return {
    ...defaults,
    ...parsed,
    learnerName:
      typeof parsed.learnerName === "string" && parsed.learnerName.trim()
        ? parsed.learnerName
        : defaults.learnerName,
    studyMode:
      parsed.studyMode === "both" ||
      parsed.studyMode === "en" ||
      parsed.studyMode === "de"
        ? parsed.studyMode
        : defaults.studyMode,
    explanationMode:
      parsed.explanationMode === "hi" ||
      parsed.explanationMode === "en" ||
      parsed.explanationMode === "both"
        ? parsed.explanationMode
        : defaults.explanationMode,
    fadeHindiByLevel:
      typeof parsed.fadeHindiByLevel === "boolean"
        ? parsed.fadeHindiByLevel
        : defaults.fadeHindiByLevel,
    soundEnabled:
      typeof parsed.soundEnabled === "boolean"
        ? parsed.soundEnabled
        : defaults.soundEnabled,
    dailyTarget:
      parsed.dailyTarget === 10 ||
      parsed.dailyTarget === 20 ||
      parsed.dailyTarget === 40 ||
      parsed.dailyTarget === 50
        ? parsed.dailyTarget
        : defaults.dailyTarget,
    streakDays:
      typeof parsed.streakDays === "number" && parsed.streakDays >= 1
        ? parsed.streakDays
        : defaults.streakDays,
    lastActiveDate:
      typeof parsed.lastActiveDate === "string" && parsed.lastActiveDate
        ? parsed.lastActiveDate
        : defaults.lastActiveDate,
    enCefrEstimate:
      parsed.enCefrEstimate === "A1" ||
      parsed.enCefrEstimate === "A2" ||
      parsed.enCefrEstimate === "B1" ||
      parsed.enCefrEstimate === "B2"
        ? parsed.enCefrEstimate
        : defaults.enCefrEstimate,
    deCefrEstimate:
      parsed.deCefrEstimate === "A1" ||
      parsed.deCefrEstimate === "A2" ||
      parsed.deCefrEstimate === "B1" ||
      parsed.deCefrEstimate === "B2"
        ? parsed.deCefrEstimate
        : defaults.deCefrEstimate,
    activityByDate:
      parsed.activityByDate && typeof parsed.activityByDate === "object"
        ? parsed.activityByDate
        : defaults.activityByDate,
    vocabProgress:
      parsed.vocabProgress && typeof parsed.vocabProgress === "object"
        ? parsed.vocabProgress
        : defaults.vocabProgress,
    chapterProgress:
      parsed.chapterProgress && typeof parsed.chapterProgress === "object"
        ? parsed.chapterProgress
        : defaults.chapterProgress,
    mistakeNotebook: Array.isArray(parsed.mistakeNotebook)
      ? parsed.mistakeNotebook
      : defaults.mistakeNotebook,
    bookmarks: Array.isArray(parsed.bookmarks)
      ? parsed.bookmarks
      : defaults.bookmarks,
    personalNotes:
      parsed.personalNotes && typeof parsed.personalNotes === "object"
        ? parsed.personalNotes
        : defaults.personalNotes,
    customVocab: Array.isArray(parsed.customVocab)
      ? parsed.customVocab
      : defaults.customVocab,
  };
}

export function loadProgressState(): UserProgressState {
  if (typeof window === "undefined") {
    return createDefaultState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultState();
    }
    const parsed = JSON.parse(raw) as Partial<UserProgressState>;
    return mergeWithDefaultState(parsed);
  } catch {
    return createDefaultState();
  }
}

export function saveProgressState(state: UserProgressState): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}
