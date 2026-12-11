/**
 * Calendar helpers shared by the planner, quotas, and the workspace UI.
 *
 * Dates that mean "a day on the plan" are `YYYY-MM-DD` strings in the
 * student's timezone (Asia/Kolkata), not UTC instants. Comparing them as
 * strings is safe. Instants (`createdAt`) stay ISO-8601.
 *
 * No I/O. Safe to import from client components and from unit tests.
 */

const DAY_MS = 86_400_000;

export function parseISODate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Expected YYYY-MM-DD, received ${iso}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function formatISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatISODate(date);
}

/** Whole days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / DAY_MS);
}

/** 0 Sunday … 6 Saturday, for a `YYYY-MM-DD` calendar date. */
export function weekday(iso: string): number {
  return parseISODate(iso).getUTCDay();
}

export function maxDate(a: string, b: string): string {
  return a >= b ? a : b;
}

export function eachDate(start: string, endInclusive: string): string[] {
  if (endInclusive < start) return [];
  const dates: string[] = [];
  let cursor = start;
  while (cursor <= endInclusive) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

/** Today's calendar date in Asia/Kolkata. */
export function kolkataDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function kolkataDateFromInstant(iso: string): string {
  return kolkataDate(new Date(iso));
}

/**
 * Inclusive-exclusive UTC bounds of the Kolkata calendar day that contains
 * `now`. Energy rows and Pro answers reset at midnight IST.
 */
export function kolkataDayBounds(now: Date = new Date()): { usedOn: string; from: string; to: string } {
  const usedOn = kolkataDate(now);
  const next = addDays(usedOn, 1);
  return {
    usedOn,
    from: new Date(`${usedOn}T00:00:00+05:30`).toISOString(),
    to: new Date(`${next}T00:00:00+05:30`).toISOString(),
  };
}

/** Monday 00:00 IST that ends the current league week. */
export function nextLeagueReset(now: Date = new Date()): { resetsAt: string; daysLeft: number; label: string } {
  const today = kolkataDate(now);
  const wd = weekday(today);
  const delta = wd === 1 ? 7 : (8 - wd) % 7;
  const resetsOn = addDays(today, delta);
  const resetsAtDate = new Date(`${resetsOn}T00:00:00+05:30`);
  const daysLeft = Math.max(1, Math.ceil((resetsAtDate.getTime() - now.getTime()) / DAY_MS));
  const label = daysLeft === 1 ? "Resets tomorrow" : `${daysLeft} days left`;
  return { resetsAt: resetsAtDate.toISOString(), daysLeft, label };
}

export function monthKey(now: Date = new Date()): string {
  return kolkataDate(now).slice(0, 7);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDayLabel(iso: string): string {
  const date = parseISODate(iso);
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

export function daysUntilLabel(today: string, examDate: string): string {
  const days = daysBetween(today, examDate);
  if (days < 0) return "Exam day has passed";
  if (days === 0) return "Exam day";
  if (days === 1) return "Exam tomorrow";
  return `Exam in ${days} days`;
}
