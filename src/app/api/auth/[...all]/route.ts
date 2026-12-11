/**
 * Better Auth catch-all.
 *
 * When DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL are set, this
 * delegates to Better Auth (email OTP and, if configured, Google). Otherwise
 * it returns 503 and the app keeps the demo session.
 */
import { connection } from "next/server";
import { NextResponse } from "next/server";

import { getAuth } from "@/server/auth/better-auth";


async function handle(request: Request) {
  await connection();
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "not_implemented",
          message: "Better Auth needs DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL. Local demo sign-in does not use this route.",
        },
      },
      { status: 503 },
    );
  }
  return auth.handler(request);
}

export { handle as GET, handle as POST };
