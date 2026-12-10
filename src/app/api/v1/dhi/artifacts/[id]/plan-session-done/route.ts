/**
 * POST /api/v1/dhi/artifacts/:id/plan-session-done
 * Marks a plan session (or a learn session) done, awards XP once, unlocks the next row.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { completePlanSession } from "@/server/services/plan";


export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  return withUser((user) => completePlanSession(user.id, id));
}
