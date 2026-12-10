/**
 * GET /api/v1/courses/:courseId/map
 * Hero topic, % solid, topic rings, and the active plan summary.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getCourseMap } from "@/server/services/workspace";


export async function GET(_request: Request, context: { params: Promise<{ courseId: string }> }) {
  await connection();
  const { courseId } = await context.params;
  return withUser((user) => getCourseMap(user.id, courseId));
}
