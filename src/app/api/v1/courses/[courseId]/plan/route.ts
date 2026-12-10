/**
 * GET /api/v1/courses/:courseId/plan — sequential sessions and lock state.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getCoursePlan } from "@/server/services/plan";


export async function GET(_request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  return withUser((user) => getCoursePlan(user.id, courseId));
}
