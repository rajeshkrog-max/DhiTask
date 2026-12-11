/** POST /api/v1/calendar/roll — move missed sessions forward from today. Missed days are never failures. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { rollForward } from "@/server/services/roadmap";

export async function POST() {
  await connection();
  return withUser((user) => rollForward(user.id));
}
