/**
 * POST /api/v1/artifacts/:id/quiz — grade one quiz question inside a material.
 */
import { connection } from "next/server";
import { z } from "zod";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { gradeQuizQuestion } from "@/server/services/materials";


const schema = z.object({
  questionId: z.string().min(1),
  choice: z.union([z.number().int().min(0).max(3), z.literal("unknown")]),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) => gradeQuizQuestion({ userId: user.id, materialId: id, ...parsed.data }));
}
