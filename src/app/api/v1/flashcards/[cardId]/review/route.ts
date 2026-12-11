/**
 * POST /api/v1/flashcards/:cardId/review
 * Milestone 1 grades (again | hard | good | easy) mapped onto binary right/wrong.
 */
import { connection } from "next/server";
import { z } from "zod";

import { dhiriseApi } from "@/server/dhirise-api";
import { jsonError, parseBody, readJson, respond } from "@/server/http";


const schema = z.object({ grade: z.enum(["again", "hard", "good", "easy"]) });

export async function POST(request: Request, context: { params: Promise<{ cardId: string }> }) {
  await connection();
  const { cardId } = await context.params;
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return respond(await dhiriseApi.reviewFlashcard({ cardId, grade: parsed.data.grade }));
}
