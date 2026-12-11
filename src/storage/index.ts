/**
 * Storage selector.
 *
 * R2 when every R2 variable is present, otherwise the local filesystem.
 * The PDF the student uploaded is written here; Postgres and the JSON file
 * only keep the key, the page text, and the concepts.
 */
import "server-only";

import { LocalStorage } from "@/storage/local-fs";
import { isR2Configured, R2Storage } from "@/storage/r2";
import type { StorageAdapter } from "@/storage/types";

export type { SignedUpload, StorageAdapter } from "@/storage/types";

let adapter: StorageAdapter | null = null;

export function getStorage(): StorageAdapter {
  if (!adapter) adapter = isR2Configured() ? new R2Storage() : new LocalStorage();
  return adapter;
}

export function storageKind(): "local" | "r2" {
  return isR2Configured() ? "r2" : "local";
}
