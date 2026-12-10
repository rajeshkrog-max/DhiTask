/**
 * GET /api/v1/courses/:courseId/exam — five practice-exam questions, no answers.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { listExamQuestions } from "@/server/services/exam";


export async function GET(_request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  return withUser((user) => listExamQuestions(user.id, courseId));
}
