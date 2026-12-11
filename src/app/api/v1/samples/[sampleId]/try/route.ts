/** POST /api/v1/samples/:id/try — copy a ready chapter into the student's subjects (once). */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { trySample } from "@/server/services/chapters";

export async function POST(_request: Request, context: { params: Promise<{ sampleId: string }> }) {
  await connection();
  const { sampleId } = await context.params;
  return withUser((user) => trySample(user.id, sampleId));
}
