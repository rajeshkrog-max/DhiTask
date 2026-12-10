/**
 * Backward study-plan scheduler.
 *
 * Responsibility: turn an exam date, a weekly rhythm, and topic mastery
 * into an ordered list of sessions. No database access.
 *
 * Window:
 *   start = max(today, examDate - 60 days)
 *   study days = dates in [start, examDate) whose weekday is selected
 *   Exam day itself is always pinned to `examDate`, even if that weekday
 *   is toggled off — the paper does not move.
 *
 * The plan is anchored on the exam (backward scheduling):
 *   1. Practice exam, when the goal includes one, is reserved on the last
 *      study day and its length is capped at the daily budget.
 *   2. Learning blocks are packed from the first study day forward into
 *      the minutes that remain, weakest topic first.
 *   3. If the blocks do not fit, drop flashcards of the strongest topics,
 *      then quizzes, then extra learns, always trying to keep the weakest
 *      topic's learn session. A single block longer than the daily budget
 *      is shortened to the budget so it can still land.
 *
 * Goal → blocks per topic, then the course finale:
 *   short_quiz     learn, quiz
 *   test           learn, flashcards, quiz, practice exam
 *   final_exam     learn, flashcards, quiz, practice exam
 *   just_learning  learn, flashcards
 *   every goal     exam day on the exam date
 *
 * Sessions are sequentially unlocked by `sortOrder` (the service treats
 * the first unfinished row as the only open one).
 */

import { addDays, daysBetween, eachDate, maxDate, weekday } from "@/lib/dates";

export const PLAN_HORIZON_DAYS = 60;

export const SESSION_MINUTES = {
  learn: 25,
  flashcards: 15,
  quiz: 20,
  practice_exam: 40,
  exam_day: 0,
} as const;

export type PlanGoal = "short_quiz" | "test" | "final_exam" | "just_learning";
export type SessionActivity = "learn" | "flashcards" | "quiz" | "practice_exam" | "exam_day";

export type ScheduleTopic = {
  id: string;
  title: string;
  /** 0–1 mastery. Lower is scheduled sooner. */
  solid: number;
};

export type ScheduleInput = {
  examDate: string;
  today: string;
  /** Minutes the student can give on an active day. */
  dailyMinutes: number;
  /** 0 Sunday … 6 Saturday. */
  activeWeekdays: number[];
  topics: ScheduleTopic[];
  goal: PlanGoal;
  horizonCapDays?: number;
};

export type ScheduledSession = {
  conceptId: string | null;
  title: string;
  activity: SessionActivity;
  durationMin: number;
  scheduledOn: string;
  sortOrder: number;
};

type Block = {
  conceptId: string | null;
  title: string;
  activity: Exclude<SessionActivity, "exam_day">;
  durationMin: number;
};

const GOAL_ACTIVITIES: Record<PlanGoal, Array<"learn" | "flashcards" | "quiz">> = {
  short_quiz: ["learn", "quiz"],
  test: ["learn", "flashcards", "quiz"],
  final_exam: ["learn", "flashcards", "quiz"],
  just_learning: ["learn", "flashcards"],
};

function wantsPractice(goal: PlanGoal): boolean {
  return goal === "test" || goal === "final_exam";
}

function activityTitle(activity: SessionActivity, topicTitle: string | null): string {
  if (activity === "learn") return `Learn with Dhi · ${topicTitle}`;
  if (activity === "flashcards") return `Flashcards · ${topicTitle}`;
  if (activity === "quiz") return `Quiz · ${topicTitle}`;
  if (activity === "practice_exam") return "Practice exam";
  return "Exam day";
}

export function studyWindow(today: string, examDate: string, horizonCapDays: number = PLAN_HORIZON_DAYS): string {
  if (examDate <= today) return today;
  const back = Math.min(horizonCapDays, daysBetween(today, examDate));
  return maxDate(today, addDays(examDate, -back));
}

export function studyDaysBetween(start: string, examDate: string, activeWeekdays: number[]): string[] {
  if (examDate <= start) return [];
  const last = addDays(examDate, -1);
  const active = new Set(activeWeekdays);
  return eachDate(start, last).filter((iso) => active.has(weekday(iso)));
}

function sortedTopics(topics: ScheduleTopic[]): ScheduleTopic[] {
  return [...topics].sort((a, b) => a.solid - b.solid || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

function capMinutes(minutes: number, dailyMinutes: number): number {
  if (dailyMinutes <= 0) return 0;
  return Math.min(minutes, dailyMinutes);
}

function learningBlocks(input: ScheduleInput, dailyMinutes: number): Block[] {
  const blocks: Block[] = [];
  for (const topic of sortedTopics(input.topics)) {
    for (const activity of GOAL_ACTIVITIES[input.goal]) {
      blocks.push({
        conceptId: topic.id,
        title: activityTitle(activity, topic.title),
        activity,
        durationMin: capMinutes(SESSION_MINUTES[activity], dailyMinutes),
      });
    }
  }
  return blocks.filter((block) => block.durationMin > 0);
}

function pack(blocks: Block[], days: string[], dailyMinutes: number, reservedOnLastDay: number): {
  placed: Array<{ block: Block; date: string }>;
  unpacked: number;
} {
  if (days.length === 0 || dailyMinutes <= 0) return { placed: [], unpacked: blocks.length };
  const room = days.map(() => dailyMinutes);
  room[room.length - 1] = Math.max(0, room[room.length - 1] - reservedOnLastDay);
  const placed: Array<{ block: Block; date: string }> = [];
  let dayIndex = 0;
  for (const block of blocks) {
    while (dayIndex < days.length && room[dayIndex] < block.durationMin) dayIndex += 1;
    if (dayIndex >= days.length) return { placed, unpacked: blocks.length - placed.length };
    room[dayIndex] -= block.durationMin;
    placed.push({ block, date: days[dayIndex] });
  }
  return { placed, unpacked: 0 };
}

function fits(blocks: Block[], days: string[], dailyMinutes: number, reserved: number): boolean {
  return pack(blocks, days, dailyMinutes, reserved).unpacked === 0;
}

function trimToCapacity(blocks: Block[], days: string[], dailyMinutes: number, reserved: number): Block[] {
  const kept = [...blocks];
  const dropLast = (activity: Block["activity"], keepAtLeast = 0) => {
    while (!fits(kept, days, dailyMinutes, reserved)) {
      const matching = kept.filter((block) => block.activity === activity).length;
      if (matching <= keepAtLeast) return;
      for (let index = kept.length - 1; index >= 0; index -= 1) {
        if (kept[index]?.activity === activity) {
          kept.splice(index, 1);
          break;
        }
      }
    }
  };
  dropLast("flashcards");
  dropLast("quiz");
  dropLast("learn", 1);
  while (!fits(kept, days, dailyMinutes, reserved) && kept.length > 0) {
    kept.pop();
  }
  return kept;
}

export function buildSchedule(input: ScheduleInput): ScheduledSession[] {
  const dailyMinutes = Math.max(0, Math.floor(input.dailyMinutes));
  const horizon = input.horizonCapDays ?? PLAN_HORIZON_DAYS;
  const start = studyWindow(input.today, input.examDate, horizon);
  const days = studyDaysBetween(start, input.examDate, input.activeWeekdays);
  const practice = wantsPractice(input.goal) && days.length > 0 && dailyMinutes > 0;
  let practiceMinutes = practice ? capMinutes(SESSION_MINUTES.practice_exam, dailyMinutes) : 0;

  const desired = learningBlocks(input, dailyMinutes);
  const weakestLearn = desired.find((block) => block.activity === "learn");
  // Learning the weakest topic wins when the practice exam would consume
  // the only minutes left in the window.
  if (weakestLearn && !trimToCapacity(desired, days, dailyMinutes, practiceMinutes).some((block) => block.conceptId === weakestLearn.conceptId && block.activity === "learn")) {
    practiceMinutes = 0;
  }

  const blocks = trimToCapacity(desired, days, dailyMinutes, practiceMinutes);
  const packed = pack(blocks, days, dailyMinutes, practiceMinutes);

  const sessions: ScheduledSession[] = packed.placed.map((item) => ({
    conceptId: item.block.conceptId,
    title: item.block.title,
    activity: item.block.activity,
    durationMin: item.block.durationMin,
    scheduledOn: item.date,
    sortOrder: 0,
  }));

  if (practiceMinutes > 0 && days.length > 0) {
    sessions.push({
      conceptId: null,
      title: activityTitle("practice_exam", null),
      activity: "practice_exam",
      durationMin: practiceMinutes,
      scheduledOn: days[days.length - 1],
      sortOrder: 0,
    });
  }

  sessions.push({
    conceptId: null,
    title: "Exam day",
    activity: "exam_day",
    durationMin: 0,
    scheduledOn: input.examDate,
    sortOrder: 0,
  });

  sessions.sort((a, b) => a.scheduledOn.localeCompare(b.scheduledOn) || activityRank(a.activity) - activityRank(b.activity));
  return sessions.map((session, index) => ({ ...session, sortOrder: index }));
}

function activityRank(activity: SessionActivity): number {
  if (activity === "learn") return 0;
  if (activity === "flashcards") return 1;
  if (activity === "quiz") return 2;
  if (activity === "practice_exam") return 3;
  return 4;
}

/** Sum of durations on one calendar day. Used by tests and the confirm step. */
export function minutesOn(sessions: ScheduledSession[], iso: string): number {
  return sessions.filter((session) => session.scheduledOn === iso).reduce((sum, session) => sum + session.durationMin, 0);
}
