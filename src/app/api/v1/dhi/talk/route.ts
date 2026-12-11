/** POST /api/v1/dhi/talk { messages: [{ role, body }] } — free conversation with Dhi (not tied to a topic). */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { talkToDhi } from "@/server/services/talk";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as unknown;
  return withUser((user) => talkToDhi(user.id, body));
}
