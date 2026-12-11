/**
 * "Report this question" (docs/QUALITY.md, step 3).
 *
 * Responsibility: a student flags a question with a reason. The question is
 * hidden for that student everywhere questions are picked (warm-up, level
 * check, mock exam, quiz) through `hideReported`. Reports are counted by
 * reason in the quality numbers so fixes target patterns, not single PDFs.
 *
 * A student can only report questions from their own courses.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { QuestionRecord, ReportReason } from "@/db/records";
import { fail, type ServiceResult } from "@/server/http";

export const REPORT_REASONS: ReportReason[] = ["wrong_answer", "two_correct", "confusing", "not_in_notes", "other"];

export async function reportQuestion(input: {
  userId: string;
  questionId: string;
  reason: ReportReason;
  note?: string | null;
}): Promise<ServiceResult<{ hidden: true }>> {
  const repo = await getRepository();
  const question = await repo.getQuestion(input.questionId);
  const concept = question ? await repo.getConcept(question.conceptId) : null;
  const course = concept ? await repo.getCourse(concept.courseId) : null;
  if (!question || !concept || !course || course.userId !== input.userId) {
    return fail("not_found", "That question was not found.", 404);
  }
  await repo.insertQuestionReport({
    id: randomUUID(),
    userId: input.userId,
    questionId: question.id,
    conceptId: concept.id,
    courseId: course.id,
    reason: input.reason,
    note: input.note?.trim().slice(0, 500) || null,
    createdAt: new Date().toISOString(),
  });
  return { ok: true, data: { hidden: true } };
}

/** Drop questions this student has reported. */
export async function hideReported<T extends Pick<QuestionRecord, "id">>(userId: string, questions: T[]): Promise<T[]> {
  const repo = await getRepository();
  const hidden = new Set(await repo.listReportedQuestionIds(userId));
  return hidden.size === 0 ? questions : questions.filter((question) => !hidden.has(question.id));
}
