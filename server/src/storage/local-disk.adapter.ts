import crypto from "node:crypto";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import type { PresignUploadResponse } from "@music-manager/shared";
import type {
  ObjectRange,
  PresignRequest,
  StorageAdapter,
  StoredObjectMeta,
} from "./storage.interface.js";

const EXT_CONTENT_TYPE: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

interface SignedLocalUploadPayload {
  key: string;
  kind: "audio" | "cover";
  mimeType: string;
  maxSize: number;
  exp: number;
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

export class LocalDiskStorageAdapter implements StorageAdapter {
  readonly provider = "local" as const;
  private readonly baseDir: string;
  private readonly publicApiUrl: string;
  private readonly signingSecret: string;

  constructor(options: { baseDir: string; publicApiUrl: string; signingSecret: string }) {
    this.baseDir = path.resolve(options.baseDir);
    this.publicApiUrl = options.publicApiUrl.replace(/\/$/, "");
    this.signingSecret = options.signingSecret;
  }

  private resolveSafePath(key: string): string {
    const cleaned = key.replace(/^\/+/, "");
    const resolved = path.resolve(this.baseDir, cleaned);
    if (!resolved.startsWith(this.baseDir + path.sep) && resolved !== this.baseDir) {
      throw new Error("Invalid storage key path");
    }
    return resolved;
  }

  private signToken(payload: SignedLocalUploadPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
    const sig = crypto
      .createHmac("sha256", this.signingSecret)
      .update(encoded)
      .digest("base64url");
    return `${encoded}.${sig}`;
  }

  verifyLocalUploadToken(
    token: string,
  ): { key: string; kind: "audio" | "cover"; mimeType: string; maxSize: number } | null {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;

    const expected = crypto
      .createHmac("sha256", this.signingSecret)
      .update(encoded)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encoded, "base64url").toString("utf-8"),
      ) as SignedLocalUploadPayload;
      if (Date.now() > payload.exp) return null;
      return {
        key: payload.key,
        kind: payload.kind,
        mimeType: payload.mimeType,
        maxSize: payload.maxSize,
      };
    } catch {
      return null;
    }
  }

  async createPresignedUpload(input: PresignRequest): Promise<PresignUploadResponse> {
    const ext = sanitizeExtension(input.fileName, input.mimeType);
    const key = `${input.userId}/${input.kind}/${crypto.randomUUID()}${ext}`;
    const expiresInSec = 600;
    const token = this.signToken({
      key,
      kind: input.kind,
      mimeType: input.mimeType,
      maxSize: input.fileSize + 1024 * 64,
      exp: Date.now() + expiresInSec * 1000,
    });

    return {
      uploadUrl: `${this.publicApiUrl}/api/v1/uploads/direct/${token}`,
      key,
      publicUrl: this.getPublicUrl(key),
      method: "PUT",
      headers: {
        "Content-Type": input.mimeType,
      },
      expiresInSec,
    };
  }

  async putObject(key: string, data: Buffer): Promise<string> {
    const filePath = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, data);
    return this.getPublicUrl(key);
  }

  async getObjectMeta(key: string): Promise<StoredObjectMeta | null> {
    try {
      const filePath = this.resolveSafePath(key);
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) return null;
      const ext = path.extname(filePath).toLowerCase();
      return {
        size: stat.size,
        contentType: EXT_CONTENT_TYPE[ext] ?? "application/octet-stream",
      };
    } catch {
      return null;
    }
  }

  async readObjectBuffer(key: string): Promise<Buffer | null> {
    try {
      const filePath = this.resolveSafePath(key);
      return await fs.readFile(filePath);
    } catch {
      return null;
    }
  }

  async createReadStream(key: string, range?: ObjectRange): Promise<Readable | null> {
    try {
      const filePath = this.resolveSafePath(key);
      await fs.access(filePath);
      return createReadStream(
        filePath,
        range ? { start: range.start, end: range.end } : undefined,
      );
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    // Never delete shared seed assets or legacy placeholders
    if (!key || key.startsWith("seed/") || key === "legacy-migration-placeholder") {
      return;
    }
    try {
      const filePath = this.resolveSafePath(key);
      await fs.unlink(filePath);
    } catch {
      // Ignore already-deleted objects
    }
  }

  getPublicUrl(key: string): string {
    const cleaned = key.replace(/^\/+/, "");
    return `${this.publicApiUrl}/api/v1/uploads/stream/${cleaned}`;
  }
}
