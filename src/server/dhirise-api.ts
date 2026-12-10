/**
 * `DhiriseApi` facade.
 *
 * Milestone 1 shipped this module as a stub. Milestone 2 routes call the
 * service files directly; this facade implements the original interface on
 * top of those services so older callers keep the same envelope.
 *
 * Every method returns `{ ok, data | error }`. It does not throw for a
 * missing row or a validation miss.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type {
  ApiResult,
  CourseDTO,
  CreateCourseInput,
  CreateDocumentInput,
  DhiMessageDTO,
  DhiSessionDTO,
  DhiriseApi,
  DocumentDTO,
  EnergyDTO,
  MasteryRowDTO,
  ReviewFlashcardDTO,
  ReviewFlashcardInput,
  StudyPlanDTO,
} from "@/types/api";
import { kolkataDate, kolkataDayBounds } from "@/lib/dates";
import { decayScore } from "@/server/mastery/math";
import { ENERGY_LIMITS, quotaRemaining } from "@/server/quota/energy";
import { getCurrentUser } from "@/server/auth/session";
import { sendChat } from "@/server/services/chat";
import { openSession } from "@/server/services/learn";
import { reviewCard } from "@/server/services/materials";

function failure<T>(code: "unauthorized" | "not_found" | "invalid_input", message: string): ApiResult<T> {
  return { ok: false, error: { code, message } };
}

async function userOrFail<T>(): Promise<{ ok: true; id: string } | ApiResult<T>> {
  const user = await getCurrentUser();
  if (!user) return failure("unauthorized", "Sign in to continue.");
  return { ok: true, id: user.id };
}

export const dhiriseApi: DhiriseApi = {
  async createCourse(input: CreateCourseInput): Promise<ApiResult<CourseDTO>> {
    const gate = await userOrFail<CourseDTO>();
    if (!("id" in gate)) return gate;
    const repo = await getRepository();
    const now = new Date().toISOString();
    const course = {
      id: randomUUID(),
      userId: gate.id,
      title: input.title,
      examTrack: input.examTrack,
      subject: input.subject,
      classLevel: input.classLevel ?? null,
      examDate: input.examDate,
      createdAt: now,
      updatedAt: now,
    };
    await repo.insertCourse(course);
    return { ok: true, data: { id: course.id, title: course.title, examTrack: course.examTrack, subject: course.subject, classLevel: course.classLevel, examDate: course.examDate } };
  },

  async createDocument(input: CreateDocumentInput): Promise<ApiResult<DocumentDTO>> {
    const gate = await userOrFail<DocumentDTO>();
    if (!("id" in gate)) return gate;
    const repo = await getRepository();
    const course = await repo.getCourse(input.courseId);
    if (!course || course.userId !== gate.id) return failure("not_found", "That course is not on your account.");
    const now = new Date().toISOString();
    const id = randomUUID();
    await repo.insertDocument({
      id,
      userId: gate.id,
      courseId: input.courseId,
      title: input.title,
      source: input.source,
      storageKey: `notes/${id}`,
      mimeType: "text/plain",
      pageCount: null,
      status: "uploaded",
      error: null,
      createdAt: now,
      updatedAt: now,
    });
    return { ok: true, data: { id, courseId: input.courseId, title: input.title, source: input.source, status: "uploaded", pageCount: null } };
  },

  async getStudyPlan(planId: string): Promise<ApiResult<StudyPlanDTO>> {
    const gate = await userOrFail<StudyPlanDTO>();
    if (!("id" in gate)) return gate;
    const repo = await getRepository();
    const plan = await repo.getPlan(planId);
    if (!plan || plan.userId !== gate.id) return failure("not_found", "That study plan was not found.");
    const course = await repo.getCourse(plan.courseId);
    const tasks = await repo.listTasks(plan.id);
    const countable = tasks.filter((task) => task.activity !== "exam_day");
    return {
      ok: true,
      data: {
        id: plan.id,
        courseId: plan.courseId,
        title: plan.title,
        examTrack: course?.examTrack ?? "neet",
        examDate: plan.examDate,
        completedTasks: countable.filter((task) => task.status === "done").length,
        totalTasks: countable.length,
        tasks: tasks.map((task) => ({
          id: task.id,
          title: task.title,
          scheduledOn: task.scheduledOn,
          activity: task.activity,
          durationMin: task.durationMin,
          status: task.status,
          conceptId: task.conceptId,
        })),
      },
    };
  },

  async openDhiSession(input): Promise<ApiResult<DhiSessionDTO>> {
    const gate = await userOrFail<DhiSessionDTO>();
    if (!("id" in gate)) return gate;
    const opened = await openSession({ userId: gate.id, conceptId: input.conceptId, language: input.language });
    if (!opened.ok) return failure(opened.code === "unauthorized" ? "unauthorized" : "not_found", opened.message);
    return { ok: true, data: { id: opened.data.sessionId, conceptId: input.conceptId, language: input.language } };
  },

  async sendDhiMessage(input): Promise<ApiResult<DhiMessageDTO>> {
    const gate = await userOrFail<DhiMessageDTO>();
    if (!("id" in gate)) return gate;
    const sent = await sendChat({ userId: gate.id, sessionId: input.sessionId, body: input.body });
    if (!sent.ok) return failure(sent.code === "unauthorized" ? "unauthorized" : "invalid_input", sent.message);
    return {
      ok: true,
      data: { id: sent.data.id, role: "dhi", body: sent.data.body, citations: sent.data.citations },
    };
  },

  async reviewFlashcard(input: ReviewFlashcardInput): Promise<ApiResult<ReviewFlashcardDTO>> {
    const gate = await userOrFail<ReviewFlashcardDTO>();
    if (!("id" in gate)) return gate;
    const grade = input.grade === "again" || input.grade === "hard" ? "wrong" : "right";
    const reviewed = await reviewCard({ userId: gate.id, cardId: input.cardId, grade });
    if (!reviewed.ok) return failure("not_found", reviewed.message);
    return { ok: true, data: { cardId: input.cardId, dueOn: reviewed.data.dueOn, xpAwarded: reviewed.data.xpAwarded } };
  },

  async getMastery(): Promise<ApiResult<MasteryRowDTO[]>> {
    const gate = await userOrFail<MasteryRowDTO[]>();
    if (!("id" in gate)) return gate;
    const repo = await getRepository();
    const courses = await repo.listCourses(gate.id);
    const concepts = (await Promise.all(courses.map((course) => repo.listConcepts(course.id)))).flat();
    const mastery = await repo.listMastery(gate.id);
    const now = Date.now();
    const rows: MasteryRowDTO[] = concepts.map((concept) => {
      const row = mastery.find((item) => item.conceptId === concept.id);
      const elapsed = row?.lastReviewedAt ? Math.max(0, (now - new Date(row.lastReviewedAt).getTime()) / 86_400_000) : 0;
      const decayed = decayScore(row?.score ?? 0, elapsed);
      return {
        conceptId: concept.id,
        title: concept.title,
        decayedScore: decayed,
        score: row?.score ?? 0,
        lastReviewedAt: row?.lastReviewedAt ?? null,
      };
    });
    return { ok: true, data: rows };
  },

  async getEnergy(): Promise<ApiResult<EnergyDTO>> {
    const user = await getCurrentUser();
    if (!user) return failure("unauthorized", "Sign in to continue.");
    const repo = await getRepository();
    const bounds = kolkataDayBounds();
    const spent = await repo.listEnergy(user.id, bounds.usedOn);
    const limit = ENERGY_LIMITS[user.tier];
    return {
      ok: true,
      data: { tier: user.tier, remaining: quotaRemaining(limit, spent.length), limit, usedOn: kolkataDate() },
    };
  },
};
