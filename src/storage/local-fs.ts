/**
 * Local filesystem storage adapter.
 *
 * Bytes live in `data/blobs/<storageKey>`. `signedPutUrl` points at this
 * app's PUT route with an HMAC query string (see `sign.ts`). `signedGetUrl`
 * points at the document file route, which streams the bytes back.
 *
 * Used whenever the R2 variables are missing. No network calls.
 */
import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { signStorageToken } from "@/storage/sign";
import type { SignedUpload, StorageAdapter } from "@/storage/types";

function rootDir(): string {
  const dir = process.env.DHIRISE_DATA_DIR || path.join(process.cwd(), "data");
  return path.join(dir, "blobs");
}

function safePath(storageKey: string): string {
  const normalised = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = path.join(rootDir(), normalised);
  if (!full.startsWith(rootDir())) throw new Error("Storage key escapes the blob directory.");
  return full;
}

export class LocalStorage implements StorageAdapter {
  readonly kind = "local" as const;

  async put(storageKey: string, body: Uint8Array, contentType: string): Promise<void> {
    void contentType;
    const full = safePath(storageKey);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async get(storageKey: string): Promise<Uint8Array | null> {
    try {
      const bytes = await readFile(safePath(storageKey));
      return new Uint8Array(bytes);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async signedPutUrl(storageKey: string, contentType: string): Promise<SignedUpload> {
    const expiresAtMs = Date.now() + 15 * 60 * 1000;
    const token = signStorageToken(storageKey, expiresAtMs);
    const params = new URLSearchParams({
      key: storageKey,
      exp: String(expiresAtMs),
      token,
    });
    return {
      storageKey,
      uploadUrl: `/api/v1/storage/local-put?${params.toString()}`,
      method: "PUT",
      headers: { "content-type": contentType },
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  async signedGetUrl(storageKey: string): Promise<string> {
    return `/api/v1/storage/local-get?key=${encodeURIComponent(storageKey)}`;
  }
}
