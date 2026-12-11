/**
 * POST /api/v1/questions/:questionId/report
 * Body: { reason: "wrong_answer" | "two_correct" | "confusing" | "not_in_notes" | "other", note?: string }
 * The question is hidden for this student from then on. See docs/QUALITY.md.
 */
import { connection } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth/session";
import { jsonError, parseBody, readJson, respond } from "@/server/http";
import { REPORT_REASONS, reportQuestion } from "@/server/services/reports";

const schema = z.object({
  reason: z.enum(REPORT_REASONS as [string, ...string[]]),
  note: z.string().max(500).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ questionId: string }> }) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const { questionId } = await context.params;
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return respond(
    await reportQuestion({
      userId: user.data.id,
      questionId,
      reason: parsed.data.reason as (typeof REPORT_REASONS)[number],
      note: parsed.data.note ?? null,
    }),
  );
}
