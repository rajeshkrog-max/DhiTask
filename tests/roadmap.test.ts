/**
 * Planner maths: the 7-day trial and the multi-subject roadmap.
 */
import { describe, expect, it } from "vitest";

import { buildRoadmap, interleave, spreadTopics, trialPlan } from "@/server/planner/roadmap";

const topics = (n: number, prefix = "t") => Array.from({ length: n }, (_, index) => ({ id: `${prefix}${index}`, title: `Topic ${index + 1}` }));

describe("trial plan", () => {
  it("covers every topic with learn, flashcards and a test, and ends with a week test on day 7", () => {
    const sessions = trialPlan({ chapterId: "c", chapterTitle: "Laws of Motion", topics: topics(5), start: "2026-12-11", focusMinutes: 25 });
    const dates = [...new Set(sessions.map((session) => session.date))].sort();
    expect(dates[0]).toBe("2026-12-11");
    expect(dates[dates.length - 1]).toBe("2026-12-17");
    for (const topic of topics(5)) {
      const mine = sessions.filter((session) => session.conceptId === topic.id);
      expect(mine.filter((session) => session.activity === "learn")).toHaveLength(1);
      expect(mine.some((session) => session.activity === "quiz")).toBe(true);
      const learn = mine.find((session) => session.activity === "learn")!;
      const test = mine.find((session) => session.activity === "quiz")!;
      expect(test.date >= learn.date).toBe(true);
    }
    const last = sessions.filter((session) => session.date === "2026-12-17");
    expect(last.some((session) => session.activity === "practice_exam")).toBe(true);
    // Sessions are sized to focus, never a wall of hours.
    const perDay = new Map<string, number>();
    for (const session of sessions) perDay.set(session.date, (perDay.get(session.date) ?? 0) + session.durationMin);
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(60);
  });

  it("fills free days with light revision when there are few topics", () => {
    const sessions = trialPlan({ chapterId: "c", chapterTitle: "Short", topics: topics(2), start: "2026-12-11", focusMinutes: 15 });
    const days = new Set(sessions.map((session) => session.date));
    expect(days.size).toBe(7);
    expect(sessions.some((session) => session.title.startsWith("Revise ·"))).toBe(true);
  });
});

describe("roadmap", () => {
  const chapters = [
    { id: "p1", title: "Motion", subject: "Physics", topics: topics(5, "p1"), weak: true },
    { id: "p2", title: "Gravitation", subject: "Physics", topics: topics(4, "p2"), weak: true },
    { id: "c1", title: "Reactions", subject: "Chemistry", topics: topics(5, "c1"), weak: false },
    { id: "b1", title: "Nutrition", subject: "Biology", topics: [], weak: false },
  ];

  it("switches subject between chapters, weak subjects first", () => {
    expect(interleave(chapters).map((chapter) => chapter.id)).toEqual(["p1", "c1", "b1", "p2"]);
  });

  it("fits every chapter before the exam, keeps revision days, honours overrides", () => {
    const result = buildRoadmap({ start: "2026-12-11", end: "2027-01-10", restWeekdays: [0], focusMinutes: 25, chapters: chapters.map((chapter) => (chapter.id === "c1" ? { ...chapter, days: 3 } : chapter)) });
    expect(result.tight).toBe(false);
    expect(result.revisionDays.length).toBeGreaterThan(0);
    expect(result.blocks.find((block) => block.chapterId === "c1")!.days).toBe(3);
    // Weak physics chapter gets more days than the planned (no notes) biology chapter of similar size.
    const p1 = result.blocks.find((block) => block.chapterId === "p1")!.days;
    const b1 = result.blocks.find((block) => block.chapterId === "b1")!.days;
    expect(p1).toBeGreaterThan(b1);
    for (const session of result.sessions) {
      expect(session.date < "2027-01-10").toBe(true);
      expect(new Date(`${session.date}T00:00:00Z`).getUTCDay()).not.toBe(0);
    }
    // A chapter without notes gets placeholder days, then real topics once uploaded.
    expect(result.sessions.some((session) => session.chapterId === "b1" && session.title.startsWith("Add notes"))).toBe(true);
    // Every chapter has a chapter test in the revision days.
    for (const chapter of chapters) {
      expect(result.sessions.some((session) => session.chapterId === chapter.id && session.activity === "practice_exam")).toBe(true);
    }
  });

  it("squeezes, but never drops, chapters when time is short", () => {
    const result = buildRoadmap({ start: "2026-12-11", end: "2026-12-14", restWeekdays: [], focusMinutes: 25, chapters });
    expect(result.tight).toBe(true);
    expect(new Set(result.blocks.map((block) => block.chapterId)).size).toBe(4);
  });

  it("spreads a chapter's topics over its block", () => {
    const sessions = spreadTopics({ chapterId: "x", chapterTitle: "X", topics: topics(3), days: ["2026-12-11", "2026-12-12", "2026-12-13"], focusMinutes: 25 });
    expect(new Set(sessions.filter((session) => session.activity === "learn").map((session) => session.date)).size).toBe(3);
  });
});
