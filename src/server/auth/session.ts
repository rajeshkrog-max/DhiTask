/**
 * Current student.
 *
 * With Better Auth configured, the id comes from the session cookie and the
 * row is loaded (or created) in the repository. Without it, every request
 * is Rajesh on the seeded Biology course — `GET /app` needs no login.
 *
 * Output: a `UserRecord`, or null when real auth is on and nobody is signed in.
 */
import "server-only";

import { headers } from "next/headers";

import { getRepository } from "@/db";
import type { UserRecord } from "@/db/records";
import { DEMO_USER_ID } from "@/lib/demo-ids";
import { getAuth, isBetterAuthConfigured } from "@/server/auth/better-auth";
import { fail, type ServiceResult } from "@/server/http";

export async function getCurrentUser(): Promise<UserRecord | null> {
  const repo = await getRepository();
  if (!isBetterAuthConfigured()) {
    return repo.getUser(DEMO_USER_ID);
  }
  const auth = await getAuth();
  if (!auth) return repo.getUser(DEMO_USER_ID);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const existing = await repo.getUser(session.user.id);
  if (existing) return existing;
  const now = new Date().toISOString();
  const created: UserRecord = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name || "Student",
    image: null,
    emailVerified: true,
    examTrack: null,
    languageMode: "english",
    tier: "free",
    timezone: "Asia/Kolkata",
    createdAt: now,
    updatedAt: now,
  };
  await repo.insertUser(created);
  return created;
}

export async function requireUser(): Promise<ServiceResult<UserRecord>> {
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized", "Sign in to continue.", 401);
  return { ok: true, data: user };
}
