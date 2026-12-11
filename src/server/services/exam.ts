/**
 * Whole-course practice exam.
 *
 * Five questions drawn across topics, weakest first. Grading uses the quiz
 * source so mastery and the XP caps match a normal quiz. The plan row is
 * completed by the viewer when the set is finished (`plan-session-done`).
 */
import "server-only";

import { getRepository } from "@/db";
import { fail, type ServiceResult } from "@/server/http";
import { gradeAnswer, type GradeResult } from "@/server/services/grading";
import { mixUpFor } from "@/server/services/feedback";
import { hideReported } from "@/server/services/reports";

export async function listExamQuestions(userId: string, courseId: string): Promise<
  ServiceResult<{ questions: { id: string; prompt: string; choices: string[]; conceptTitle: string }[] }>
> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That course is not on your account.", 404);
  const concepts = await repo.listConcepts(courseId);
  const mastery = await repo.listMastery(userId);
  const order = [...concepts].sort((a, b) => {
    const left = mastery.find((row) => row.conceptId === a.id)?.decayedScore ?? 0;
    const right = mastery.find((row) => row.conceptId === b.id)?.decayedScore ?? 0;
    return left - right || a.sortOrder - b.sortOrder;
  });
  const questions = await hideReported(userId, await repo.listQuestionsForConcepts(concepts.map((concept) => concept.id)));
  const picked: { question: (typeof questions)[number]; title: string }[] = [];
  for (const concept of order) {
    const question = questions.find(
      (item) => item.conceptId === concept.id && item.materialId === null && !picked.some((chosen) => chosen.question.id === item.id),
    );
    if (question) picked.push({ question, title: concept.title });
    if (picked.length >= 5) break;
  }
  return {
    ok: true,
    data: {
      questions: picked.map((item) => ({
        id: item.question.id,
        prompt: item.question.prompt,
        choices: item.question.choices,
        conceptTitle: item.title,
      })),
    },
  };
}

export async function answerExam(input: {
  userId: string;
  courseId: string;
  questionId: string;
  choice: number | "unknown";
  attemptId: string;
}): Promise<ServiceResult<{ correct: boolean; explanation: string; mixUp: string | null; page: number | null; documentId: string | null; documentTitle: string | null; grade: GradeResult }>> {
  const repo = await getRepository();
  const course = await repo.getCourse(input.courseId);
  if (!course || course.userId !== input.userId) return fail("not_found", "That course is not on your account.", 404);
  const question = await repo.getQuestion(input.questionId);
  if (!question) return fail("not_found", "That question is not in this exam.", 404);
  const concept = await repo.getConcept(question.conceptId);
  if (!concept || concept.courseId !== input.courseId) return fail("not_found", "That question is not in this exam.", 404);
  const outcome = input.choice === "unknown" ? "unknown" : input.choice === question.answerIndex ? "correct" : "incorrect";
  const grade = await gradeAnswer({
    userId: input.userId,
    conceptId: concept.id,
    courseId: input.courseId,
    source: "quiz",
    outcome,
    itemId: question.id,
    dedupeKey: `exam:${input.attemptId}:${question.id}`,
  });
  const document = await repo.getDocument(concept.documentId);
  return {
    ok: true,
    data: {
      correct: outcome === "correct",
      explanation: question.explanation,
      mixUp: mixUpFor(question, input.choice),
      page: question.sourcePage,
      documentId: document?.id ?? null,
      documentTitle: document?.title ?? null,
      grade,
    },
  };
}
