/**
 * Adaptive placement: minimum of 3, maximum of 5, stop when the Beta
 * interval is tight and every topic has been seen.
 */
import { describe, expect, it } from "vitest";

import { betaVariance, nextTopicId, observeBeta, shouldStopPlacement } from "@/server/placement/adaptive";

const topics = ["glycolysis", "krebs", "ets"];

describe("adaptive placement", () => {
  it("does not stop before three answers", () => {
    const decision = shouldStopPlacement({
      asked: 2,
      topicIds: topics,
      observations: [
        { topicId: "glycolysis", outcome: "correct" },
        { topicId: "krebs", outcome: "correct" },
      ],
    });
    expect(decision).toEqual({ stop: false, reason: "minimum" });
  });

  it("stops at three when every topic was seen and the answers agree", () => {
    const observations = topics.map((topicId) => ({ topicId, outcome: "correct" as const }));
    const decision = shouldStopPlacement({ asked: 3, topicIds: topics, observations });
    expect(decision.reason).toBe("confident");
    expect(decision.stop).toBe(true);
  });

  it("keeps going at three when a topic is still unseen", () => {
    const decision = shouldStopPlacement({
      asked: 3,
      topicIds: topics,
      observations: [
        { topicId: "glycolysis", outcome: "correct" },
        { topicId: "glycolysis", outcome: "correct" },
        { topicId: "krebs", outcome: "correct" },
      ],
    });
    expect(decision).toEqual({ stop: false, reason: "continue" });
  });

  it("keeps going when the record is mixed, and always stops at five", () => {
    const mixed = [
      { topicId: "glycolysis", outcome: "correct" as const },
      { topicId: "krebs", outcome: "incorrect" as const },
      { topicId: "ets", outcome: "correct" as const },
    ];
    expect(shouldStopPlacement({ asked: 3, topicIds: topics, observations: mixed }).stop).toBe(false);
    expect(shouldStopPlacement({ asked: 5, topicIds: topics, observations: mixed }).reason).toBe("max");
  });

  it("counts I don't know as mostly incorrect and picks the least-seen topic", () => {
    const updated = observeBeta(1, 1, "unknown");
    expect(updated.alpha).toBeCloseTo(1.15, 5);
    expect(updated.beta).toBeCloseTo(1.85, 5);
    expect(betaVariance(4, 1)).toBeLessThan(0.03);
    expect(
      nextTopicId(topics, [
        { topicId: "glycolysis" },
        { topicId: "krebs" },
      ]),
    ).toBe("ets");
  });
});
