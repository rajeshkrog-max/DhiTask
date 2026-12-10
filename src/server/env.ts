/**
 * Server environment access.
 *
 * Importing this module does not require any variable to be set, so a
 * missing `.env` cannot take down the marketing site. Call `requireServerEnv`
 * only from a route that is about to talk to Postgres, R2, OpenRouter,
 * Better Auth, or Razorpay.
 *
 * Client components must not import this file (`server-only` enforces that).
 */
import "server-only";

const SERVER_KEYS = [
  "DATABASE_URL",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "OPENROUTER_API_KEY",
  "OPENROUTER_MODEL",
  "EMBEDDING_MODEL",
  "EMBEDDING_API_KEY",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
] as const;

export type ServerEnvKey = (typeof SERVER_KEYS)[number];
export type ServerEnv = Record<ServerEnvKey, string>;

export function readServerEnv(): Partial<ServerEnv> {
  const env: Partial<ServerEnv> = {};
  for (const key of SERVER_KEYS) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  return env;
}

export function requireServerEnv(): ServerEnv {
  const env = readServerEnv();
  const missing = SERVER_KEYS.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing ${missing.join(", ")}. Copy .env.example when you wire a backend service. The landing page does not need these.`,
    );
  }
  return env as ServerEnv;
}
