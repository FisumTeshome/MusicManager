import type { Readable } from "node:stream";
import type { PresignUploadResponse } from "@music-manager/shared";

export interface PresignRequest {
  userId: string;
  kind: "audio" | "cover";
  fileName: string;
  mimeType: string;
  fileSize: number;
}

export interface StoredObjectMeta {
  size: number;
  contentType: string;
}

export interface ObjectRange {
  start: number;
  end: number;
}

export interface StorageAdapter {
  readonly provider: "local" | "s3";
  createPresignedUpload(input: PresignRequest): Promise<PresignUploadResponse>;
  verifyLocalUploadToken?(
    token: string,
  ): { key: string; kind: "audio" | "cover"; mimeType: string; maxSize: number } | null;
  putObject(key: string, data: Buffer, mimeType: string): Promise<string>;
  getObjectMeta(key: string): Promise<StoredObjectMeta | null>;
  readObjectBuffer(key: string): Promise<Buffer | null>;
  createReadStream(key: string, range?: ObjectRange): Promise<Readable | null>;
  deleteObject(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}
