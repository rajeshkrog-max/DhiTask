/**
 * POST /api/v1/dhi/sessions/:id/stage — move cards → warmup or warmup → chat.
 */
import { connection } from "next/server";
import { z } from "zod";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { advanceLearn } from "@/server/services/learn";


const schema = z.object({ stage: z.enum(["warmup", "chat"]) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) => advanceLearn(user.id, id, parsed.data.stage));
}
