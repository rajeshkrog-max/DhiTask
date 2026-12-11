/**
 * Cloudflare R2 storage adapter.
 *
 * R2 speaks the S3 API. This module is constructed only when
 * `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and
 * `R2_BUCKET` are all set. `signedPutUrl` returns a presigned PUT the
 * browser can upload to directly; the app then stores `storageKey` on the
 * document row and parses the object from the bucket.
 *
 * The client never sees the secret key.
 */
import "server-only";

import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import type { SignedUpload, StorageAdapter } from "@/storage/types";

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET,
  );
}

export class R2Storage implements StorageAdapter {
  readonly kind = "r2" as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const accountId = process.env.R2_ACCOUNT_ID;
    const bucket = process.env.R2_BUCKET;
    if (!accountId || !bucket || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
      throw new Error("R2 storage was constructed without R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET.");
    }
    this.bucket = bucket;
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  async put(storageKey: string, body: Uint8Array, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async get(storageKey: string): Promise<Uint8Array | null> {
    try {
      const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: storageKey }));
      if (!result.Body) return null;
      const bytes = await result.Body.transformToByteArray();
      return new Uint8Array(bytes);
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw error;
    }
  }

  async signedPutUrl(storageKey: string, contentType: string): Promise<SignedUpload> {
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: storageKey, ContentType: contentType });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: 15 * 60 });
    return {
      storageKey,
      uploadUrl,
      method: "PUT",
      headers: { "content-type": contentType },
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  }

  async signedGetUrl(storageKey: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: storageKey });
    return getSignedUrl(this.client, command, { expiresIn: 15 * 60 });
  }
}
