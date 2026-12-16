import { localDateStr, shiftDays } from "./dates";

/** Current streak: consecutive days with activity, still alive if the last one was today or yesterday. */
export function computeStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const unique = [...new Set(dates)].sort().reverse();
  const today = localDateStr();
  const yesterday = localDateStr(shiftDays(new Date(), -1));
  if (unique[0] !== today && unique[0] !== yesterday) return 0;

  let streak = 0;
  let expected = new Date(unique[0] + "T12:00:00");
  for (const date of unique) {
    if (date !== localDateStr(expected)) break;
    streak++;
    expected = shiftDays(expected, -1);
  }
  return streak;
}

/** Longest run of consecutive days with activity, ever. */
export function longestStreak(dates: string[]): number {
  const unique = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const d of unique) {
    const cur = new Date(d + "T12:00:00");
    run = prev && localDateStr(shiftDays(prev, 1)) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }
  return best;
}
