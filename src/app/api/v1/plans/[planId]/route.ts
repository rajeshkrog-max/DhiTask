/** GET /api/v1/plans/:planId — the Milestone 1 study-plan contract. */
import { connection } from "next/server";

import { dhiriseApi } from "@/server/dhirise-api";
import { respond } from "@/server/http";


export async function GET(_request: Request, context: { params: Promise<{ planId: string }> }) {
  await connection();
  const { planId } = await context.params;
  return respond(await dhiriseApi.getStudyPlan(planId));
}
