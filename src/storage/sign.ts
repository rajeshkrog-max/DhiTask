/**
 * HMAC tokens for the local presigned upload URL.
 *
 * The local adapter cannot ask Cloudflare for a signature. It signs
 * `storageKey.expiresAt` with `BETTER_AUTH_SECRET` or a dev constant and
 * checks it on `PUT /api/v1/storage/local-put`. The token is not a user
 * session. R2 uses real S3 signatures instead of this helper.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  return process.env.BETTER_AUTH_SECRET || "dhirise-local-dev-signing";
}

export function signStorageToken(storageKey: string, expiresAt: number): string {
  return createHmac("sha256", secret()).update(`${storageKey}.${expiresAt}`).digest("hex");
}

export function verifyStorageToken(storageKey: string, expiresAt: number, token: string): boolean {
  if (!token || expiresAt < Date.now()) return false;
  const expected = signStorageToken(storageKey, expiresAt);
  const left = Buffer.from(expected);
  const right = Buffer.from(token);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
