/**
 * POST /api/v1/dhi/course-plan/build
 * Backward-schedules a plan. Costs ⚡1. Body matches `planBuildSchema`.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { buildCoursePlan } from "@/server/services/plan";
import { planBuildSchema } from "@/server/validators";


export async function POST(request: Request) {
  await connection();
  const parsed = parseBody(planBuildSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) => buildCoursePlan({ userId: user.id, ...parsed.data }));
}
