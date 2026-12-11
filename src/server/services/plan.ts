/**
 * Study plan builder and the sequential session list.
 *
 * `buildCoursePlan` spends ⚡1 unless `charge` is false (the seeded plan).
 * Sessions come from `buildSchedule`: weakest topic first, practice exam on
 * the last study day, exam day pinned to the exam date, 60-day cap.
 *
 * A session is unlocked when every earlier countable session is done.
 * `completePlanSession` marks one done, awards session XP once, and returns
 * the next href.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { Goal, TaskRecord } from "@/db/records";
import { kolkataDate, kolkataDayBounds } from "@/lib/dates";
import { decayScore } from "@/server/mastery/math";
import { canSpend, ENERGY_LIMITS, PLAN_ENERGY_COST } from "@/server/quota/energy";
import { PLAN_BUILT_XP, SESSION_DONE_XP } from "@/server/quota/xp";
import { buildSchedule } from "@/server/planner/schedule";
import { fail, type ServiceResult } from "@/server/http";
import { grantBonusXp } from "@/server/services/grading";

const DAY_MS = 86_400_000;

export async function buildCoursePlan(input: {
  userId: string;
  courseId: string;
  goal: Goal;
  examDate: string;
  dailyMinutes: number;
  activeWeekdays: number[];
  charge?: boolean;
}): Promise<ServiceResult<{ planId: string; sessionCount: number; energyRemaining: number }>> {
  const repo = await getRepository();
  const course = await repo.getCourse(input.courseId);
  if (!course || course.userId !== input.userId) return fail("not_found", "That course is not on your account.", 404);
  if (input.examDate < kolkataDate()) return fail("invalid_input", "Pick an exam date that is still ahead.", 400);
  if (input.activeWeekdays.length === 0) return fail("invalid_input", "Pick at least one study day.", 400);

  const user = await repo.getUser(input.userId);
  if (!user) return fail("unauthorized", "Sign in to build a plan.", 401);
  const charge = input.charge !== false;
  const bounds = kolkataDayBounds();
  const spent = await repo.listEnergy(input.userId, bounds.usedOn);
  if (charge && !canSpend(ENERGY_LIMITS[user.tier], spent.length, PLAN_ENERGY_COST)) {
    return fail("energy_exceeded", "Today's energy is used up. It refills at midnight IST.", 429);
  }

  const concepts = await repo.listConcepts(input.courseId);
  const mastery = await repo.listMastery(input.userId);
  const nowMs = Date.now();
  const topics = concepts.map((concept) => {
    const row = mastery.find((item) => item.conceptId === concept.id);
    const elapsed = row?.lastReviewedAt ? Math.max(0, (nowMs - new Date(row.lastReviewedAt).getTime()) / DAY_MS) : 0;
    return { id: concept.id, title: concept.title, solid: decayScore(row?.score ?? 0, elapsed) };
  });
  const sessions = buildSchedule({
    examDate: input.examDate,
    today: kolkataDate(),
    dailyMinutes: input.dailyMinutes,
    activeWeekdays: input.activeWeekdays,
    topics,
    goal: input.goal,
  });

  const now = new Date().toISOString();
  const planId = randomUUID();
  const tasks = sessions.map((session) => ({
    id: randomUUID(),
    planId,
    conceptId: session.conceptId,
    scheduledOn: session.scheduledOn,
    title: session.title,
    activity: session.activity,
    durationMin: session.durationMin,
    status: "planned" as const,
    sortOrder: session.sortOrder,
    completedAt: null,
    createdAt: now,
  }));
  const countable = tasks.filter((task) => task.activity !== "exam_day");

  // Reserve the energy atomically before saving anything. The check above is
  // only a fast path; parallel requests are settled here.
  let usedAfter = spent.length;
  if (charge) {
    const reserved = await repo.spendEnergy(
      {
        id: randomUUID(),
        userId: input.userId,
        documentId: null,
        reason: "plan",
        refId: planId,
        usedOn: bounds.usedOn,
        createdAt: now,
      },
      ENERGY_LIMITS[user.tier] - (PLAN_ENERGY_COST - 1),
    );
    if (!reserved.spent) return fail("energy_exceeded", "Today's energy is used up. It refills at midnight IST.", 429);
    usedAfter = reserved.used;
  }

  await repo.insertPlan(
    {
      id: planId,
      userId: input.userId,
      courseId: input.courseId,
      title: course.title,
      goal: input.goal,
      examDate: input.examDate,
      status: "active",
      dailyMinutes: input.dailyMinutes,
      totalTasks: countable.length,
      completedTasks: 0,
      createdAt: now,
      updatedAt: now,
    },
    tasks,
  );
  await repo.updateCourse(input.courseId, { examDate: input.examDate, updatedAt: now });

  if (charge) {
    await grantBonusXp({ userId: input.userId, amount: PLAN_BUILT_XP, dedupeKey: `plan:${planId}`, kind: "plan" });
  }

  const energyRemaining = quotaAfter(ENERGY_LIMITS[user.tier], usedAfter, 0);
  return { ok: true, data: { planId, sessionCount: tasks.length, energyRemaining } };
}

function quotaAfter(limit: number, used: number, cost: number): number {
  return Math.max(0, limit - used - cost);
}

export async function getCoursePlan(userId: string, courseId: string): Promise<ServiceResult<PlanView>> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That course is not on your account.", 404);
  const plan = await repo.getActivePlanForCourse(courseId);
  if (!plan) return { ok: true, data: { plan: null, sessions: [], placementDone: false } };
  const tasks = await repo.listTasks(plan.id);
  const events = await repo.listConceptEvents(userId, courseId);
  return {
    ok: true,
    data: {
      plan: {
        id: plan.id,
        title: plan.title,
        goal: plan.goal,
        examDate: plan.examDate,
        dailyMinutes: plan.dailyMinutes,
        percent: percent(tasks),
      },
      sessions: tasks.map((task) => ({
        ...publicTask(task),
        locked: isLocked(task, tasks),
      })),
      placementDone: events.some((event) => event.source === "placement"),
    },
  };
}

export async function completePlanSession(userId: string, id: string): Promise<ServiceResult<CompleteResult>> {
  const repo = await getRepository();
  const task = await repo.getTask(id);
  if (task) {
    const plan = await repo.getPlan(task.planId);
    if (!plan || plan.userId !== userId) return fail("not_found", "That session is not on your plan.", 404);
    if (isLocked(task, await repo.listTasks(plan.id))) return fail("invalid_input", "Finish the previous session first.", 400);
    if (task.status !== "done") {
      const now = new Date().toISOString();
      await repo.updateTask(task.id, { status: "done", completedAt: now });
      const tasks = await repo.listTasks(plan.id);
      const countable = tasks.filter((item) => item.activity !== "exam_day");
      const completed = countable.filter((item) => (item.id === task.id ? true : item.status === "done")).length;
      await repo.updatePlan(plan.id, {
        completedTasks: completed,
        status: completed >= countable.length ? "completed" : "active",
        updatedAt: now,
      });
    }
    const bonus = await grantBonusXp({
      userId,
      amount: SESSION_DONE_XP,
      dedupeKey: `task-done:${task.id}`,
      kind: "session",
      conceptId: task.conceptId,
    });
    const tasks = await repo.listTasks(plan.id);
    const next = tasks.find((item) => item.status !== "done" && !isLocked(item, tasks));
    return {
      ok: true,
      data: {
        percent: percent(tasks.map((item) => (item.id === task.id ? { ...item, status: "done" as const } : item))),
        ...bonus,
        nextSessionId: next?.id ?? null,
        courseId: plan.courseId,
      },
    };
  }

  const session = await repo.getSession(id);
  if (!session || session.userId !== userId) return fail("not_found", "That session is not on your plan.", 404);
  await repo.updateLearnState(session.id, { stage: "done", updatedAt: new Date().toISOString() });
  if (session.taskId) return completePlanSession(userId, session.taskId);
  const bonus = await grantBonusXp({
    userId,
    amount: SESSION_DONE_XP,
    dedupeKey: `session-done:${session.id}`,
    kind: "session",
    conceptId: session.conceptId,
  });
  const concept = await repo.getConcept(session.conceptId);
  return { ok: true, data: { percent: 0, ...bonus, nextSessionId: null, courseId: concept?.courseId ?? "" } };
}

function percent(tasks: TaskRecord[]): number {
  const countable = tasks.filter((task) => task.activity !== "exam_day");
  if (countable.length === 0) return 0;
  const done = countable.filter((task) => task.status === "done").length;
  return Math.round((done / countable.length) * 100);
}

/**
 * Nothing is locked: students are not robots (docs/PRODUCT_FLOW.md). The plan
 * suggests an order; a student may start any session. Kept as a function so
 * callers and the API shape stay the same.
 */
function isLocked(task: TaskRecord, tasks: TaskRecord[]): boolean {
  void task;
  void tasks;
  return false;
}

function publicTask(task: TaskRecord) {
  return {
    id: task.id,
    title: task.title,
    activity: task.activity,
    scheduledOn: task.scheduledOn,
    durationMin: task.durationMin,
    status: task.status,
    conceptId: task.conceptId,
    sortOrder: task.sortOrder,
  };
}

export type PlanView = {
  plan: {
    id: string;
    title: string;
    goal: Goal;
    examDate: string;
    dailyMinutes: number;
    percent: number;
  } | null;
  sessions: Array<ReturnType<typeof publicTask> & { locked: boolean }>;
  placementDone: boolean;
};

export type CompleteResult = {
  percent: number;
  xpAwarded: number;
  totalXp: number;
  level: number;
  levelUp: { from: number; to: number } | null;
  nextSessionId: string | null;
  courseId: string;
};

