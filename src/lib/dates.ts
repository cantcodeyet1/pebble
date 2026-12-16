/** Calendar day in the user's own timezone, as YYYY-MM-DD.
 *  (Date.toISOString() is UTC, which puts late-night/early-morning activity on the wrong day.) */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** The local day `n` days away from `from` (negative = earlier). */
export function shiftDays(from: Date, n: number): Date {
  const d = new Date(from);
  d.setHours(12, 0, 0, 0); // midday avoids daylight-saving edge cases
  d.setDate(d.getDate() + n);
  return d;
}
