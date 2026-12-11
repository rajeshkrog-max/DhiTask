/**
 * The student's study calendar: the 7-day trial, the full roadmap, rolling
 * missed days forward, the week report and the calendar view.
 *
 * Storage: every chapter on the calendar has one active plan (`study_plans`,
 * kind trial or chapter) with day-level tasks. Replaced plans go back to
 * `draft`. Settings live on the student profile (`trial`, `roadmap`) so Dhi
 * can rebalance later. The planning maths is in src/server/planner/roadmap.ts.
 *
 * A task counts as done when the student finished it from the calendar OR did
 * the same step from the chapter page (`chapterProgress`), so the two never
 * disagree.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { z } from "zod";

import { getRepository } from "@/db";
import type { CourseRecord, PlanRecord, TaskRecord } from "@/db/records";
import { addDays, daysBetween, eachDate, kolkataDate, kolkataDateFromInstant, weekday } from "@/lib/dates";
import { FOCUS_MINUTES, STUDY_TIMES } from "@/lib/student-options";
import { canonicalSubject, subjectStyle } from "@/lib/subjects";
import { fail, type ServiceResult } from "@/server/http";
import { buildRoadmap, spreadTopics, studyDays, trialPlan, type PlannedSession, type RoadmapChapterInput } from "@/server/planner/roadmap";
import { chapterProgress, type TopicDTO } from "@/server/services/chapters";
import { patchStudentProfile } from "@/server/services/profile";

const ACTIVITY_STEP: Partial<Record<TaskRecord["activity"], keyof TopicDTO["steps"]>> = { learn: "learn", flashcards: "cards", quiz: "test" };

async function deactivate(courseId: string) {
  const repo = await getRepository();
  const plan = await repo.getActivePlanForCourse(courseId);
  if (plan) await repo.updatePlan(plan.id, { status: "draft", updatedAt: new Date().toISOString() });
}

async function savePlan(userId: string, course: CourseRecord, kind: "trial" | "chapter", title: string, endDate: string, dailyMinutes: number, sessions: PlannedSession[]) {
  const repo = await getRepository();
  await deactivate(course.id);
  const progress = await chapterProgress(userId, course);
  const now = new Date().toISOString();
  const planId = randomUUID();
  const tasks: TaskRecord[] = sessions.map((session, index) => {
    const topic = progress.topics.find((item) => item.id === session.conceptId);
    const step = ACTIVITY_STEP[session.activity];
    // Steps already done (e.g. on the chapter page) start ticked.
    const already = Boolean(topic && step && (step === "test" ? topic.steps.test.done : topic.steps[step]));
    return {
      id: randomUUID(),
      planId,
      conceptId: session.conceptId,
      scheduledOn: session.date,
      title: session.title,
      activity: session.activity,
      durationMin: session.durationMin,
      status: already ? "done" : "planned",
      sortOrder: index,
      completedAt: already ? now : null,
      createdAt: now,
    };
  });
  const plan: PlanRecord = {
    id: planId,
    userId,
    courseId: course.id,
    title,
    goal: kind === "trial" ? "just_learning" : "final_exam",
    examDate: endDate,
    status: "active",
    kind,
    dailyMinutes,
    totalTasks: tasks.length,
    completedTasks: tasks.filter((task) => task.status === "done").length,
    createdAt: now,
    updatedAt: now,
  };
  await repo.insertPlan(plan, tasks);
  return plan;
}

export const trialInputSchema = z.object({
  courseId: z.string().min(1),
  studyTime: z.enum(STUDY_TIMES.map((item) => item.id) as [string, ...string[]]).optional(),
  focusMinutes: z.number().int().refine((value) => (FOCUS_MINUTES as readonly number[]).includes(value)).optional(),
});

/** Start (or restart) the 7-day trial on one chapter with notes. */
export async function startTrial(userId: string, input: unknown): Promise<ServiceResult<{ start: string; end: string; sessions: number }>> {
  const parsed = trialInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Pick a chapter for your 7 days.", 400);
  const repo = await getRepository();
  const course = await repo.getCourse(parsed.data.courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  const concepts = (await repo.listConcepts(course.id)).sort((a, b) => a.sortOrder - b.sortOrder);
  if (concepts.length === 0) return fail("invalid_input", "This chapter needs notes first. Upload them or pick a ready chapter.", 400);
  const profile = await repo.getStudentProfile(userId);
  const focus = parsed.data.focusMinutes ?? profile?.focusMinutes ?? 25;
  const start = kolkataDate();
  const end = addDays(start, 6);
  const sessions = trialPlan({ chapterId: course.id, chapterTitle: course.title, topics: concepts.map((concept) => ({ id: concept.id, title: concept.title })), start, focusMinutes: focus });
  // A trial replaces any earlier trial.
  if (profile?.trial && profile.trial.courseId !== course.id) await deactivate(profile.trial.courseId);
  await savePlan(userId, course, "trial", `7 days with Dhi · ${course.title}`, addDays(end, 1), focus * 2, sessions);
  await patchStudentProfile(userId, { trial: { courseId: course.id, start, end }, focusMinutes: focus, studyTime: parsed.data.studyTime ?? profile?.studyTime ?? null });
  return { ok: true, data: { start, end, sessions: sessions.length } };
}

export const roadmapInputSchema = z.object({
  mode: z.enum(["exam", "days"]),
  /** Exam date (mode exam) — must be after today. */
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** How many days to plan (mode days): 1 = just today. */
  days: z.number().int().min(1).max(120).optional(),
  restWeekdays: z.array(z.number().int().min(0).max(6)).max(6).default([]),
  focusMinutes: z.number().int().refine((value) => (FOCUS_MINUTES as readonly number[]).includes(value)).optional(),
  chapters: z.array(z.object({ id: z.string().min(1), weak: z.boolean().default(false), days: z.number().int().min(1).max(60).nullable().optional() })).min(1).max(60),
});

export type RoadmapPreview = {
  start: string;
  end: string;
  studyDays: number;
  daysLeft: number;
  tight: boolean;
  blocks: { chapterId: string; title: string; subject: string; color: string; from: string; to: string; days: number }[];
  revisionDays: string[];
  perDayMinutes: number;
};

async function roadmapFor(userId: string, input: z.infer<typeof roadmapInputSchema>) {
  const repo = await getRepository();
  const start = kolkataDate();
  let end: string;
  if (input.mode === "exam") {
    if (!input.examDate || input.examDate <= start) return fail("invalid_input", "Pick an exam date after today.", 400);
    end = input.examDate;
  } else {
    end = addDays(start, input.days ?? 7);
  }
  const chapters: RoadmapChapterInput[] = [];
  const courses: CourseRecord[] = [];
  for (const item of input.chapters) {
    const course = await repo.getCourse(item.id);
    if (!course || course.userId !== userId) return fail("not_found", "One of those chapters is not on your account.", 404);
    const concepts = (await repo.listConcepts(course.id)).sort((a, b) => a.sortOrder - b.sortOrder);
    courses.push(course);
    chapters.push({
      id: course.id,
      title: course.title,
      subject: canonicalSubject(course.subject),
      topics: concepts.map((concept) => ({ id: concept.id, title: concept.title })),
      weak: item.weak,
      days: item.days ?? null,
    });
  }
  const profile = await repo.getStudentProfile(userId);
  const focus = input.focusMinutes ?? profile?.focusMinutes ?? 25;
  const result = buildRoadmap({ start, end, restWeekdays: input.restWeekdays, focusMinutes: focus, chapters });
  return { ok: true as const, data: { start, end, focus, result, courses, chapters } };
}

export async function previewRoadmap(userId: string, input: unknown): Promise<ServiceResult<RoadmapPreview>> {
  const parsed = roadmapInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues[0]?.message ?? "Check the plan details.", 400);
  const built = await roadmapFor(userId, parsed.data);
  if (!built.ok) return built;
  const { start, end, result } = built.data;
  const perDay = new Map<string, number>();
  for (const session of result.sessions) perDay.set(session.date, (perDay.get(session.date) ?? 0) + session.durationMin);
  const busiest = Math.max(0, ...perDay.values());
  return {
    ok: true,
    data: {
      start,
      end,
      studyDays: result.studyDays,
      daysLeft: daysBetween(start, end),
      tight: result.tight,
      blocks: result.blocks.map((block) => ({ ...block, color: subjectStyle(block.subject).color })),
      revisionDays: result.revisionDays,
      perDayMinutes: busiest,
    },
  };
}

/** Save the full roadmap: one plan per chapter, replacing older plans for those chapters. */
export async function saveRoadmap(userId: string, input: unknown): Promise<ServiceResult<RoadmapPreview>> {
  const parsed = roadmapInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues[0]?.message ?? "Check the plan details.", 400);
  const built = await roadmapFor(userId, parsed.data);
  if (!built.ok) return built;
  const { start, end, focus, result, courses } = built.data;
  for (const course of courses) {
    const sessions = result.sessions.filter((session) => session.chapterId === course.id);
    await savePlan(userId, course, "chapter", `${course.title} · roadmap`, end, focus * 2, sessions);
  }
  await patchStudentProfile(userId, {
    focusMinutes: focus,
    roadmap: {
      mode: parsed.data.mode,
      start,
      end,
      restWeekdays: parsed.data.restWeekdays,
      chapters: parsed.data.chapters.map((chapter) => ({ id: chapter.id, weak: chapter.weak, days: chapter.days ?? null })),
      createdAt: new Date().toISOString(),
    },
  });
  return previewRoadmap(userId, parsed.data);
}

/**
 * A planned chapter just got its notes: re-plan its sessions inside the same
 * days it already had on the calendar (from today on).
 */
export async function replanChapterInPlace(userId: string, courseId: string): Promise<void> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  const plan = await repo.getActivePlanForCourse(courseId);
  if (!course || !plan || plan.userId !== userId) return;
  const today = kolkataDate();
  const tasks = (await repo.listTasks(plan.id)).filter((task) => task.status !== "done" && task.activity !== "practice_exam");
  const days = [...new Set(tasks.map((task) => (task.scheduledOn < today ? today : task.scheduledOn)))].sort();
  if (days.length === 0) return;
  const concepts = (await repo.listConcepts(course.id)).sort((a, b) => a.sortOrder - b.sortOrder);
  const keep = (await repo.listTasks(plan.id)).filter((task) => task.activity === "practice_exam");
  const profile = await repo.getStudentProfile(userId);
  const sessions = spreadTopics({
    chapterId: course.id,
    chapterTitle: course.title,
    topics: concepts.map((concept) => ({ id: concept.id, title: concept.title })),
    days,
    focusMinutes: profile?.focusMinutes ?? 25,
  });
  const extra = keep.map((task, index) => ({ chapterId: course.id, conceptId: task.conceptId, activity: "practice_exam" as const, title: task.title, durationMin: task.durationMin, date: task.scheduledOn, sortOrder: sessions.length + index }));
  await savePlan(userId, course, plan.kind ?? "chapter", plan.title, plan.examDate, plan.dailyMinutes, [...sessions, ...extra]);
}

export type CalendarItem = {
  taskId: string;
  chapterId: string;
  chapterTitle: string;
  subject: string;
  color: string;
  soft: string;
  activity: TaskRecord["activity"];
  title: string;
  durationMin: number;
  status: "done" | "planned" | "missed";
};

export type CalendarDTO = {
  today: string;
  days: { date: string; items: CalendarItem[] }[];
  subjects: { name: string; color: string }[];
  trial: { courseId: string; start: string; end: string; day: number; finished: boolean } | null;
  roadmap: { mode: "exam" | "days"; end: string; daysLeft: number } | null;
  missed: number;
  studiedDates: string[];
  hasPlan: boolean;
};

/** Everything on the student's calendar between two dates (inclusive). */
export async function getCalendar(userId: string, from?: string, to?: string): Promise<ServiceResult<CalendarDTO>> {
  const repo = await getRepository();
  const today = kolkataDate();
  const plans = (await repo.listPlans(userId)).filter((plan) => plan.status === "active" || plan.status === "completed");
  const items: (CalendarItem & { date: string })[] = [];
  const subjects = new Map<string, string>();
  for (const plan of plans) {
    const course = await repo.getCourse(plan.courseId);
    if (!course) continue;
    const progress = await chapterProgress(userId, course);
    const subject = canonicalSubject(course.subject);
    const style = subjectStyle(subject);
    subjects.set(subject, style.color);
    for (const task of await repo.listTasks(plan.id)) {
      if (task.activity === "exam_day") continue;
      let done = task.status === "done";
      const step = ACTIVITY_STEP[task.activity];
      const topic = progress.topics.find((item) => item.id === task.conceptId);
      if (!done && topic && step && (step === "test" ? topic.steps.test.done : topic.steps[step])) {
        done = true;
        await repo.updateTask(task.id, { status: "done", completedAt: new Date().toISOString() });
      }
      if (from && task.scheduledOn < from) continue;
      if (to && task.scheduledOn > to) continue;
      items.push({
        taskId: task.id,
        chapterId: course.id,
        chapterTitle: course.title,
        subject,
        color: style.color,
        soft: style.soft,
        activity: task.activity,
        title: task.title,
        durationMin: task.durationMin,
        status: done ? "done" : task.scheduledOn < today ? "missed" : "planned",
        date: task.scheduledOn,
      });
    }
  }
  const byDate = new Map<string, CalendarItem[]>();
  for (const item of items.sort((a, b) => a.date.localeCompare(b.date))) {
    const { date, ...rest } = item;
    byDate.set(date, [...(byDate.get(date) ?? []), rest]);
  }
  const profile = await repo.getStudentProfile(userId);
  const trial = profile?.trial ?? null;
  const trialPlanActive = trial ? plans.some((plan) => plan.courseId === trial.courseId && plan.kind === "trial") : false;
  const xp = await repo.listXp(userId);
  const studied = [...new Set(xp.filter((event) => event.amount > 0).map((event) => kolkataDateFromInstant(event.createdAt)))].sort();
  return {
    ok: true,
    data: {
      today,
      days: [...byDate.entries()].map(([date, list]) => ({ date, items: list })),
      subjects: [...subjects.entries()].map(([name, color]) => ({ name, color })),
      trial:
        trial && trialPlanActive
          ? { courseId: trial.courseId, start: trial.start, end: trial.end, day: Math.min(7, Math.max(1, daysBetween(trial.start, today) + 1)), finished: today > trial.end }
          : null,
      roadmap: profile?.roadmap ? { mode: profile.roadmap.mode, end: profile.roadmap.end, daysLeft: Math.max(0, daysBetween(today, profile.roadmap.end)) } : null,
      missed: items.filter((item) => item.status === "missed").length,
      studiedDates: studied,
      hasPlan: items.length > 0,
    },
  };
}

/**
 * Missed days are never failures: move every unfinished past session forward,
 * keeping their order and grouping, starting today. Sessions after the end of
 * the window are packed into the last days.
 */
export async function rollForward(userId: string): Promise<ServiceResult<{ moved: number }>> {
  const repo = await getRepository();
  const today = kolkataDate();
  const profile = await repo.getStudentProfile(userId);
  const rest = new Set(profile?.roadmap?.restWeekdays ?? []);
  let moved = 0;
  for (const plan of (await repo.listPlans(userId)).filter((item) => item.status === "active")) {
    const tasks = (await repo.listTasks(plan.id)).filter((task) => task.status !== "done" && task.activity !== "exam_day").sort((a, b) => a.sortOrder - b.sortOrder);
    if (!tasks.some((task) => task.scheduledOn < today)) continue;
    const oldDates = [...new Set(tasks.map((task) => task.scheduledOn))].sort();
    const last = addDays(plan.examDate, -1) >= today ? addDays(plan.examDate, -1) : addDays(today, oldDates.length - 1);
    const available = eachDate(today, last).filter((iso) => !rest.has(weekday(iso)));
    if (available.length === 0) available.push(today);
    const mapping = new Map<string, string>();
    oldDates.forEach((date, index) => mapping.set(date, available[Math.min(index, available.length - 1)]!));
    for (const task of tasks) {
      const next = mapping.get(task.scheduledOn)!;
      if (next !== task.scheduledOn) {
        await repo.updateTask(task.id, { scheduledOn: next });
        moved += 1;
      }
    }
  }
  return { ok: true, data: { moved } };
}

export type WeekReportDTO = {
  chapterTitle: string;
  subject: string;
  daysStudied: number;
  stepsDone: number;
  stepsTotal: number;
  testScore: number | null;
  strong: string[];
  weak: string[];
  /** Minutes a day the student really managed, averaged over days they studied. */
  minutesPerDay: number;
  /** What Dhi suggests for the full plan. */
  suggestedFocus: number;
  bestTime: string | null;
  lines: string[];
};

export async function weekReport(userId: string): Promise<ServiceResult<WeekReportDTO>> {
  const repo = await getRepository();
  const profile = await repo.getStudentProfile(userId);
  const trial = profile?.trial;
  if (!trial) return fail("not_found", "Start a 7-day plan first.", 404);
  const course = await repo.getCourse(trial.courseId);
  if (!course) return fail("not_found", "The trial chapter is gone.", 404);
  const plan = (await repo.listPlans(userId)).find((item) => item.courseId === course.id && item.kind === "trial" && item.status !== "draft");
  const tasks = plan ? await repo.listTasks(plan.id) : [];
  const done = tasks.filter((task) => task.status === "done" && task.completedAt);
  const days = new Set(done.map((task) => kolkataDateFromInstant(task.completedAt!)));
  const minutesPerDay = days.size === 0 ? 0 : Math.round(done.reduce((sum, task) => sum + task.durationMin, 0) / days.size);
  const hours = done.map((task) => Number(new Date(task.completedAt!).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })));
  const buckets: Record<string, number> = {};
  for (const hour of hours) {
    const label = hour < 9 ? "Early morning" : hour < 16 ? "After school" : hour < 20 ? "Evening" : "Night";
    buckets[label] = (buckets[label] ?? 0) + 1;
  }
  const bestTime = Object.entries(buckets).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const progress = await chapterProgress(userId, course);
  const scores = progress.topics.map((topic) => topic.steps.test.score).filter((score): score is number => score !== null);
  const testScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const strong = progress.topics.filter((topic) => topic.state === "strong").map((topic) => topic.title);
  const weak = progress.topics.filter((topic) => topic.state === "weak").map((topic) => topic.title);
  const focus = profile?.focusMinutes ?? 25;
  // Grow gently: what they really managed, plus a little, never above what they said.
  const stated = profile?.dailyMinutes ?? 60;
  const suggested = Math.min(stated, Math.max(20, Math.round((minutesPerDay || focus) * 1.25 / 5) * 5));
  const lines: string[] = [];
  lines.push(days.size >= 5 ? `You showed up ${days.size} of 7 days. That's real consistency.` : days.size > 0 ? `You studied on ${days.size} day${days.size === 1 ? "" : "s"}. Every day you showed up counts.` : "This week was hard to start, and that's okay. We'll begin smaller.");
  if (testScore !== null) lines.push(testScore >= 75 ? `Your tests averaged ${testScore}%. You understand this well.` : `Your tests averaged ${testScore}%. We'll revisit the weak topics before moving on.`);
  if (bestTime) lines.push(`You did your best work in the ${bestTime.toLowerCase()}. I'll keep your plan there.`);
  lines.push(`I suggest about ${suggested} minutes a day to start, in ${focus}-minute sessions.`);
  return {
    ok: true,
    data: {
      chapterTitle: course.title,
      subject: canonicalSubject(course.subject),
      daysStudied: days.size,
      stepsDone: progress.done,
      stepsTotal: progress.total,
      testScore,
      strong,
      weak,
      minutesPerDay,
      suggestedFocus: suggested,
      bestTime,
      lines,
    },
  };
}

export { studyDays };
