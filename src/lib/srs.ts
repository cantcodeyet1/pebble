import { addDays, endOfDay } from "date-fns";
import type { Logos } from "../store";

/** Mastery runs 0 (new) to 5. Level 4+ counts as mastered. */
export const MAX_LEVEL = 5;
export const MASTERED_LEVEL = 4;

/** Days until the next review at each level: 1, 2, 4, 8, 16, 32. */
export const intervalDays = (level: number): number => 2 ** level;

/** Due = never drilled, or the review date falls on or before the end of today. */
export function isDue(l: Pick<Logos, "lastDrilledAt" | "nextReviewDate">, now: Date = new Date()): boolean {
  if (!l.lastDrilledAt) return true;
  return new Date(l.nextReviewDate).getTime() <= endOfDay(now).getTime();
}

export type Schedule = {
  level: number;
  nextReviewDate: Date;
  lastDrilledAt: Date;
};

/**
 * Work out a word's schedule ONCE per session (not once per answer):
 *  - any miss: drop a level and bring the review forward;
 *  - peeked (saw the meaning first): no credit, so no promotion; a due word comes back tomorrow to prove itself;
 *  - all correct AND the word was due: move up a level;
 *  - all correct but practised early: no promotion, the schedule stays as it was.
 * Practising a word five times in a row therefore can't ratchet it up to mastered.
 */
export function scheduleWord(
  start: { level: number; nextReviewDate: Date; wasDue: boolean },
  misses: number,
  now: Date = new Date(),
  peeked = false,
): Schedule {
  if (misses > 0) {
    const level = Math.max(start.level - 1, 0);
    return { level, nextReviewDate: addDays(now, intervalDays(level)), lastDrilledAt: now };
  }
  if (peeked) {
    return {
      level: start.level,
      nextReviewDate: start.wasDue ? addDays(now, 1) : new Date(start.nextReviewDate),
      lastDrilledAt: now,
    };
  }
  if (start.wasDue) {
    const level = Math.min(start.level + 1, MAX_LEVEL);
    return { level, nextReviewDate: addDays(now, intervalDays(level)), lastDrilledAt: now };
  }
  return { level: start.level, nextReviewDate: new Date(start.nextReviewDate), lastDrilledAt: now };
}
