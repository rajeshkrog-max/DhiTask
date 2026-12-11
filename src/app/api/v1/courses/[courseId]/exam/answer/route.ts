/**
 * POST /api/v1/courses/:courseId/exam/answer
 * Body: { attemptId, questionId, choice }.
 */
import { connection } from "next/server";
import { z } from "zod";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { answerExam } from "@/server/services/exam";


const schema = z.object({
  attemptId: z.string().min(1),
  questionId: z.string().min(1),
  choice: z.union([z.number().int().min(0).max(3), z.literal("unknown")]),
});

export async function POST(request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) => answerExam({ userId: user.id, courseId, ...parsed.data }));
}
