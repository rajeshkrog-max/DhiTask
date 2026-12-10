/**
 * Per-concept mastery math.
 *
 * Responsibility: turn one graded answer plus the time since the last
 * review into the `% solid` the course map shows. No database access.
 *
 * Score is stored in [0, 1]. The UI multiplies by 100 and rounds.
 *
 * Update (convex combination, learning rate depends on the source):
 *   target = 1 (correct) | 0 (incorrect) | 0.15 ("I don't know")
 *   next   = clamp(prior + learningRate * (target - prior))
 *
 * "I don't know" is an honest miss. It pulls the score down, but not as
 * hard as a confident wrong answer, so a student is not punished for
 * refusing to guess.
 *
 * Recency decay is applied to the stored score *before* the update, and
 * again whenever the course map is read:
 *   decayed = score * 0.5 ^ (elapsedDays / 14)
 * Fourteen idle days halve the bar. A review today does not decay.
 * Elapsed time in the future is treated as zero so a clock skew cannot
 * inflate a score.
 *
 * Inputs: prior score, source, outcome, elapsed days.
 * Output: a score in [0, 1] and an integer percent.
 */

export const MASTERY_HALF_LIFE_DAYS = 14;

export const LEARNING_RATES = {
  placement: 0.45,
  warmup: 0.28,
  quiz: 0.32,
  flashcard: 0.22,
} as const;

export type ReviewSource = keyof typeof LEARNING_RATES;
export type ReviewOutcome = "correct" | "incorrect" | "unknown";

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function outcomeTarget(outcome: ReviewOutcome): number {
  if (outcome === "correct") return 1;
  if (outcome === "unknown") return 0.15;
  return 0;
}

/** Half-life decay. `elapsedDays` of 0 returns `score` unchanged. */
export function decayScore(score: number, elapsedDays: number, halfLifeDays: number = MASTERY_HALF_LIFE_DAYS): number {
  const safe = clamp01(score);
  if (elapsedDays <= 0 || halfLifeDays <= 0) return safe;
  return clamp01(safe * 2 ** (-elapsedDays / halfLifeDays));
}

export function applyReview(prior: number, source: ReviewSource, outcome: ReviewOutcome): number {
  const rate = LEARNING_RATES[source];
  const target = outcomeTarget(outcome);
  const base = clamp01(prior);
  return clamp01(base + rate * (target - base));
}

/**
 * Decay the stored score to `now`, then fold in the new answer.
 * `elapsedDays` is the gap since `lastReviewedAt` (0 for the first review).
 */
export function reviewMastery(input: {
  score: number;
  elapsedDays: number;
  source: ReviewSource;
  outcome: ReviewOutcome;
}): number {
  const decayed = decayScore(input.score, input.elapsedDays);
  return applyReview(decayed, input.source, input.outcome);
}

export function solidPercent(score: number): number {
  return Math.round(clamp01(score) * 100);
}

/** Unweighted mean of topic scores. An empty course is 0, not NaN. */
export function courseSolid(scores: number[]): number {
  if (scores.length === 0) return 0;
  const total = scores.reduce((sum, score) => sum + clamp01(score), 0);
  return total / scores.length;
}
