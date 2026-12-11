/**
 * Learn with Dhi — the 3-stage loop for one concept.
 *
 * Stage 1, concept cards: "What you need to know" from the concept summary,
 * and "This belongs here too" from the next concept or the next sentence.
 * Stage 2, warm-up: five retrieval questions (MCQ and true/false), graded
 * through `gradeAnswer` with source `warmup`. No hints before the answer.
 * Stage 3 is the chat service. `Done` is `completePlanSession`.
 *
 * `openTask` is what a plan row clicks. Learn rows open this loop. Flashcard
 * and quiz rows open (or create, without a second energy charge) a material.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { ConceptRecord, QuestionRecord } from "@/db/records";
import { kolkataDayBounds } from "@/lib/dates";
import { PRO_ANSWER_LIMITS, quotaRemaining } from "@/server/quota/energy";
import { fail, type ServiceResult } from "@/server/http";
import { gradeAnswer, type GradeResult } from "@/server/services/grading";
import { createMaterial } from "@/server/services/materials";
import { mixUpFor } from "@/server/services/feedback";
import { hideReported } from "@/server/services/reports";

export async function openTask(userId: string, taskId: string): Promise<ServiceResult<{ href: string }>> {
  const repo = await getRepository();
  const task = await repo.getTask(taskId);
  if (!task) return fail("not_found", "That session is not on your plan.", 404);
  const plan = await repo.getPlan(task.planId);
  if (!plan || plan.userId !== userId) return fail("not_found", "That session is not on your plan.", 404);
  const courseId = plan.courseId;

  if (task.activity === "exam_day") {
    return { ok: true, data: { href: `/app/courses/${courseId}/plan` } };
  }
  if (task.activity === "practice_exam") {
    return { ok: true, data: { href: `/app/courses/${courseId}/exam?task=${task.id}` } };
  }
  if (task.activity === "flashcards" || task.activity === "quiz") {
    const kind = task.activity === "flashcards" ? "flashcards" : "quiz";
    const existing = (await repo.listMaterials(courseId)).find(
      (material) => material.kind === kind && material.conceptId === task.conceptId,
    );
    if (existing) return { ok: true, data: { href: `/app/artifacts/${existing.id}?task=${task.id}` } };
    const created = await createMaterial({
      userId,
      courseId,
      conceptId: task.conceptId,
      kind,
      difficulty: "medium",
      count: 6,
      note: "",
      proModel: false,
      charge: false,
    });
    if (!created.ok) return created;
    return { ok: true, data: { href: `/app/artifacts/${created.data.id}?task=${task.id}` } };
  }

  const concepts = await repo.listConcepts(courseId);
  const sessions = await repo.listSessionsForCourse(userId, concepts.map((concept) => concept.id));
  const existing = sessions.find((session) => session.taskId === task.id);
  if (existing) return { ok: true, data: { href: `/app/courses/${courseId}/session/${existing.id}` } };
  const opened = await openSession({
    userId,
    conceptId: task.conceptId ?? concepts[0]?.id ?? "",
    language: "english",
    taskId: task.id,
  });
  if (!opened.ok) return opened;
  return { ok: true, data: { href: `/app/courses/${courseId}/session/${opened.data.sessionId}` } };
}

export async function openSession(input: {
  userId: string;
  conceptId: string;
  language: "english" | "hinglish";
  taskId?: string | null;
  stage?: "cards" | "chat";
}): Promise<ServiceResult<{ sessionId: string; courseId: string }>> {
  const repo = await getRepository();
  const concept = await repo.getConcept(input.conceptId);
  if (!concept) return fail("not_found", "That concept is not on your course.", 404);
  const course = await repo.getCourse(concept.courseId);
  if (!course || course.userId !== input.userId) return fail("not_found", "That concept is not on your course.", 404);
  const now = new Date().toISOString();
  const sessionId = randomUUID();
  await repo.insertSession(
    {
      id: sessionId,
      userId: input.userId,
      conceptId: concept.id,
      documentId: concept.documentId,
      taskId: input.taskId ?? null,
      language: input.language,
      openedAt: now,
      closedAt: null,
    },
    {
      sessionId,
      stage: input.stage ?? "cards",
      warmupCorrect: 0,
      warmupAnswered: 0,
      answeredIds: [],
      createdAt: now,
      updatedAt: now,
    },
  );
  return { ok: true, data: { sessionId, courseId: course.id } };
}

export async function getLearnSession(userId: string, sessionId: string): Promise<ServiceResult<LearnDTO>> {
  const loaded = await load(userId, sessionId);
  if (!loaded.ok) return loaded;
  const { repo, session, concept, state, course } = loaded.data;
  const concepts = await repo.listConcepts(course.id);
  const questions = await warmupQuestions(concept, concepts, course.userId);
  const messages = await repo.listMessages(session.id);
  const user = await repo.getUser(userId);
  const bounds = kolkataDayBounds();
  const proUsed = user ? await repo.countProMessages(userId, bounds.from, bounds.to) : 0;
  const limit = PRO_ANSWER_LIMITS[user?.tier ?? "free"];
  const document = await repo.getDocument(concept.documentId);
  const next = concepts.find((item) => item.sortOrder > concept.sortOrder) ?? null;
  const cards = conceptCards(concept, next);
  const history = (await repo.listSessionsForCourse(userId, concepts.map((item) => item.id)))
    .filter((item) => item.id !== session.id)
    .slice(-8)
    .map((item) => ({
      id: item.id,
      conceptId: item.conceptId,
      title: concepts.find((conceptRow) => conceptRow.id === item.conceptId)?.title ?? "Chat",
    }));

  return {
    ok: true,
    data: {
      sessionId: session.id,
      courseId: course.id,
      courseTitle: course.title,
      taskId: session.taskId,
      language: session.language,
      stage: state?.stage ?? "cards",
      concept: { id: concept.id, title: concept.title, summary: concept.summary },
      document: document ? { id: document.id, title: document.title } : null,
      cards,
      warmup: {
        correct: state?.warmupCorrect ?? 0,
        answered: state?.warmupAnswered ?? 0,
        total: questions.length,
        next: (state?.answeredIds ?? []).length >= questions.length
          ? null
          : publicQuestion(questions.find((question) => !(state?.answeredIds ?? []).includes(question.id)) ?? null, concept.title, (state?.warmupAnswered ?? 0) + 1, questions.length),
      },
      messages: messages.map((message) => ({
        id: message.id,
        role: message.role,
        body: message.body,
        citations: message.citations,
        pro: message.pro,
      })),
      proAnswers: { remaining: quotaRemaining(limit, proUsed), limit },
      history,
    },
  };
}

export async function advanceLearn(userId: string, sessionId: string, stage: "warmup" | "chat"): Promise<ServiceResult<{ stage: string }>> {
  const loaded = await load(userId, sessionId);
  if (!loaded.ok) return loaded;
  await loaded.data.repo.updateLearnState(sessionId, { stage, updatedAt: new Date().toISOString() });
  return { ok: true, data: { stage } };
}

export async function answerWarmup(input: {
  userId: string;
  sessionId: string;
  questionId: string;
  choice: number | "unknown";
}): Promise<ServiceResult<WarmupResult>> {
  const loaded = await load(input.userId, input.sessionId);
  if (!loaded.ok) return loaded;
  const { repo, session, concept, state, course } = loaded.data;
  const question = await repo.getQuestion(input.questionId);
  if (!question) return fail("not_found", "That question is not in this warm-up.", 404);
  const outcome = input.choice === "unknown" ? "unknown" : input.choice === question.answerIndex ? "correct" : "incorrect";
  const grade = await gradeAnswer({
    userId: input.userId,
    conceptId: question.conceptId,
    courseId: course.id,
    source: "warmup",
    outcome,
    itemId: question.id,
    dedupeKey: `warmup:${session.id}:${question.id}`,
  });
  const answeredIds = [...(state?.answeredIds ?? []), question.id];
  const warmupCorrect = (state?.warmupCorrect ?? 0) + (outcome === "correct" ? 1 : 0);
  const concepts = await repo.listConcepts(course.id);
  const questions = await warmupQuestions(concept, concepts, course.userId);
  const finished = answeredIds.length >= questions.length;
  await repo.updateLearnState(session.id, {
    stage: "warmup",
    warmupCorrect,
    warmupAnswered: answeredIds.length,
    answeredIds,
    updatedAt: new Date().toISOString(),
  });
  const document = await repo.getDocument(concept.documentId);
  const next = questions.find((item) => !answeredIds.includes(item.id)) ?? null;
  return {
    ok: true,
    data: {
      correct: outcome === "correct",
      outcome,
      explanation: question.explanation,
      mixUp: mixUpFor(question, input.choice),
      page: question.sourcePage,
      documentId: document?.id ?? null,
      documentTitle: document?.title ?? null,
      warmupCorrect,
      warmupAnswered: answeredIds.length,
      warmupTotal: questions.length,
      finished,
      xpAwarded: grade.xpAwarded,
      levelUp: grade.levelUp,
      totalXp: grade.totalXp,
      next: publicQuestion(next, concept.title, answeredIds.length + 1, questions.length),
    },
  };
}

async function load(userId: string, sessionId: string) {
  const repo = await getRepository();
  const session = await repo.getSession(sessionId);
  if (!session || session.userId !== userId) return fail("not_found", "That Dhi session was not found.", 404);
  const concept = await repo.getConcept(session.conceptId);
  if (!concept) return fail("not_found", "That concept is missing.", 404);
  const course = await repo.getCourse(concept.courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That Dhi session was not found.", 404);
  const state = await repo.getLearnState(sessionId);
  return { ok: true as const, data: { repo, session, concept, state, course } };
}

async function warmupQuestions(concept: ConceptRecord, concepts: ConceptRecord[], userId: string): Promise<QuestionRecord[]> {
  const repo = await getRepository();
  const all = await hideReported(userId, await repo.listQuestionsForConcepts(concepts.map((item) => item.id)));
  const own = all.filter((question) => question.conceptId === concept.id && (question.pool === "warmup" || question.pool === "both"));
  const extra = all.filter((question) => question.conceptId !== concept.id && (question.pool === "warmup" || question.pool === "both"));
  return [...own, ...extra].slice(0, 5);
}

function conceptCards(concept: ConceptRecord, next: ConceptRecord | null) {
  const sentences = concept.summary.split(/(?<=[.?!])\s+/).filter((sentence) => sentence.length > 20);
  return [
    {
      kicker: "What you need to know",
      title: concept.title,
      body: sentences[0] ?? concept.summary,
      page: concept.pageStart,
    },
    {
      kicker: "This belongs here too",
      title: next?.title ?? concept.title,
      body: next?.summary.split(/(?<=[.?!])\s+/)[0] ?? sentences[1] ?? concept.summary,
      page: next?.pageStart ?? concept.pageEnd,
    },
  ];
}

function publicQuestion(question: QuestionRecord | null, conceptTitle: string, index: number, total: number) {
  if (!question) return null;
  return {
    id: question.id,
    conceptTitle,
    format: question.format,
    prompt: question.prompt,
    choices: question.choices,
    index,
    total,
  };
}

export type LearnDTO = {
  sessionId: string;
  courseId: string;
  courseTitle: string;
  taskId: string | null;
  language: "english" | "hinglish";
  stage: "cards" | "warmup" | "chat" | "done";
  concept: { id: string; title: string; summary: string };
  document: { id: string; title: string } | null;
  cards: { kicker: string; title: string; body: string; page: number | null }[];
  warmup: {
    correct: number;
    answered: number;
    total: number;
    next: ReturnType<typeof publicQuestion>;
  };
  messages: { id: string; role: string; body: string; citations: { documentId: string; page: number; quote?: string; label?: string }[]; pro: boolean }[];
  proAnswers: { remaining: number; limit: number };
  history: { id: string; conceptId: string; title: string }[];
};

export type WarmupResult = {
  correct: boolean;
  outcome: "correct" | "incorrect" | "unknown";
  explanation: string;
  /** The misunderstanding a wrong choice reveals, when the question has one. */
  mixUp: string | null;
  page: number | null;
  documentId: string | null;
  documentTitle: string | null;
  warmupCorrect: number;
  warmupAnswered: number;
  warmupTotal: number;
  finished: boolean;
  xpAwarded: number;
  levelUp: GradeResult["levelUp"];
  totalXp: number;
  next: ReturnType<typeof publicQuestion>;
};
