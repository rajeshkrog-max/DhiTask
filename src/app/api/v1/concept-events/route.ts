/**
 * POST /api/v1/concept-events
 * Records one graded answer and updates mastery + capped XP.
 * Body: { conceptId, courseId, source, outcome, itemId, dedupeKey? }.
 */
import { randomUUID } from "node:crypto";

import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson } from "@/server/http";
import { gradeAnswer } from "@/server/services/grading";
import { conceptEventSchema } from "@/server/validators";


export async function POST(request: Request) {
  await connection();
  const parsed = parseBody(conceptEventSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return withUser((user) =>
    gradeAnswer({
      userId: user.id,
      conceptId: parsed.data.conceptId,
      courseId: parsed.data.courseId,
      source: parsed.data.source,
      outcome: parsed.data.outcome,
      itemId: parsed.data.itemId,
      dedupeKey: parsed.data.dedupeKey ?? `event:${user.id}:${parsed.data.itemId}:${randomUUID()}`,
    }).then((grade) => ({ ok: true as const, data: grade })),
  );
}
