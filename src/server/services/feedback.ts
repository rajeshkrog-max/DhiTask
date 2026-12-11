/**
 * Answer feedback shared by warm-up, level check, quiz and mock exam.
 *
 * Responsibility: when a student picks a wrong choice, return the
 * misunderstanding that choice reveals (questions.choice_notes, written by
 * the AI course builder). Rule-based and older questions have no notes and
 * return null, so callers simply show the explanation.
 *
 * This is the first input to Dhi's student memory: the same "mix-up" text
 * is what later phases record per student (docs/AI_ARCHITECTURE.md).
 */
import type { QuestionRecord } from "@/db/records";

export function mixUpFor(question: Pick<QuestionRecord, "answerIndex" | "choiceNotes">, choice: number | "unknown"): string | null {
  if (choice === "unknown" || choice === question.answerIndex) return null;
  const note = question.choiceNotes?.[choice];
  return typeof note === "string" && note.trim().length > 0 ? note.trim() : null;
}
