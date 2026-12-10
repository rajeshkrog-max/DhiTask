/**
 * GET /api/v1/dhi/sessions/:id — cards, warm-up cursor, and chat history.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getLearnSession } from "@/server/services/learn";


export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  return withUser((user) => getLearnSession(user.id, id));
}
