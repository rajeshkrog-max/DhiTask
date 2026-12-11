/** POST /api/v1/trial { courseId, studyTime?, focusMinutes? } — start the 7-day plan on one chapter. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { startTrial } from "@/server/services/roadmap";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as unknown;
  return withUser((user) => startTrial(user.id, body));
}
