/**
 * Mastery math: learning rates, "I don't know", and the 14-day half-life.
 */
import { describe, expect, it } from "vitest";

import {
  applyReview,
  courseSolid,
  decayScore,
  reviewMastery,
  solidPercent,
} from "@/server/mastery/math";

describe("mastery math", () => {
  it("moves a 0.5 prior to 0.725 on a correct placement answer", () => {
    expect(applyReview(0.5, "placement", "correct")).toBeCloseTo(0.725, 5);
  });

  it("moves a 0.5 prior to 0.39 on an incorrect flashcard", () => {
    expect(applyReview(0.5, "flashcard", "incorrect")).toBeCloseTo(0.39, 5);
  });

  it("treats I don't know as a soft miss", () => {
    const unknown = applyReview(0.5, "warmup", "unknown");
    const wrong = applyReview(0.5, "warmup", "incorrect");
    expect(unknown).toBeGreaterThan(wrong);
    expect(unknown).toBeLessThan(0.5);
  });

  it("halves a score after one half-life and ignores future elapsed time", () => {
    expect(decayScore(0.8, 14)).toBeCloseTo(0.4, 5);
    expect(decayScore(0.8, 0)).toBeCloseTo(0.8, 5);
    expect(decayScore(0.8, -3)).toBeCloseTo(0.8, 5);
  });

  it("decays before applying the new review", () => {
    const next = reviewMastery({ score: 0.8, elapsedDays: 14, source: "quiz", outcome: "correct" });
    expect(next).toBeCloseTo(applyReview(0.4, "quiz", "correct"), 5);
  });

  it("clamps and rounds percents, and averages an empty course as 0", () => {
    expect(solidPercent(1.4)).toBe(100);
    expect(solidPercent(0.584)).toBe(58);
    expect(courseSolid([])).toBe(0);
    expect(courseSolid([0.58, 0.93, 0])).toBeCloseTo(0.503333, 4);
  });
});
