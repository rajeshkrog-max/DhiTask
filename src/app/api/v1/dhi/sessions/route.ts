/**
 * POST /api/v1/dhi/sessions — open a Learn-with-Dhi session for a concept.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { openSession } from "@/server/services/learn";
import { openSessionSchema } from "@/server/validators";


export async function POST(request: Request) {
  await connection();
  const parsed = parseBody(openSessionSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) =>
    openSession({
      userId: user.id,
      conceptId: parsed.data.conceptId,
      language: parsed.data.language,
      taskId: parsed.data.taskId,
      stage: parsed.data.stage,
    }),
  );
}
