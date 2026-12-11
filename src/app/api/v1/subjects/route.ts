/** GET /api/v1/subjects — the student's subjects with their chapters and progress. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { listSubjects } from "@/server/services/chapters";

export async function GET() {
  await connection();
  return withUser((user) => listSubjects(user.id));
}
