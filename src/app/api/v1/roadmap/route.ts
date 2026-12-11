/**
 * POST /api/v1/roadmap { mode, examDate?|days?, restWeekdays, focusMinutes?, chapters: [{ id, weak, days? }] }
 * Save the full plan across subjects (one plan per chapter).
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { saveRoadmap } from "@/server/services/roadmap";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as unknown;
  return withUser((user) => saveRoadmap(user.id, body));
}
