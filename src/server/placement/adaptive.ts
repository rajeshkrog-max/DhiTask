/**
 * Adaptive placement check.
 *
 * Responsibility: choose the next topic and decide when to stop. The route
 * owns the question bank and the attempt row; this module is pure.
 *
 * Each topic starts at Beta(1, 1) — a uniform prior, maximum uncertainty.
 * A correct answer adds 1 to alpha. An incorrect answer adds 1 to beta.
 * "I don't know" adds 0.15 to alpha and 0.85 to beta (same target as the
 * mastery update: mostly a miss, slightly above a blind guess).
 *
 * Stop rules, in order:
 *   - Never stop before 3 answers (`PLACEMENT_MIN`).
 *   - Always stop at 5 answers (`PLACEMENT_MAX`).
 *   - Between those, stop only when every topic has been seen at least
 *     once AND the overall Beta variance has fallen below 0.03.
 *     Variance of Beta(a, b) is `ab / ((a+b)^2 (a+b+1))`.
 *     Three correct answers in a row land at about 0.0267 and stop.
 *     A mixed record stays above 0.03 and keeps going.
 *
 * Next topic: the one with the fewest observations so far. Ties keep the
 * caller's order, which the service sets weakest-first.
 */

export const PLACEMENT_MIN = 3;
export const PLACEMENT_MAX = 5;
export const PLACEMENT_VARIANCE_STOP = 0.03;

export type PlacementOutcome = "correct" | "incorrect" | "unknown";

export type PlacementObservation = {
  topicId: string;
  outcome: PlacementOutcome;
};

export function observeBeta(
  alpha: number,
  beta: number,
  outcome: PlacementOutcome,
): { alpha: number; beta: number } {
  if (outcome === "correct") return { alpha: alpha + 1, beta };
  if (outcome === "unknown") return { alpha: alpha + 0.15, beta: beta + 0.85 };
  return { alpha, beta: beta + 1 };
}

export function betaVariance(alpha: number, beta: number): number {
  const total = alpha + beta;
  if (total <= 0) return 1;
  return (alpha * beta) / (total * total * (total + 1));
}

export function overallBeta(observations: PlacementObservation[]): { alpha: number; beta: number; variance: number } {
  let alpha = 1;
  let beta = 1;
  for (const observation of observations) {
    const next = observeBeta(alpha, beta, observation.outcome);
    alpha = next.alpha;
    beta = next.beta;
  }
  return { alpha, beta, variance: betaVariance(alpha, beta) };
}

export function shouldStopPlacement(input: {
  asked: number;
  topicIds: string[];
  observations: PlacementObservation[];
}): { stop: boolean; reason: "minimum" | "continue" | "confident" | "max" } {
  if (input.asked >= PLACEMENT_MAX) return { stop: true, reason: "max" };
  if (input.asked < PLACEMENT_MIN) return { stop: false, reason: "minimum" };

  const seen = new Set(input.observations.map((observation) => observation.topicId));
  const covered = input.topicIds.every((topicId) => seen.has(topicId));
  if (!covered) return { stop: false, reason: "continue" };

  const { variance } = overallBeta(input.observations);
  if (variance < PLACEMENT_VARIANCE_STOP) return { stop: true, reason: "confident" };
  return { stop: false, reason: "continue" };
}

export function nextTopicId(topicIds: string[], observations: { topicId: string }[]): string | null {
  if (topicIds.length === 0) return null;
  const counts = new Map<string, number>();
  for (const topicId of topicIds) counts.set(topicId, 0);
  for (const observation of observations) {
    counts.set(observation.topicId, (counts.get(observation.topicId) ?? 0) + 1);
  }
  let best = topicIds[0];
  let bestCount = counts.get(best) ?? 0;
  for (const topicId of topicIds) {
    const count = counts.get(topicId) ?? 0;
    if (count < bestCount) {
      best = topicId;
      bestCount = count;
    }
  }
  return best;
}
