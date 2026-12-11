/**
 * POST /api/v1/courses/:courseId/placement/start
 * Opens an adaptive diagnostic. The first question is in the response.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { startPlacement } from "@/server/services/placement";


export async function POST(_request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  return withUser((user) => startPlacement(user.id, courseId));
}
