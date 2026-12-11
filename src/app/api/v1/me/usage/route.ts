/** GET /api/v1/me/usage — today's energy and smart answers, XP, streak and a 7-day strip. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getUsage } from "@/server/services/profile";

export async function GET() {
  await connection();
  return withUser((user) => getUsage(user));
}
