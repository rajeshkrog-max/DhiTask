/**
 * Backward scheduler: 60-day cap, weakest topic first, practice exam
 * pinned to the last study day, daily budget respected.
 */
import { describe, expect, it } from "vitest";

import { addDays, weekday } from "@/lib/dates";
import { buildSchedule, minutesOn, studyWindow } from "@/server/planner/schedule";

const topics = [
  { id: "ets", title: "Electron transport", solid: 0 },
  { id: "gly", title: "Glycolysis", solid: 0.58 },
];

describe("study plan scheduler", () => {
  const base = {
    today: "2026-12-10",
    examDate: "2026-12-24",
    dailyMinutes: 60,
    activeWeekdays: [1, 2, 3, 4, 5, 6],
    topics,
    goal: "final_exam" as const,
  };

  it("starts with the weakest topic today and pins the exam", () => {
    const sessions = buildSchedule(base);
    const learns = sessions.filter((session) => session.activity === "learn");
    expect(learns[0]).toMatchObject({ conceptId: "ets", scheduledOn: "2026-12-10" });
    expect(learns[1]).toMatchObject({ conceptId: "gly", scheduledOn: "2026-12-11" });
    expect(sessions.find((session) => session.activity === "practice_exam")?.scheduledOn).toBe("2026-12-23");
    expect(sessions.at(-1)).toMatchObject({ activity: "exam_day", scheduledOn: "2026-12-24" });
  });

  it("stays inside the daily budget and skips inactive weekdays", () => {
    const sessions = buildSchedule(base);
    const days = new Set(sessions.map((session) => session.scheduledOn));
    for (const day of days) {
      expect(minutesOn(sessions, day)).toBeLessThanOrEqual(60);
      if (day !== "2026-12-24") expect(weekday(day)).not.toBe(0);
    }
    expect(sessions.some((session) => session.scheduledOn === "2026-12-13")).toBe(false);
  });

  it("does not schedule more than 60 days before a far exam", () => {
    const examDate = "2027-03-10";
    const sessions = buildSchedule({ ...base, examDate, today: "2026-12-10" });
    const earliest = studyWindow("2026-12-10", examDate, 60);
    expect(earliest).toBe(addDays(examDate, -60));
    for (const session of sessions) {
      if (session.activity === "exam_day") continue;
      expect(session.scheduledOn >= earliest).toBe(true);
      expect(session.scheduledOn < examDate).toBe(true);
    }
    expect(sessions.at(-1)?.scheduledOn).toBe(examDate);
  });

  it("drops the practice exam for just learning and keeps learn + quiz for a short quiz", () => {
    const learning = buildSchedule({ ...base, goal: "just_learning" });
    expect(learning.some((session) => session.activity === "practice_exam")).toBe(false);
    expect(learning.some((session) => session.activity === "flashcards")).toBe(true);

    const quiz = buildSchedule({ ...base, goal: "short_quiz" });
    const kinds = new Set(quiz.map((session) => session.activity));
    expect(kinds.has("flashcards")).toBe(false);
    expect(kinds.has("practice_exam")).toBe(false);
    expect(kinds.has("learn")).toBe(true);
    expect(kinds.has("quiz")).toBe(true);
  });

  it("keeps the weakest learn when the budget is a single tight day", () => {
    const sessions = buildSchedule({
      ...base,
      today: "2026-12-23",
      examDate: "2026-12-24",
      dailyMinutes: 30,
      activeWeekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    const learns = sessions.filter((session) => session.activity === "learn");
    expect(learns).toHaveLength(1);
    expect(learns[0]?.conceptId).toBe("ets");
    expect(minutesOn(sessions, "2026-12-23")).toBeLessThanOrEqual(30);
    expect(sessions.at(-1)?.activity).toBe("exam_day");
  });

  it("unlock order is calendar order, weakest learn first", () => {
    const sessions = buildSchedule(base);
    const orders = sessions.map((session) => session.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(orders.length);
    expect(sessions[0]?.conceptId).toBe("ets");
  });
});
