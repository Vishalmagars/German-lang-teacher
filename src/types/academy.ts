export type StudyMode = "both" | "en" | "de";
export type ExplanationMode = "hi" | "en" | "both";
export type CEFRLevel = "A1" | "A2" | "B1" | "B2";
export type GermanGender = "der" | "die" | "das" | "plural" | null;
export type SectionId = "s1" | "s2" | "s3" | "s4" | "s5" | "s6";
export type VocabStatus = "new" | "learning" | "recognising" | "mastered";
export type FlashcardRating = "again" | "hard" | "good" | "easy";
export type DailyTarget = 10 | 20 | 40 | 50;

export interface SoundRule {
  id: string;
  pattern: string;
  language: "en" | "de";
  soundHi: string;
  example: string;
  examplePronHi: string;
  exampleMeaningHi: string;
  tipHi: string;
}

export interface FoundationItem {
  id: string;
  labelHi: string;
  en?: {
    text: string;
    pronHi: string;
    noteHi?: string;
    example?: string;
    examplePronHi?: string;
  };
  de?: {
    text: string;
    pronHi: string;
    noteHi?: string;
    example?: string;
    examplePronHi?: string;
  };
}

export interface S1Chapter {
  id: string;
  number: number;
  slug: string;
  title: string;
  titleHi: string;
  subtitle: string;
  cefr: CEFRLevel;
  explanationHi: string;
  explanationEn: string;
  soundRules: SoundRule[];
  items: FoundationItem[];
}

export interface EssentialWordEntry {
  id: string;
  hindi: string;
  categoryHi: string;
  en: {
    word: string;
    pronHi: string;
    grammarNoteHi: string;
    example: string;
    examplePronHi: string;
    exampleHi: string;
  };
  de: {
    word: string;
    pronHi: string;
    gender?: GermanGender;
    grammarNoteHi: string;
    example: string;
    examplePronHi: string;
    exampleHi: string;
  };
  comparisonTipHi: string;
}

export interface S2Chapter {
  id: string;
  number: number;
  slug: string;
  title: string;
  titleHi: string;
  summaryHi: string;
  summaryEn: string;
  cefr: CEFRLevel;
  words: EssentialWordEntry[];
}

export interface GrammarPart {
  code: string;
  title: string;
  titleHi: string;
  range: [number, number];
  cefr: CEFRLevel;
  descriptionHi: string;
}

export interface GrammarComparisonPoint {
  titleHi: string;
  titleEn: string;
  hindiDoes: string;
  enRule: string;
  deRule: string;
  commonMistakeHi: string;
}

export interface GrammarExample {
  id: string;
  hindi: string;
  en: string;
  enPronHi: string;
  de: string;
  dePronHi: string;
  noteHi: string;
}

export interface GrammarMistake {
  id: string;
  language: "en" | "de";
  wrong: string;
  correct: string;
  hindi: string;
  whyHi: string;
}

export interface S3GrammarChapter {
  id: string;
  number: number;
  slug: string;
  partCode: string;
  partTitle: string;
  title: string;
  titleHi: string;
  cefr: CEFRLevel;
  hasFullLesson: boolean;
  hindiExplanation: string;
  englishExplanation: string;
  germanExplanation: string;
  enStructure: string;
  deStructure: string;
  comparisons: GrammarComparisonPoint[];
  examples: GrammarExample[];
  commonMistakes: GrammarMistake[];
}

export interface VocabCategoryMeta {
  id: string;
  name: string;
  nameHi: string;
  targetPerLanguage: number;
  cefrFocus: string;
  icon: string;
}

export interface VocabEntry {
  id: string;
  categoryId: string;
  cefr: CEFRLevel;
  partOfSpeech: "noun" | "verb" | "adjective" | "adverb" | "phrase" | "connector";
  hindi: string;
  en: {
    word: string;
    pronHi: string;
    example: string;
    examplePronHi: string;
    exampleHi: string;
    extraNoteHi?: string;
  };
  de: {
    word: string;
    article: GermanGender;
    plural?: string;
    conjugationHint?: string;
    pronHi: string;
    example: string;
    examplePronHi: string;
    exampleHi: string;
    extraNoteHi?: string;
  };
}

export interface WordFormRow {
  id: string;
  hindiBase: string;
  hindiForms: string[];
  enBase: string;
  enForms: string[];
  enPronHi: string[];
  deBase: string;
  deForms: string[];
  dePronHi: string[];
  tipHi: string;
}

export interface S5Module {
  id: string;
  number: number;
  slug: string;
  title: string;
  titleHi: string;
  cefr: CEFRLevel;
  descriptionHi: string;
  descriptionEn: string;
  columnHeaders: string[];
  rows: WordFormRow[];
}

export interface SentencePatternSlotOption {
  id: string;
  labelHi: string;
  hindi: string;
  en: string;
  enPronHi: string;
  de: string;
  dePronHi: string;
}

export interface SentencePattern {
  id: string;
  categoryId: string;
  categoryName: string;
  cefr: CEFRLevel;
  title: string;
  titleHi: string;
  enFormula: string;
  deFormula: string;
  hiFormula: string;
  grammarNoteHi: string;
  subjects: SentencePatternSlotOption[];
  actions: SentencePatternSlotOption[];
  objects: SentencePatternSlotOption[];
  times?: SentencePatternSlotOption[];
}

export interface PatternCategoryMeta {
  id: string;
  name: string;
  nameHi: string;
  targetPatterns: number;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  speakerRoleHi: string;
  hindi: string;
  en: string;
  enPronHi: string;
  de: string;
  dePronHi: string;
  isUserTurn?: boolean;
  blankEn?: { before: string; answer: string; after: string; options: string[] };
  blankDe?: { before: string; answer: string; after: string; options: string[] };
}

export interface DialogueScenario {
  id: string;
  number: number;
  slug: string;
  category: string;
  categoryHi: string;
  title: string;
  titleHi: string;
  cefr: CEFRLevel;
  situationHi: string;
  situationEn: string;
  keyVocab: { hindi: string; en: string; enPronHi: string; de: string; dePronHi: string }[];
  lines: DialogueLine[];
  roleplayPromptHi: string;
  expectedEn: string;
  expectedDe: string;
  expectedDePronHi: string;
}

export type QuestionType =
  | "mcq"
  | "fill_blank"
  | "translate_hi_target"
  | "translate_target_hi"
  | "arrange"
  | "find_mistake"
  | "construct";

export interface ExerciseQuestion {
  id: string;
  section: SectionId | "general";
  chapterId: string;
  language: "en" | "de";
  type: QuestionType;
  cefr: CEFRLevel;
  promptHi: string;
  promptEn: string;
  targetSentence?: string;
  pronHi: string;
  options?: string[];
  scrambledTokens?: string[];
  correctAnswer: string;
  acceptableAnswers?: string[];
  explanationHi: string;
  explanationEn: string;
}

export interface VocabReviewRecord {
  status: VocabStatus;
  reps: number;
  intervalDays: number;
  stability: number;
  difficulty: number;
  nextReviewAt: string;
  lastRating?: FlashcardRating;
  lapses: number;
}

export interface ChapterProgressRecord {
  completed: boolean;
  bestScore: number;
  attempts: number;
  lastAttemptAt: string;
}

export interface MistakeItem {
  id: string;
  language: "en" | "de";
  wrong: string;
  correct: string;
  hindi: string;
  explanationHi: string;
  source: string;
  count: number;
  addedAt: string;
  resolved: boolean;
}

export interface BookmarkItem {
  id: string;
  type: "vocab" | "grammar" | "pattern" | "scenario";
  title: string;
  subtitle: string;
  href: string;
  note?: string;
  savedAt: string;
}

export interface DailyActivityRecord {
  wordsLearned: number;
  exercisesDone: number;
  correctAnswers: number;
  lessonsCompleted: number;
  minutesActive: number;
}

export interface UserProgressState {
  learnerName: string;
  studyMode: StudyMode;
  explanationMode: ExplanationMode;
  fadeHindiByLevel: boolean;
  soundEnabled: boolean;
  dailyTarget: DailyTarget;
  streakDays: number;
  lastActiveDate: string;
  enCefrEstimate: CEFRLevel;
  deCefrEstimate: CEFRLevel;
  activityByDate: Record<string, DailyActivityRecord>;
  vocabProgress: Record<string, VocabReviewRecord>;
  chapterProgress: Record<string, ChapterProgressRecord>;
  mistakeNotebook: MistakeItem[];
  bookmarks: BookmarkItem[];
  personalNotes: Record<string, string>;
  customVocab: VocabEntry[];
}
