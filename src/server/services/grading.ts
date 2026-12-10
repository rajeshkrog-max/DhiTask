/**
 * Concept-event writer.
 *
 * Responsibility: apply one answer to mastery and XP. Callers (placement,
 * warm-up, flashcards, quizzes) pass the source, the outcome, and a dedupe
 * key. This module:
 *   1. Rejects a repeated key without moving the score again.
 *   2. Decays the stored score to now, then applies the learning-rate update.
 *   3. Awards XP through the anti-farming caps.
 *
 * Studying updates mastery even when XP is capped. The course map reads
 * `decayScore` at display time; the row stores the post-review score.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { Outcome } from "@/db/records";
import { kolkataDate, kolkataDateFromInstant } from "@/lib/dates";
import { decayScore, reviewMastery, solidPercent, type ReviewSource } from "@/server/mastery/math";
import { awardXp, baseXp, ITEM_COOLDOWN_MS, levelFromXp, type XpSource } from "@/server/quota/xp";

const DAY_MS = 86_400_000;

export type GradeResult = {
  inserted: boolean;
  score: number;
  solid: number;
  xpAwarded: number;
  xpReason: string;
  totalXp: number;
  level: number;
  levelUp: { from: number; to: number } | null;
};

export async function gradeAnswer(input: {
  userId: string;
  conceptId: string;
  courseId: string;
  source: ReviewSource;
  outcome: Outcome;
  itemId: string;
  dedupeKey: string;
  now?: Date;
}): Promise<GradeResult> {
  const now = input.now ?? new Date();
  const repo = await getRepository();
  const [events, xpEvents, mastery] = await Promise.all([
    repo.listConceptEvents(input.userId),
    repo.listXp(input.userId),
    repo.getMastery(input.userId, input.conceptId),
  ]);

  const today = kolkataDate(now);
  const todayXp = xpEvents.filter((event) => kolkataDateFromInstant(event.createdAt) === today);
  const conceptXpToday = todayXp.filter((event) => event.conceptId === input.conceptId).reduce((sum, event) => sum + event.amount, 0);
  const userXpToday = todayXp.reduce((sum, event) => sum + event.amount, 0);
  const totalBefore = xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const duplicate = events.some((event) => event.dedupeKey === input.dedupeKey);
  const sameItemWithinCooldown = events.some(
    (event) =>
      event.itemId === input.itemId &&
      event.dedupeKey !== input.dedupeKey &&
      now.getTime() - new Date(event.createdAt).getTime() < ITEM_COOLDOWN_MS,
  );

  const decision = awardXp({
    base: baseXp(input.source as XpSource, input.outcome),
    conceptXpToday,
    userXpToday,
    sameItemWithinCooldown,
    duplicateDedupe: duplicate,
  });

  const prior = mastery?.score ?? 0;
  const elapsed = mastery?.lastReviewedAt ? Math.max(0, (now.getTime() - new Date(mastery.lastReviewedAt).getTime()) / DAY_MS) : 0;
  const shown = decayScore(prior, elapsed);

  if (duplicate) {
    const level = levelFromXp(totalBefore).level;
    return {
      inserted: false,
      score: shown,
      solid: solidPercent(shown),
      xpAwarded: 0,
      xpReason: "duplicate",
      totalXp: totalBefore,
      level,
      levelUp: null,
    };
  }

  const inserted = await repo.insertConceptEvent({
    id: randomUUID(),
    userId: input.userId,
    conceptId: input.conceptId,
    courseId: input.courseId,
    source: input.source,
    outcome: input.outcome,
    itemId: input.itemId,
    dedupeKey: input.dedupeKey,
    createdAt: now.toISOString(),
  });
  if (inserted === "duplicate") {
    const level = levelFromXp(totalBefore).level;
    return {
      inserted: false,
      score: shown,
      solid: solidPercent(shown),
      xpAwarded: 0,
      xpReason: "duplicate",
      totalXp: totalBefore,
      level,
      levelUp: null,
    };
  }

  const next = reviewMastery({ score: prior, elapsedDays: elapsed, source: input.source, outcome: input.outcome });
  const stamp = now.toISOString();
  await repo.upsertMastery({
    id: mastery?.id ?? randomUUID(),
    userId: input.userId,
    conceptId: input.conceptId,
    score: next,
    decayedScore: next,
    reviewCount: (mastery?.reviewCount ?? 0) + 1,
    lastReviewedAt: stamp,
    createdAt: mastery?.createdAt ?? stamp,
    updatedAt: stamp,
  });

  let awarded = decision.awarded;
  if (awarded > 0) {
    const xpInserted = await repo.insertXp({
      id: randomUUID(),
      userId: input.userId,
      conceptId: input.conceptId,
      kind: input.source,
      amount: awarded,
      dedupeKey: `xp:${input.dedupeKey}`,
      metadata: { outcome: input.outcome },
      createdAt: stamp,
    });
    if (xpInserted === "duplicate") awarded = 0;
  }

  const totalXp = totalBefore + awarded;
  const before = levelFromXp(totalBefore).level;
  const after = levelFromXp(totalXp).level;
  return {
    inserted: true,
    score: next,
    solid: solidPercent(next),
    xpAwarded: awarded,
    xpReason: decision.reason,
    totalXp,
    level: after,
    levelUp: after > before ? { from: before, to: after } : null,
  };
}

/** One-shot XP (plan built, session finished) that is not tied to a concept answer. */
export async function grantBonusXp(input: {
  userId: string;
  amount: number;
  dedupeKey: string;
  kind: "session" | "plan";
  conceptId?: string | null;
  now?: Date;
}): Promise<{ xpAwarded: number; totalXp: number; level: number; levelUp: { from: number; to: number } | null }> {
  const now = input.now ?? new Date();
  const repo = await getRepository();
  const xpEvents = await repo.listXp(input.userId);
  const today = kolkataDate(now);
  const userXpToday = xpEvents
    .filter((event) => kolkataDateFromInstant(event.createdAt) === today)
    .reduce((sum, event) => sum + event.amount, 0);
  const totalBefore = xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const decision = awardXp({
    base: input.amount,
    conceptXpToday: 0,
    userXpToday,
    sameItemWithinCooldown: false,
    duplicateDedupe: xpEvents.some((event) => event.dedupeKey === input.dedupeKey),
  });
  let awarded = decision.awarded;
  if (awarded > 0) {
    const inserted = await repo.insertXp({
      id: randomUUID(),
      userId: input.userId,
      conceptId: input.conceptId ?? null,
      kind: input.kind,
      amount: awarded,
      dedupeKey: input.dedupeKey,
      metadata: null,
      createdAt: now.toISOString(),
    });
    if (inserted === "duplicate") awarded = 0;
  }
  const totalXp = totalBefore + awarded;
  const before = levelFromXp(totalBefore).level;
  const after = levelFromXp(totalXp).level;
  return {
    xpAwarded: awarded,
    totalXp,
    level: after,
    levelUp: after > before ? { from: before, to: after } : null,
  };
}
