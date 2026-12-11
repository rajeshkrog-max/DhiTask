/**
 * Generated materials: flashcards, quizzes, and study guides.
 *
 * Creating one spends ⚡1 unless the plan opener passes `charge: false`
 * (the plan itself already cost energy). Cards are cut from the concept's
 * question bank and summary, so they stay tied to a page number.
 *
 * Flashcard review is binary (right / wrong). It updates the SM-2-ish
 * interval fields and records a concept event. The mistake loop itself
 * lives in the viewer; the server only stores the grade.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { CardRecord, ConceptRecord, Difficulty, MaterialKind, QuestionRecord } from "@/db/records";
import { kolkataDate, kolkataDayBounds } from "@/lib/dates";
import { canSpend, ENERGY_LIMITS, MATERIAL_ENERGY_COST, quotaRemaining } from "@/server/quota/energy";
import { fail, type ServiceResult } from "@/server/http";
import { gradeAnswer, type GradeResult } from "@/server/services/grading";
import { mixUpFor } from "@/server/services/feedback";
import { hideReported } from "@/server/services/reports";

export async function createMaterial(input: {
  userId: string;
  courseId: string;
  conceptId: string | null;
  kind: MaterialKind;
  difficulty: Difficulty;
  count: number;
  note: string;
  proModel: boolean;
  charge?: boolean;
}): Promise<ServiceResult<{ id: string; energyRemaining: number }>> {
  const repo = await getRepository();
  const course = await repo.getCourse(input.courseId);
  if (!course || course.userId !== input.userId) return fail("not_found", "That course is not on your account.", 404);
  if (input.kind === "video") return fail("invalid_input", "Video lessons are still a monthly preview.", 400);
  const user = await repo.getUser(input.userId);
  if (!user) return fail("unauthorized", "Sign in to create a material.", 401);

  const concepts = await repo.listConcepts(input.courseId);
  const concept = concepts.find((item) => item.id === input.conceptId) ?? concepts[0];
  if (!concept) return fail("invalid_input", "Add a PDF before generating material.", 400);

  const charge = input.charge !== false;
  const bounds = kolkataDayBounds();
  const spent = await repo.listEnergy(input.userId, bounds.usedOn);
  if (charge && !canSpend(ENERGY_LIMITS[user.tier], spent.length, MATERIAL_ENERGY_COST)) {
    return fail("energy_exceeded", "Today's energy is used up. It refills at midnight IST.", 429);
  }

  const questions = await hideReported(input.userId, await repo.listQuestionsForConcepts([concept.id]));
  const now = new Date().toISOString();
  const id = randomUUID();
  const count = Math.min(20, Math.max(3, input.count));
  const title = materialTitle(input.kind, concept.title);
  const cards = input.kind === "flashcards" ? buildCards(user.id, concept, questions, count, now, id, input.note) : [];
  const quiz = input.kind === "quiz" ? buildQuiz(concept, questions, count, id) : [];
  const guide = input.kind === "guide" ? buildGuide(concept, input.note) : null;

  // Reserve the energy atomically before saving; the check above is a fast path.
  let usedAfter = spent.length;
  if (charge) {
    const reserved = await repo.spendEnergy(
      {
        id: randomUUID(),
        userId: input.userId,
        documentId: concept.documentId,
        reason: "material",
        refId: id,
        usedOn: bounds.usedOn,
        createdAt: now,
      },
      ENERGY_LIMITS[user.tier] - (MATERIAL_ENERGY_COST - 1),
    );
    if (!reserved.spent) return fail("energy_exceeded", "Today's energy is used up. It refills at midnight IST.", 429);
    usedAfter = reserved.used;
  }

  await repo.insertMaterial(
    {
      id,
      userId: input.userId,
      courseId: input.courseId,
      conceptId: concept.id,
      kind: input.kind,
      title,
      difficulty: input.difficulty,
      note: input.note,
      proModel: input.proModel,
      guide,
      createdAt: now,
    },
    cards,
    quiz,
  );

  return {
    ok: true,
    data: { id, energyRemaining: quotaRemaining(ENERGY_LIMITS[user.tier], usedAfter) },
  };
}

export async function getArtifact(userId: string, materialId: string): Promise<ServiceResult<ArtifactDTO>> {
  const repo = await getRepository();
  const material = await repo.getMaterial(materialId);
  if (!material || material.userId !== userId) return fail("not_found", "That material was not found.", 404);
  const concept = material.conceptId ? await repo.getConcept(material.conceptId) : null;
  const document = concept ? await repo.getDocument(concept.documentId) : null;
  const cards = await repo.listCards(material.id);
  const questions = await hideReported(userId, (await repo.listQuestionsForConcepts(concept ? [concept.id] : [])).filter((question) => question.materialId === material.id));
  return {
    ok: true,
    data: {
      id: material.id,
      kind: material.kind,
      title: material.title,
      courseId: material.courseId,
      conceptId: material.conceptId,
      conceptTitle: concept?.title ?? material.title,
      documentId: document?.id ?? null,
      documentTitle: document?.title ?? null,
      guide: material.guide,
      cards: cards.map((card) => ({
        id: card.id,
        front: card.front,
        back: card.back,
        testedConcept: card.testedConcept,
        sourcePage: card.sourcePage,
        documentId: document?.id ?? null,
        documentTitle: document?.title ?? null,
      })),
      questions: questions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        choices: question.choices,
        format: question.format,
      })),
    },
  };
}

export async function reviewCard(input: {
  userId: string;
  cardId: string;
  grade: "right" | "wrong";
}): Promise<ServiceResult<GradeResult & { dueOn: string }>> {
  const repo = await getRepository();
  const card = await repo.getCard(input.cardId);
  if (!card || card.userId !== input.userId) return fail("not_found", "That card was not found.", 404);
  const concept = await repo.getConcept(card.conceptId);
  if (!concept) return fail("not_found", "That card was not found.", 404);
  const right = input.grade === "right";
  const outcome = right ? "correct" : "incorrect";
  const grade = await gradeAnswer({
    userId: input.userId,
    conceptId: card.conceptId,
    courseId: concept.courseId,
    source: "flashcard",
    outcome,
    itemId: card.id,
    dedupeKey: `card:${card.id}:${Date.now()}`,
  });
  const interval = right ? Math.max(1, card.intervalDays === 0 ? 1 : Math.round(card.intervalDays * card.ease)) : 0;
  const ease = right ? Math.min(3, card.ease + 0.1) : Math.max(1.3, card.ease - 0.2);
  const today = kolkataDate();
  const due = new Date(`${today}T00:00:00+05:30`);
  due.setUTCDate(due.getUTCDate() + interval);
  const dueOn = due.toISOString().slice(0, 10);
  await repo.updateCard(card.id, {
    reps: card.reps + 1,
    lapses: card.lapses + (right ? 0 : 1),
    intervalDays: interval,
    ease,
    dueOn,
  });
  return { ok: true, data: { ...grade, dueOn } };
}

export async function gradeQuizQuestion(input: {
  userId: string;
  materialId: string;
  questionId: string;
  choice: number | "unknown";
}): Promise<ServiceResult<{ correct: boolean; explanation: string; mixUp: string | null; page: number | null; grade: GradeResult }>> {
  const repo = await getRepository();
  const material = await repo.getMaterial(input.materialId);
  if (!material || material.userId !== input.userId) return fail("not_found", "That quiz was not found.", 404);
  const question = await repo.getQuestion(input.questionId);
  if (!question || question.materialId !== material.id) return fail("not_found", "That question is not in this quiz.", 404);
  const concept = await repo.getConcept(question.conceptId);
  if (!concept) return fail("not_found", "That question is not in this quiz.", 404);
  const outcome = input.choice === "unknown" ? "unknown" : input.choice === question.answerIndex ? "correct" : "incorrect";
  const grade = await gradeAnswer({
    userId: input.userId,
    conceptId: concept.id,
    courseId: concept.courseId,
    source: "quiz",
    outcome,
    itemId: question.id,
    dedupeKey: `quiz:${material.id}:${question.id}`,
  });
  return {
    ok: true,
    data: { correct: outcome === "correct", explanation: question.explanation, mixUp: mixUpFor(question, input.choice), page: question.sourcePage, grade },
  };
}

function materialTitle(kind: MaterialKind, topic: string): string {
  if (kind === "flashcards") return `${topic} flashcards`;
  if (kind === "quiz") return `${topic} quiz`;
  if (kind === "guide") return `${topic} study guide`;
  return `${topic} video`;
}

function buildCards(
  userId: string,
  concept: ConceptRecord,
  questions: QuestionRecord[],
  count: number,
  now: string,
  materialId: string,
  note: string,
): CardRecord[] {
  const today = kolkataDate();
  const cards: CardRecord[] = [];
  for (const question of questions) {
    if (cards.length >= count) break;
    if (question.format === "true_false") continue;
    const answer = question.choices[question.answerIndex] ?? question.explanation;
    cards.push({
      id: randomUUID(),
      userId,
      conceptId: concept.id,
      materialId,
      front: question.prompt,
      back: question.explanation || answer,
      testedConcept: concept.title,
      sourcePage: question.sourcePage ?? concept.pageStart,
      ease: 2.5,
      intervalDays: 0,
      dueOn: today,
      reps: 0,
      lapses: 0,
      createdAt: now,
    });
  }
  const sentences = concept.summary.split(/(?<=[.?!])\s+/).filter((sentence) => sentence.length > 40);
  for (const sentence of sentences) {
    if (cards.length >= count) break;
    cards.push({
      id: randomUUID(),
      userId,
      conceptId: concept.id,
      materialId,
      front: note ? `${note}\n\nWhat should you remember about ${concept.title}?` : `What should you remember about ${concept.title}?`,
      back: sentence,
      testedConcept: concept.title,
      sourcePage: concept.pageStart,
      ease: 2.5,
      intervalDays: 0,
      dueOn: today,
      reps: 0,
      lapses: 0,
      createdAt: now,
    });
  }
  if (cards.length === 0) {
    cards.push({
      id: randomUUID(),
      userId,
      conceptId: concept.id,
      materialId,
      front: `Explain ${concept.title} in one sentence.`,
      back: concept.summary,
      testedConcept: concept.title,
      sourcePage: concept.pageStart,
      ease: 2.5,
      intervalDays: 0,
      dueOn: today,
      reps: 0,
      lapses: 0,
      createdAt: now,
    });
  }
  return cards;
}

function buildQuiz(concept: ConceptRecord, questions: QuestionRecord[], count: number, materialId: string): QuestionRecord[] {
  const source = questions.length > 0 ? questions : [];
  const rows = source.slice(0, count).map((question, index) => ({
    ...question,
    id: randomUUID(),
    materialId,
    pool: "quiz" as const,
    sortOrder: index,
  }));
  if (rows.length > 0) return rows;
  return [
    {
      id: randomUUID(),
      conceptId: concept.id,
      materialId,
      pool: "quiz",
      format: "true_false",
      prompt: concept.summary.split(/(?<=[.?!])\s+/)[0] ?? concept.summary,
      choices: ["True", "False"],
      answerIndex: 0,
      explanation: concept.summary,
      sourcePage: concept.pageStart,
      sortOrder: 0,
    },
  ];
}

function buildGuide(concept: ConceptRecord, note: string) {
  const sentences = concept.summary.split(/(?<=[.?!])\s+/).filter(Boolean);
  return [
    { heading: "What you need to know", body: sentences[0] ?? concept.summary, page: concept.pageStart },
    { heading: "In your notes", body: sentences.slice(1).join(" ") || concept.summary, page: concept.pageEnd },
    ...(note ? [{ heading: "Note for Dhi", body: note, page: concept.pageStart }] : []),
  ];
}

export type ArtifactDTO = {
  id: string;
  kind: MaterialKind;
  title: string;
  courseId: string;
  conceptId: string | null;
  conceptTitle: string;
  documentId: string | null;
  documentTitle: string | null;
  guide: { heading: string; body: string; page: number | null }[] | null;
  cards: {
    id: string;
    front: string;
    back: string;
    testedConcept: string;
    sourcePage: number | null;
    documentId: string | null;
    documentTitle: string | null;
  }[];
  questions: { id: string; prompt: string; choices: string[]; format: "mcq" | "true_false" }[];
};
