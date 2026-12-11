/**
 * POST /api/v1/tasks/:taskId/open — href for the next screen of a plan row.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { openTask } from "@/server/services/learn";


export async function POST(_request: Request, context: { params: Promise<{ taskId: string }> }) {
  await connection();
  const { taskId } = await context.params;
  return withUser((user) => openTask(user.id, taskId));
}
