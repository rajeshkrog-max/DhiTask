/**
 * Workspace reads: who is signed in, the course map, mastery, energy.
 *
 * `prepareWorkspace` also drops the demo PDF into storage and builds the
 * seeded study plan once, using the same scheduler as the wizard and without
 * spending energy. Later calls see the rows and do nothing.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository, isDatabaseConfigured } from "@/db";
import type { DhiriseRepository } from "@/db/repository";
import type { UserRecord } from "@/db/records";
import { DEMO_COURSE_ID, DEMO_STORAGE_KEY } from "@/lib/demo-ids";
import { daysBetween, daysUntilLabel, kolkataDate, kolkataDateFromInstant, kolkataDayBounds } from "@/lib/dates";
import { isBetterAuthConfigured } from "@/server/auth/better-auth";
import { getCurrentUser } from "@/server/auth/session";
import { courseSolid, decayScore, solidPercent } from "@/server/mastery/math";
import { ENERGY_LIMITS, PRO_ANSWER_LIMITS, quotaRemaining } from "@/server/quota/energy";
import { computeStreak, levelFromXp } from "@/server/quota/xp";
import { buildSchedule } from "@/server/planner/schedule";
import { fail, type ServiceResult } from "@/server/http";
import { getStorage } from "@/storage";
import { buildTextPdf } from "@/storage/minimal-pdf";
import { DEMO_PAGE_TEXT } from "@/db/seed";

const DAY_MS = 86_400_000;

let prepareChain: Promise<void> = Promise.resolve();

export function prepareWorkspace(): Promise<DhiriseRepository> {
  const run = prepareChain.then(() => prepareWorkspaceOnce());
  prepareChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function prepareWorkspaceOnce(): Promise<DhiriseRepository> {
  const repo = await getRepository();
  const storage = getStorage();
  const existing = await storage.get(DEMO_STORAGE_KEY);
  if (!existing) {
    const pdf = buildTextPdf(DEMO_PAGE_TEXT.map((page) => page.text));
    await storage.put(DEMO_STORAGE_KEY, pdf, "application/pdf");
  }
  const plan = await repo.getActivePlanForCourse(DEMO_COURSE_ID);
  if (!plan) {
    const course = await repo.getCourse(DEMO_COURSE_ID);
    const user = await repo.getUser(course?.userId ?? "");
    if (course && user) {
      const today = kolkataDate();
      const sessions = buildSchedule({
        examDate: course.examDate,
        today,
        dailyMinutes: 60,
        activeWeekdays: [1, 2, 3, 4, 5, 6],
        topics: (await visibleTopics(repo, user.id, course.id)).map((topic) => ({
          id: topic.id,
          title: topic.title,
          solid: topic.solidScore,
        })),
        goal: "final_exam",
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
      await repo.insertPlan(
        {
          id: planId,
          userId: user.id,
          courseId: course.id,
          title: "Biology study plan",
          goal: "final_exam",
          examDate: course.examDate,
          status: "active",
          dailyMinutes: 60,
          totalTasks: countable.length,
          completedTasks: 0,
          createdAt: now,
          updatedAt: now,
        },
        tasks,
      );
    }
  }
  return repo;
}

async function visibleTopics(repo: DhiriseRepository, userId: string, courseId: string) {
  const concepts = await repo.listConcepts(courseId);
  const mastery = await repo.listMastery(userId);
  const now = Date.now();
  return concepts.map((concept) => {
    const row = mastery.find((item) => item.conceptId === concept.id);
    const elapsed = row?.lastReviewedAt ? Math.max(0, (now - new Date(row.lastReviewedAt).getTime()) / DAY_MS) : 0;
    const solidScore = decayScore(row?.score ?? 0, elapsed);
    return { ...concept, solidScore, reviewCount: row?.reviewCount ?? 0 };
  });
}

export async function getMe(): Promise<ServiceResult<MeDTO>> {
  await prepareWorkspace();
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized", "Sign in to open DHIRISE.", 401);
  return { ok: true, data: await profile(user) };
}

async function profile(user: UserRecord): Promise<MeDTO> {
  const repo = await getRepository();
  const bounds = kolkataDayBounds();
  const [xpEvents, energy, proCount, student] = await Promise.all([
    repo.listXp(user.id),
    repo.listEnergy(user.id, bounds.usedOn),
    repo.countProMessages(user.id, bounds.from, bounds.to),
    repo.getStudentProfile(user.id),
  ]);
  const totalXp = xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const days = [...new Set(xpEvents.filter((event) => event.amount > 0).map((event) => kolkataDateFromInstant(event.createdAt)))];
  const energyLimit = ENERGY_LIMITS[user.tier];
  const proLimit = PRO_ANSWER_LIMITS[user.tier];
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      tier: user.tier,
      language: user.languageMode,
      callName: student?.callName ?? null,
      studentCode: student?.studentCode ?? null,
    },
    onboarded: Boolean(student?.onboardedAt),
    energy: { remaining: quotaRemaining(energyLimit, energy.length), limit: energyLimit, used: energy.length },
    proAnswers: { remaining: quotaRemaining(proLimit, proCount), limit: proLimit, used: proCount },
    xp: totalXp,
    level: levelFromXp(totalXp).level,
    streak: computeStreak(days, bounds.usedOn),
    database: isDatabaseConfigured() ? "postgres" : "json",
    auth: isBetterAuthConfigured() ? "better-auth" : "demo",
  };
}

export async function getCourseMap(userId: string, courseId: string): Promise<ServiceResult<CourseMapDTO>> {
  const repo = await prepareWorkspace();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That course is not on your account.", 404);
  const [topics, documents, materials, plan, events] = await Promise.all([
    visibleTopics(repo, userId, courseId),
    repo.listDocuments(courseId),
    repo.listMaterials(courseId),
    repo.getActivePlanForCourse(courseId),
    repo.listConceptEvents(userId, courseId),
  ]);
  const tasks = plan ? await repo.listTasks(plan.id) : [];
  const solidScores = topics.map((topic) => topic.solidScore);
  const weakest = [...topics].sort((a, b) => a.solidScore - b.solidScore || a.sortOrder - b.sortOrder)[0] ?? null;
  const today = kolkataDate();
  const me = await profile(await repo.getUser(userId).then((user) => user!));
  const countable = tasks.filter((task) => task.activity !== "exam_day");
  const done = countable.filter((task) => task.status === "done").length;

  return {
    ok: true,
    data: {
      course: {
        id: course.id,
        title: course.title,
        examTrack: course.examTrack,
        subject: course.subject,
        classLevel: course.classLevel,
        examDate: course.examDate,
        examLabel: daysUntilLabel(today, course.examDate),
        daysToExam: daysBetween(today, course.examDate),
        solid: solidPercent(courseSolid(solidScores)),
        topicCount: topics.length,
      },
      solid: solidPercent(courseSolid(solidScores)),
      topicCount: topics.length,
      weakest: weakest
        ? { id: weakest.id, title: weakest.title, solid: solidPercent(weakest.solidScore) }
        : null,
      topics: topics.map((topic) => {
        const document = documents.find((item) => item.id === topic.documentId);
        return {
          id: topic.id,
          title: topic.title,
          summary: topic.summary,
          solid: solidPercent(topic.solidScore),
          pageStart: topic.pageStart,
          pageEnd: topic.pageEnd,
          documentId: topic.documentId,
          documentTitle: document?.title ?? "Notes",
          openChecks: topic.reviewCount === 0 ? 1 : 0,
          materials: materials.filter((material) => material.conceptId === topic.id).map((material) => ({
            id: material.id,
            kind: material.kind,
            title: material.title,
          })),
        };
      }),
      placementDone: events.some((event) => event.source === "placement"),
      plan: plan
        ? {
            id: plan.id,
            title: plan.title,
            percent: countable.length === 0 ? 0 : Math.round((done / countable.length) * 100),
            completed: done,
            total: countable.length,
          }
        : null,
      me,
    },
  };
}

export async function listCourseCards(userId: string): Promise<ServiceResult<CourseCardDTO[]>> {
  const repo = await prepareWorkspace();
  const courses = await repo.listCourses(userId);
  const cards: CourseCardDTO[] = [];
  for (const course of courses) {
    const topics = await visibleTopics(repo, userId, course.id);
    cards.push({
      id: course.id,
      title: course.title,
      examTrack: course.examTrack,
      subject: course.subject,
      classLevel: course.classLevel,
      examDate: course.examDate,
      examLabel: daysUntilLabel(kolkataDate(), course.examDate),
      solid: solidPercent(courseSolid(topics.map((topic) => topic.solidScore))),
      topicCount: topics.length,
    });
  }
  return { ok: true, data: cards };
}

export type MeDTO = {
  user: {
    id: string;
    name: string;
    email: string;
    tier: UserRecord["tier"];
    language: UserRecord["languageMode"];
    /** What Dhi calls the student (welcome chat); null before it. */
    callName: string | null;
    studentCode: string | null;
  };
  /** False until the welcome chat is finished; the shell then opens `/app/welcome`. */
  onboarded: boolean;
  energy: { remaining: number; limit: number; used: number };
  proAnswers: { remaining: number; limit: number; used: number };
  xp: number;
  level: number;
  streak: number;
  database: "json" | "postgres";
  auth: "demo" | "better-auth";
};

export type CourseCardDTO = {
  id: string;
  title: string;
  examTrack: string;
  subject: string;
  classLevel: string | null;
  examDate: string;
  examLabel: string;
  solid: number;
  topicCount: number;
};

export type CourseMapDTO = {
  course: CourseCardDTO & { daysToExam: number };
  solid: number;
  topicCount: number;
  weakest: { id: string; title: string; solid: number } | null;
  topics: Array<{
    id: string;
    title: string;
    summary: string;
    solid: number;
    pageStart: number | null;
    pageEnd: number | null;
    documentId: string;
    documentTitle: string;
    openChecks: number;
    materials: { id: string; kind: string; title: string }[];
  }>;
  placementDone: boolean;
  plan: { id: string; title: string; percent: number; completed: number; total: number } | null;
  me: MeDTO;
};
