import crypto from "node:crypto";
import path from "node:path";
import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { PresignUploadResponse } from "@music-manager/shared";
import type {
  ObjectRange,
  PresignRequest,
  StorageAdapter,
  StoredObjectMeta,
} from "./storage.interface.js";

export interface S3StorageOptions {
  endpoint: string | undefined;
  region: string;
  bucket: string;
  accessKeyId: string | undefined;
  secretAccessKey: string | undefined;
  publicBaseUrl: string | undefined;
  publicApiUrl: string;
  forcePathStyle: boolean;
}

function sanitizeExtension(fileName: string, mimeType: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (/^\.[a-z0-9]{2,5}$/.test(ext)) return ext;
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return ".mp3";
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return ".m4a";
  if (mimeType.includes("wav")) return ".wav";
  if (mimeType.includes("ogg")) return ".ogg";
  if (mimeType.includes("png")) return ".png";
  if (mimeType.includes("webp")) return ".webp";
  return ".jpg";
}

export class S3StorageAdapter implements StorageAdapter {
  readonly provider = "s3" as const;
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string | undefined;
  private readonly publicApiUrl: string;

  constructor(options: S3StorageOptions) {
    if (!options.bucket) {
      throw new Error("S3_BUCKET is required when STORAGE_PROVIDER=s3");
    }
    this.bucket = options.bucket;
    this.publicBaseUrl = options.publicBaseUrl?.replace(/\/$/, "");
    this.publicApiUrl = options.publicApiUrl.replace(/\/$/, "");

    this.client = new S3Client({
      region: options.region || "auto",
      ...(options.endpoint ? { endpoint: options.endpoint } : {}),
      forcePathStyle: options.forcePathStyle,
      ...(options.accessKeyId && options.secretAccessKey
        ? {
            credentials: {
              accessKeyId: options.accessKeyId,
              secretAccessKey: options.secretAccessKey,
            },
          }
        : {}),
    });
  }

  async createPresignedUpload(input: PresignRequest): Promise<PresignUploadResponse> {
    const ext = sanitizeExtension(input.fileName, input.mimeType);
    const key = `${input.userId}/${input.kind}/${crypto.randomUUID()}${ext}`;
    const expiresInSec = 600;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: input.mimeType,
      ContentLength: input.fileSize,
    });

    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: expiresInSec });

    return {
      uploadUrl,
      key,
      publicUrl: this.getPublicUrl(key),
      method: "PUT",
      headers: {
        "Content-Type": input.mimeType,
      },
      expiresInSec,
    };
  }

  async putObject(key: string, data: Buffer, mimeType: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: data,
        ContentType: mimeType,
      }),
    );
    return this.getPublicUrl(key);
  }

  async getObjectMeta(key: string): Promise<StoredObjectMeta | null> {
    try {
      const output = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      return {
        size: output.ContentLength ?? 0,
        contentType: output.ContentType ?? "application/octet-stream",
      };
    } catch {
      return null;
    }
  }

  async readObjectBuffer(key: string): Promise<Buffer | null> {
    try {
      const output = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      if (!output.Body) return null;
      const bytes = await output.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch {
      return null;
    }
  }

  async createReadStream(key: string, range?: ObjectRange): Promise<Readable | null> {
    try {
      const output = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          ...(range ? { Range: `bytes=${range.start}-${range.end}` } : {}),
        }),
      );
      if (!output.Body) return null;
      if (output.Body instanceof Readable) {
        return output.Body;
      }
      const bytes = await output.Body.transformToByteArray();
      return Readable.from(Buffer.from(bytes));
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    if (!key || key.startsWith("seed/") || key === "legacy-migration-placeholder") {
      return;
    }
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
    } catch {
      // Ignore missing objects on delete
    }
  }

  getPublicUrl(key: string): string {
    const cleaned = key.replace(/^\/+/, "");
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${cleaned}`;
    }
    return `${this.publicApiUrl}/api/v1/uploads/stream/${cleaned}`;
  }
}
