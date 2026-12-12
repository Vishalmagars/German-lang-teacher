import type {
  FlashcardRating,
  VocabReviewRecord,
  VocabStatus,
} from "@/types/academy";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function resolveStatus(
  rating: FlashcardRating,
  reps: number,
  intervalDays: number
): VocabStatus {
  if (rating === "again") {
    return "learning";
  }
  if (intervalDays >= 14 && reps >= 2) {
    return "mastered";
  }
  if (rating === "easy" && reps >= 2) {
    return "mastered";
  }
  if (reps >= 1 && intervalDays >= 1) {
    return reps >= 2 || intervalDays >= 3 ? "recognising" : "learning";
  }
  return "learning";
}

/**
 * Calculates the next FSRS-inspired spaced repetition review schedule for a vocabulary item.
 * - Again: 10 minutes later today (resets active recall streak, increments lapses)
 * - Hard: 1+ day
 * - Good: 3+ days scaling with memory stability
 * - Easy: 7+ days scaling with memory stability
 */
export function calculateNextReview(
  prev: VocabReviewRecord | undefined,
  rating: FlashcardRating,
  now = new Date()
): VocabReviewRecord {
  const prevReps = prev?.reps ?? 0;
  const prevInterval = prev?.intervalDays ?? 0;
  const prevStability = prev?.stability ?? 1.0;
  const prevDifficulty = prev?.difficulty ?? 5.0;
  const prevLapses = prev?.lapses ?? 0;

  let reps = prevReps;
  let intervalDays = prevInterval;
  let stability = prevStability;
  let difficulty = prevDifficulty;
  let lapses = prevLapses;
  let nextReviewMs = now.getTime();

  switch (rating) {
    case "again": {
      reps = 0;
      lapses = prevLapses + 1;
      intervalDays = 0;
      difficulty = clamp(Number((prevDifficulty + 0.85).toFixed(2)), 1, 10);
      stability = clamp(Number((prevStability * 0.45).toFixed(2)), 0.4, 180);
      nextReviewMs = now.getTime() + 10 * MINUTE_MS;
      break;
    }

    case "hard": {
      reps = prevReps + 1;
      difficulty = clamp(Number((prevDifficulty + 0.25).toFixed(2)), 1, 10);
      stability = clamp(Number((prevStability * 1.18).toFixed(2)), 0.8, 180);
      intervalDays =
        prevInterval <= 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.25));
      nextReviewMs = now.getTime() + intervalDays * DAY_MS;
      break;
    }

    case "good": {
      reps = prevReps + 1;
      difficulty = clamp(Number((prevDifficulty - 0.15).toFixed(2)), 1, 10);
      const easeBonus = 1.55 + (10 - difficulty) * 0.08;
      stability = clamp(
        Number((prevStability * easeBonus).toFixed(2)),
        1.2,
        240
      );
      intervalDays =
        prevInterval <= 0
          ? 3
          : Math.max(3, Math.round(prevInterval * Math.min(2.6, easeBonus)));
      nextReviewMs = now.getTime() + intervalDays * DAY_MS;
      break;
    }

    case "easy": {
      reps = prevReps + 1;
      difficulty = clamp(Number((prevDifficulty - 0.45).toFixed(2)), 1, 10);
      const easyBonus = 2.15 + (10 - difficulty) * 0.11;
      stability = clamp(
        Number((prevStability * easyBonus).toFixed(2)),
        2.0,
        365
      );
      intervalDays =
        prevInterval <= 0
          ? 7
          : Math.max(7, Math.round(prevInterval * Math.min(3.3, easyBonus)));
      nextReviewMs = now.getTime() + intervalDays * DAY_MS;
      break;
    }
  }

  return {
    status: resolveStatus(rating, reps, intervalDays),
    reps,
    intervalDays,
    stability,
    difficulty,
    nextReviewAt: new Date(nextReviewMs).toISOString(),
    lastRating: rating,
    lapses,
  };
}

/**
 * Returns true if a previously studied vocabulary record is now due for review.
 */
export function isDueForReview(
  record: VocabReviewRecord | undefined,
  now = new Date()
): boolean {
  if (!record || record.status === "new") {
    return false;
  }
  const dueTime = Date.parse(record.nextReviewAt);
  if (Number.isNaN(dueTime)) {
    return false;
  }
  return dueTime <= now.getTime();
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Selects up to `count` vocabulary IDs for unassisted Random Recall testing,
 * prioritizing recently studied / due / recognising words and topping up from allIds.
 */
export function selectRandomRecallIds(
  vocabProgress: Record<string, VocabReviewRecord>,
  allIds: string[],
  count = 15
): string[] {
  if (allIds.length === 0 || count <= 0) {
    return [];
  }

  const idSet = new Set(allIds);
  const now = new Date();

  const dueIds: string[] = [];
  const activeLearnedIds: string[] = [];
  const masteredIds: string[] = [];
  const unseenIds: string[] = [];

  for (const id of allIds) {
    if (!idSet.has(id)) continue;
    const rec = vocabProgress[id];
    if (!rec || rec.status === "new") {
      unseenIds.push(id);
    } else if (isDueForReview(rec, now)) {
      dueIds.push(id);
    } else if (rec.status === "learning" || rec.status === "recognising") {
      activeLearnedIds.push(id);
    } else {
      masteredIds.push(id);
    }
  }

  const orderedPool = [
    ...shuffleArray(dueIds),
    ...shuffleArray(activeLearnedIds),
    ...shuffleArray(masteredIds),
    ...shuffleArray(unseenIds),
  ];

  return orderedPool.slice(0, Math.min(count, orderedPool.length));
}
