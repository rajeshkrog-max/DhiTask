/**
 * POST /api/v1/courses/:courseId/placement/answer
 * Body: { attemptId, questionId, choice: 0-3 | "unknown" }.
 * Returns feedback, the next question, or the finished summary.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { answerPlacement } from "@/server/services/placement";
import { placementAnswerSchema } from "@/server/validators";


export async function POST(request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  const parsed = parseBody(placementAnswerSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) => answerPlacement({ userId: user.id, courseId, ...parsed.data }));
}
