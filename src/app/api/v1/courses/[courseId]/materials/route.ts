/**
 * POST /api/v1/courses/:courseId/materials
 * Creates a flashcard deck, quiz, or study guide. Costs ⚡1.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { createMaterial } from "@/server/services/materials";
import { materialSchema } from "@/server/validators";


export async function POST(request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  const parsed = parseBody(materialSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) =>
    createMaterial({
      userId: user.id,
      courseId,
      conceptId: parsed.data.conceptId ?? null,
      kind: parsed.data.kind,
      difficulty: parsed.data.difficulty,
      count: parsed.data.count,
      note: parsed.data.note,
      proModel: parsed.data.proModel,
    }),
  );
}
