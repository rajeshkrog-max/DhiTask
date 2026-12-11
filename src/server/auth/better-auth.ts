/**
 * Better Auth, constructed only when the deployment has a database.
 *
 * Required together: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`.
 * Optional: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` enable Google.
 * Email OTP is always registered. Without an SMTP provider the OTP is written
 * to `data/last-otp.txt` outside production and is never returned to the browser.
 *
 * The adapter maps Better Auth's `user` model onto our `users` table and uses
 * `session`, `account`, and `verification` from `src/db/schema/auth.ts`.
 * When the variables are missing, `getAuth()` returns null and the app uses
 * the demo session instead.
 */
import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export function isBetterAuthConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_URL);
}

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

type AuthInstance = {
  handler: (request: Request) => Promise<Response>;
  api: {
    getSession: (input: { headers: Headers }) => Promise<{ user: { id: string; email: string; name: string } } | null>;
  };
};

let pending: Promise<AuthInstance | null> | null = null;

export function getAuth(): Promise<AuthInstance | null> {
  if (!isBetterAuthConfigured()) return Promise.resolve(null);
  if (!pending) pending = createAuth();
  return pending;
}

async function createAuth(): Promise<AuthInstance> {
  const { betterAuth } = await import("better-auth");
  const { drizzleAdapter } = await import("better-auth/adapters/drizzle");
  const { emailOTP } = await import("better-auth/plugins");
  const { nextCookies } = await import("better-auth/next-js");
  const { getDb } = await import("@/db");
  const { authAccounts, authSessions, authVerifications, users } = await import("@/db/schema");

  const auth = betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: users,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
      },
    }),
    socialProviders: isGoogleConfigured()
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID ?? "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
          },
        }
      : undefined,
    plugins: [
      emailOTP({
        async sendVerificationOTP({ email, otp, type }) {
          if (process.env.NODE_ENV === "production") return;
          const dir = process.env.DHIRISE_DATA_DIR || path.join(process.cwd(), "data");
          await mkdir(dir, { recursive: true });
          await writeFile(path.join(dir, "last-otp.txt"), `${type} ${email} ${otp}\n`, "utf8");
        },
      }),
      nextCookies(),
    ],
  });

  return auth as unknown as AuthInstance;
}
