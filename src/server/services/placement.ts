/**
 * Adaptive placement check.
 *
 * Responsibility: run the diagnostic for one course. Questions come from the
 * concept bank (`pool` of `placement` or `both`). Topic order is weakest
 * first. Stop / next-topic decisions are `shouldStopPlacement` and
 * `nextTopicId` — this file only stores the attempt and records each answer
 * through `gradeAnswer`.
 *
 * The correct choice is never sent to the client before the answer.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { Outcome, QuestionRecord } from "@/db/records";
import { solidPercent, decayScore } from "@/server/mastery/math";
import { nextTopicId, shouldStopPlacement } from "@/server/placement/adaptive";
import { fail, type ServiceResult } from "@/server/http";
import { gradeAnswer, type GradeResult } from "@/server/services/grading";
import { mixUpFor } from "@/server/services/feedback";
import { hideReported } from "@/server/services/reports";

const DAY_MS = 86_400_000;

export type PublicQuestion = {
  id: string;
  conceptId: string;
  conceptTitle: string;
  format: "mcq" | "true_false";
  prompt: string;
  choices: string[];
  index: number;
  total: number;
};

export type PlacementView = {
  attemptId: string;
  finished: boolean;
  question: PublicQuestion | null;
  feedback: {
    correct: boolean;
    outcome: Outcome;
    explanation: string;
    mixUp: string | null;
    page: number | null;
    documentId: string | null;
    documentTitle: string | null;
  } | null;
  result: {
    correct: number;
    asked: number;
    xp: number;
    levelUp: GradeResult["levelUp"];
    topics: { id: string; title: string; solid: number }[];
  } | null;
};

export async function startPlacement(userId: string, courseId: string): Promise<ServiceResult<PlacementView>> {
  const repo = await getRepository();
  const course = await ownedCourse(userId, courseId);
  if (!course) return fail("not_found", "That course is not on your account.", 404);
  const bank = await bankFor(courseId);
  if (bank.questions.length < 3) return fail("invalid_input", "This course needs a few more notes before a placement check.", 400);
  const now = new Date().toISOString();
  const attemptId = randomUUID();
  await repo.insertPlacement({
    id: attemptId,
    userId,
    courseId,
    finished: false,
    asked: [],
    createdAt: now,
    updatedAt: now,
  });
  const next = pickQuestion(bank, []);
  return { ok: true, data: view(attemptId, false, next, 0, null, null) };
}

export async function answerPlacement(input: {
  userId: string;
  courseId: string;
  attemptId: string;
  questionId: string;
  choice: number | "unknown";
}): Promise<ServiceResult<PlacementView>> {
  const repo = await getRepository();
  const attempt = await repo.getPlacement(input.attemptId);
  if (!attempt || attempt.userId !== input.userId || attempt.courseId !== input.courseId) {
    return fail("not_found", "That placement check has ended.", 404);
  }
  if (attempt.finished) return fail("invalid_input", "This placement check is already finished.", 400);
  const question = await repo.getQuestion(input.questionId);
  if (!question) return fail("not_found", "That question is not in the bank.", 404);

  const outcome: Outcome =
    input.choice === "unknown" ? "unknown" : input.choice === question.answerIndex ? "correct" : "incorrect";
  const grade = await gradeAnswer({
    userId: input.userId,
    conceptId: question.conceptId,
    courseId: input.courseId,
    source: "placement",
    outcome,
    itemId: question.id,
    dedupeKey: `placement:${attempt.id}:${question.id}`,
  });

  const asked = [...attempt.asked, { questionId: question.id, conceptId: question.conceptId, outcome }];
  const bank = await bankFor(input.courseId);
  const decision = shouldStopPlacement({
    asked: asked.length,
    topicIds: bank.topicIds,
    observations: asked.map((item) => ({ topicId: item.conceptId, outcome: item.outcome })),
  });
  const finished = decision.stop;
  await repo.updatePlacement(attempt.id, { asked, finished, updatedAt: new Date().toISOString() });

  const concept = bank.concepts.find((item) => item.id === question.conceptId);
  const feedback = {
    correct: outcome === "correct",
    outcome,
    explanation: question.explanation,
    mixUp: mixUpFor(question, input.choice),
    page: question.sourcePage,
    documentId: concept?.documentId ?? null,
    documentTitle: concept ? bank.documents.get(concept.documentId) ?? null : null,
  };

  if (!finished) {
    const next = pickQuestion(bank, asked);
    return { ok: true, data: view(attempt.id, false, next, asked.length, feedback, null) };
  }

  const topics = await topicBars(input.userId, bank);
  const xpEvents = await repo.listXp(input.userId);
  const xp = xpEvents
    .filter((event) => event.dedupeKey.startsWith(`xp:placement:${attempt.id}:`))
    .reduce((sum, event) => sum + event.amount, 0);
  return {
    ok: true,
    data: view(attempt.id, true, null, asked.length, feedback, {
      correct: asked.filter((item) => item.outcome === "correct").length,
      asked: asked.length,
      xp,
      levelUp: grade.levelUp,
      topics,
    }),
  };
}

async function ownedCourse(userId: string, courseId: string) {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return null;
  return course;
}

async function bankFor(courseId: string) {
  const repo = await getRepository();
  const concepts = await repo.listConcepts(courseId);
  const ownerId = (await repo.getCourse(courseId))?.userId ?? "";
  const mastery = await repo.listMastery(ownerId);
  const scored = concepts
    .map((concept) => ({
      concept,
      solid: mastery.find((row) => row.conceptId === concept.id)?.decayedScore ?? 0,
    }))
    .sort((a, b) => a.solid - b.solid || a.concept.sortOrder - b.concept.sortOrder);
  const questions = (await hideReported(ownerId, await repo.listQuestionsForConcepts(concepts.map((concept) => concept.id)))).filter(
    (question) => question.pool === "placement" || question.pool === "both",
  );
  const documents = new Map((await repo.listDocuments(courseId)).map((document) => [document.id, document.title]));
  return {
    concepts,
    topicIds: scored.map((item) => item.concept.id),
    questions,
    documents,
  };
}

function pickQuestion(
  bank: Awaited<ReturnType<typeof bankFor>>,
  asked: { questionId: string; conceptId: string }[],
): { question: QuestionRecord; conceptTitle: string } | null {
  const topic = nextTopicId(bank.topicIds, asked.map((item) => ({ topicId: item.conceptId })));
  if (!topic) return null;
  const used = new Set(asked.map((item) => item.questionId));
  const question =
    bank.questions.find((item) => item.conceptId === topic && !used.has(item.id)) ??
    bank.questions.find((item) => !used.has(item.id));
  if (!question) return null;
  const concept = bank.concepts.find((item) => item.id === question.conceptId);
  return { question, conceptTitle: concept?.title ?? "Topic" };
}

function view(
  attemptId: string,
  finished: boolean,
  next: { question: QuestionRecord; conceptTitle: string } | null,
  answered: number,
  feedback: PlacementView["feedback"],
  result: PlacementView["result"],
): PlacementView {
  return {
    attemptId,
    finished,
    feedback,
    result,
    question: next
      ? {
          id: next.question.id,
          conceptId: next.question.conceptId,
          conceptTitle: next.conceptTitle,
          format: next.question.format,
          prompt: next.question.prompt,
          choices: next.question.choices,
          index: answered + 1,
          total: 5,
        }
      : null,
  };
}

async function topicBars(userId: string, bank: Awaited<ReturnType<typeof bankFor>>) {
  const repo = await getRepository();
  const mastery = await repo.listMastery(userId);
  const now = Date.now();
  return bank.topicIds.map((id) => {
    const concept = bank.concepts.find((item) => item.id === id);
    const row = mastery.find((item) => item.conceptId === id);
    const elapsed = row?.lastReviewedAt ? Math.max(0, (now - new Date(row.lastReviewedAt).getTime()) / DAY_MS) : 0;
    return { id, title: concept?.title ?? "Topic", solid: solidPercent(decayScore(row?.score ?? 0, elapsed)) };
  });
}
