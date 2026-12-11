/**
 * POST /api/v1/artifacts/:id/review — binary flashcard grade (right | wrong).
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { reviewCard } from "@/server/services/materials";
import { reviewSchema } from "@/server/validators";


export async function POST(request: Request) {
  await connection();
  const parsed = parseBody(reviewSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) => reviewCard({ userId: user.id, cardId: parsed.data.cardId, grade: parsed.data.grade }));
}
