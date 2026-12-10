/**
 * Storage adapter contract.
 *
 * PDFs are not stored in Postgres. Both adapters save bytes under a
 * `storageKey` and can mint a URL the browser uploads to directly.
 *
 * - `LocalStorage`: files under `data/blobs`. The "presigned" URL is a
 *   same-origin PUT signed with HMAC, so local dev needs no cloud keys.
 * - `R2Storage`: Cloudflare R2 through the S3 API. `signedPutUrl` is a real
 *   presigned PUT. Used only when the R2 env vars are all set.
 */
export type SignedUpload = {
  storageKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
};

export interface StorageAdapter {
  readonly kind: "local" | "r2";
  put(storageKey: string, body: Uint8Array, contentType: string): Promise<void>;
  get(storageKey: string): Promise<Uint8Array | null>;
  signedPutUrl(storageKey: string, contentType: string): Promise<SignedUpload>;
  signedGetUrl(storageKey: string): Promise<string>;
}
