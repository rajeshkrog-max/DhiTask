/** GET /api/v1/notes/:chapterId — the student's personal notes for a prepared chapter (read in the app). */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getPreparedNotes } from "@/server/services/notes";

export async function GET(_request: Request, context: { params: Promise<{ chapterId: string }> }) {
  await connection();
  const { chapterId } = await context.params;
  return withUser((user) => getPreparedNotes(user.id, chapterId));
}
