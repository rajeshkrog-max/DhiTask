/**
 * GET /api/v1/artifacts/:id — flashcards, a quiz, or a study guide.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getArtifact } from "@/server/services/materials";


export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  return withUser((user) => getArtifact(user.id, id));
}
