/** GET /api/v1/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD — sessions by day, subjects, trial and exam countdown. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getCalendar } from "@/server/services/roadmap";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  return withUser((user) => getCalendar(user.id, from && day.test(from) ? from : undefined, to && day.test(to) ? to : undefined));
}
