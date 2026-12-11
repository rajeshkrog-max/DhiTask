/** Quality numbers: aggregation over build reports and student reports. */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("summarise", () => {
  it("adds up uploads, gate results and reports inside the window", async () => {
    const { summarise } = await import("@/server/services/quality");
    const now = new Date("2026-12-11T00:00:00Z");
    const docs = [
      { createdAt: "2026-12-10T00:00:00Z", buildReport: { builtWith: "ai", topics: 4, questions: 20, ocrPages: 2, garbledPages: 0, durationMs: 30_000, gate: { questionsIn: 24, kept: 18, fixed: 2, dropped: 4, unreviewed: 0, issues: { duplicate_choices: 2, not_supported: 2 } } } },
      { createdAt: "2026-12-09T00:00:00Z", buildReport: { builtWith: "rules", topics: 6, questions: 12, ocrPages: 0, durationMs: 1000, gate: null } },
      { createdAt: "2026-10-01T00:00:00Z", buildReport: { builtWith: "ai", topics: 9, questions: 50 } },
      { createdAt: "2026-12-10T00:00:00Z", buildReport: null },
    ];
    const reports = [
      { reason: "wrong_answer" as const, createdAt: "2026-12-10T05:00:00Z" },
      { reason: "wrong_answer" as const, createdAt: "2026-12-10T06:00:00Z" },
      { reason: "confusing" as const, createdAt: "2026-09-01T00:00:00Z" },
    ];
    const summary = summarise(docs, reports, 30, now);
    expect(summary.uploads).toEqual({ total: 2, ai: 1, rules: 1, withOcr: 1, ocrPages: 2, garbledPages: 0 });
    expect(summary.perUpload).toEqual({ avgTopics: 5, avgQuestions: 16, avgSeconds: 15.5 });
    expect(summary.gate).toMatchObject({ questionsIn: 24, kept: 18, fixed: 2, dropped: 4, passRate: 0.833 });
    expect(summary.gate.topIssues[0]).toEqual({ issue: "duplicate_choices", count: 2 });
    expect(summary.reports).toEqual({ total: 2, byReason: { wrong_answer: 2 }, perHundredQuestions: 6.25 });
  });
});
