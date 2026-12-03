import crypto from "node:crypto";
import { parseBuffer } from "music-metadata";
import type { ExtractedMetadata } from "@music-manager/shared";
import { AppError } from "../lib/errors.js";
import {
  canonicalAudioMimeType,
  canonicalImageMimeType,
  detectAudioMagicBytes,
  detectImageMagicBytes,
} from "./magic-bytes.js";
import type { StorageAdapter } from "./storage.interface.js";

export async function extractAudioMetadata(
  storage: StorageAdapter,
  userId: string,
  audioKey: string,
  hintMimeType?: string,
): Promise<ExtractedMetadata> {
  const buffer = await storage.readObjectBuffer(audioKey);
  if (!buffer || buffer.length === 0) {
    throw new AppError(404, "UPLOAD_NOT_FOUND", "Uploaded audio file not found in storage");
  }

  const detected = detectAudioMagicBytes(buffer.subarray(0, 32));
  if (!detected) {
    await storage.deleteObject(audioKey);
    throw new AppError(
      400,
      "INVALID_AUDIO_FILE",
      "Uploaded file failed audio magic-byte validation (allowed: MP3, M4A, WAV, OGG)",
    );
  }

  const mimeType = canonicalAudioMimeType(detected);

  let title: string | null = null;
  let artist: string | null = null;
  let album: string | null = null;
  let durationSec = 0;
  let coverUrl: string | null = null;
  let coverKey: string | null = null;

  try {
    const parsed = await parseBuffer(
      buffer,
      { mimeType: hintMimeType ?? mimeType, size: buffer.length },
      { duration: true },
    );

    title = parsed.common.title?.trim() || null;
    artist = parsed.common.artist?.trim() || parsed.common.albumartist?.trim() || null;
    album = parsed.common.album?.trim() || null;
    durationSec = Math.max(0, Math.round(parsed.format.duration ?? 0));

    const picture = parsed.common.picture?.[0];
    if (picture && picture.data.length > 0) {
      const picBuffer = Buffer.from(picture.data);
      const imgFormat = detectImageMagicBytes(picBuffer.subarray(0, 16));
      if (imgFormat) {
        const ext = imgFormat === "jpeg" ? ".jpg" : `.${imgFormat}`;
        coverKey = `${userId}/cover/${crypto.randomUUID()}${ext}`;
        coverUrl = await storage.putObject(coverKey, picBuffer, canonicalImageMimeType(imgFormat));
      }
    }
  } catch {
    // Fallback gracefully if a valid minimal audio file has sparse metadata headers
    durationSec = 0;
  }

  return {
    title,
    artist,
    album,
    durationSec,
    coverUrl,
    coverKey,
    fileSize: buffer.length,
    mimeType,
  };
}
