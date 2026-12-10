/**
 * XP awards and the anti-farming caps.
 *
 * Responsibility: decide how much XP a single event may add. The service
 * layer looks up "XP already earned today" and "the same item inside the
 * cooldown" and passes those facts in. This module does not read the clock
 * or the database, so the tests can pin every branch.
 *
 * Caps, applied in order:
 *   1. Duplicate `dedupeKey` → 0. Retries cannot mint XP.
 *   2. Same item inside 10 minutes → 0. Mastery can still move; XP does not.
 *   3. Per-concept XP today is capped at 40.
 *   4. Per-student XP today is capped at 120.
 * The award is the minimum of the base amount and the two remaining rooms.
 * Session-complete and plan-build XP pass `conceptXpToday: 0` and a null
 * concept, so only the daily cap and the dedupe key apply to them.
 *
 * Level curve: level 1 starts at 0 XP. Reaching the next level costs
 * `80 + (level - 1) * 20` XP (80, then 100, then 120, …).
 */

export const CONCEPT_DAILY_XP_CAP = 40;
export const USER_DAILY_XP_CAP = 120;
export const ITEM_COOLDOWN_MS = 10 * 60 * 1000;
export const SESSION_DONE_XP = 25;
export const PLAN_BUILT_XP = 15;

export const XP_AWARDS = {
  placement: { correct: 12, incorrect: 2, unknown: 2 },
  warmup: { correct: 8, incorrect: 1, unknown: 1 },
  quiz: { correct: 10, incorrect: 2, unknown: 2 },
  flashcard: { correct: 6, incorrect: 1, unknown: 1 },
} as const;

export type XpSource = keyof typeof XP_AWARDS;
export type XpOutcome = "correct" | "incorrect" | "unknown";

export type XpBlockReason = "ok" | "duplicate" | "item_cooldown" | "concept_cap" | "daily_cap";

export function baseXp(source: XpSource, outcome: XpOutcome): number {
  return XP_AWARDS[source][outcome];
}

export function awardXp(input: {
  base: number;
  conceptXpToday: number;
  userXpToday: number;
  sameItemWithinCooldown: boolean;
  duplicateDedupe: boolean;
}): { awarded: number; reason: XpBlockReason } {
  if (input.duplicateDedupe) return { awarded: 0, reason: "duplicate" };
  if (input.sameItemWithinCooldown) return { awarded: 0, reason: "item_cooldown" };
  if (input.base <= 0) return { awarded: 0, reason: "ok" };

  const conceptRoom = Math.max(0, CONCEPT_DAILY_XP_CAP - Math.max(0, input.conceptXpToday));
  const dayRoom = Math.max(0, USER_DAILY_XP_CAP - Math.max(0, input.userXpToday));
  const awarded = Math.min(input.base, conceptRoom, dayRoom);
  if (awarded > 0) return { awarded, reason: "ok" };
  if (conceptRoom <= 0) return { awarded: 0, reason: "concept_cap" };
  return { awarded: 0, reason: "daily_cap" };
}

export function levelFromXp(xp: number): { level: number; intoLevel: number; need: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let need = 80;
  while (remaining >= need) {
    remaining -= need;
    level += 1;
    need += 20;
  }
  return { level, intoLevel: remaining, need };
}

/**
 * Consecutive Kolkata days with XP, ending today if today has XP,
 * otherwise ending yesterday. A gap before yesterday breaks the streak.
 */
export function computeStreak(activeDays: string[], today: string): number {
  const unique = new Set(activeDays);
  let cursor = unique.has(today) ? today : addDaysLocal(today, -1);
  if (!unique.has(cursor)) return 0;
  let streak = 0;
  while (unique.has(cursor)) {
    streak += 1;
    cursor = addDaysLocal(cursor, -1);
  }
  return streak;
}

function addDaysLocal(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
