/** GET /api/v1/trial/report — the kind week-1 report and Dhi's suggested daily amount. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { weekReport } from "@/server/services/roadmap";

export async function GET() {
  await connection();
  return withUser((user) => weekReport(user.id));
}
