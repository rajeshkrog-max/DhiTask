/**
 * Load the current student and turn a service result into the JSON envelope.
 * Route files still export `runtime` and `dynamic` themselves — Next.js only
 * reads those exports from `route.ts`.
 */
import "server-only";

import type { UserRecord } from "@/db/records";
import { requireUser } from "@/server/auth/session";
import { respond, type ServiceResult } from "@/server/http";

export async function withUser<T>(run: (user: UserRecord) => Promise<ServiceResult<T>>) {
  const user = await requireUser();
  if (!user.ok) return respond(user);
  return respond(await run(user.data));
}
