import express, { Router } from "express";
import {
  extractMetadataSchema,
  MAX_AUDIO_FILE_BYTES,
  MAX_COVER_FILE_BYTES,
  presignUploadSchema,
} from "@music-manager/shared";
import { AppError } from "../../lib/errors.js";
import { createRequireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import type { AuthService } from "../../services/auth.service.js";
import { detectAudioMagicBytes, detectImageMagicBytes } from "../../storage/magic-bytes.js";
import { extractAudioMetadata } from "../../storage/metadata.service.js";
import type { StorageAdapter } from "../../storage/storage.interface.js";

export function createUploadsRouter(storage: StorageAdapter, authService: AuthService): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);

  router.post("/presign", requireAuth, validateBody(presignUploadSchema), async (req, res, next) => {
    try {
      const result = await storage.createPresignedUpload({
        userId: req.user!.id,
        kind: req.body.kind,
        fileName: req.body.fileName,
        mimeType: req.body.mimeType,
        fileSize: req.body.fileSize,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // Direct presigned upload target for LocalDisk development/test mode
  router.put(
    "/direct/:token",
    express.raw({ type: "*/*", limit: MAX_AUDIO_FILE_BYTES + 1024 * 64 }),
    async (req, res, next) => {
      try {
        if (!storage.verifyLocalUploadToken) {
          throw new AppError(400, "UNSUPPORTED_UPLOAD_MODE", "Direct local upload is disabled");
        }
        const verified = storage.verifyLocalUploadToken(String(req.params.token ?? ""));
        if (!verified) {
          throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Upload URL is invalid or expired");
        }

        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          throw new AppError(400, "EMPTY_UPLOAD", "Upload body cannot be empty");
        }

        const limit = verified.kind === "audio" ? MAX_AUDIO_FILE_BYTES : MAX_COVER_FILE_BYTES;
        if (body.length > limit) {
          throw new AppError(413, "FILE_TOO_LARGE", "Uploaded file exceeds size limit");
        }

        if (verified.kind === "audio") {
          const detected = detectAudioMagicBytes(body.subarray(0, 32));
          if (!detected) {
            throw new AppError(
              400,
              "INVALID_AUDIO_MAGIC_BYTES",
              "File signature is not a valid MP3, M4A, WAV, or OGG audio file",
            );
          }
        } else {
          const detectedImg = detectImageMagicBytes(body.subarray(0, 16));
          if (!detectedImg) {
            throw new AppError(
              400,
              "INVALID_IMAGE_MAGIC_BYTES",
              "Cover file signature is not a valid JPEG, PNG, or WebP image",
            );
          }
        }

        const publicUrl = await storage.putObject(verified.key, body, verified.mimeType);
        res.status(200).json({ key: verified.key, publicUrl, size: body.length });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/extract-metadata",
    requireAuth,
    validateBody(extractMetadataSchema),
    async (req, res, next) => {
      try {
        const audioKey = String(req.body.audioKey);
        if (!audioKey.startsWith(`${req.user!.id}/`) && !audioKey.startsWith("seed/")) {
          throw new AppError(403, "FORBIDDEN", "Cannot inspect an upload you do not own");
        }
        const meta = await extractAudioMetadata(
          storage,
          req.user!.id,
          audioKey,
          req.body.mimeType,
        );
        res.status(200).json(meta);
      } catch (err) {
        next(err);
      }
    },
  );

  // HTTP Range streaming endpoint (206 Partial Content for audio seeking)
  router.get("/stream/*", async (req, res, next) => {
    try {
      const rawKey = String((req.params as Record<string, string>)["0"] ?? "");
      if (!rawKey || rawKey.includes("..")) {
        throw new AppError(400, "INVALID_KEY", "Invalid media key");
      }

      const meta = await storage.getObjectMeta(rawKey);
      if (!meta) {
        throw new AppError(404, "MEDIA_NOT_FOUND", "Media object not found");
      }

      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", meta.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

      const rangeHeader = req.headers.range;
      if (rangeHeader && rangeHeader.startsWith("bytes=")) {
        const [startStr, endStr] = rangeHeader.replace("bytes=", "").split("-");
        const start = startStr ? Number.parseInt(startStr, 10) : 0;
        const end = endStr ? Number.parseInt(endStr, 10) : meta.size - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          end >= meta.size ||
          start > end
        ) {
          res.status(416).setHeader("Content-Range", `bytes */${meta.size}`).end();
          return;
        }

        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${meta.size}`);
        res.setHeader("Content-Length", String(chunkSize));

        const stream = await storage.createReadStream(rawKey, { start, end });
        if (!stream) {
          throw new AppError(404, "MEDIA_NOT_FOUND", "Media stream unavailable");
        }
        stream.on("error", next);
        stream.pipe(res);
        return;
      }

      res.status(200);
      res.setHeader("Content-Length", String(meta.size));
      const stream = await storage.createReadStream(rawKey);
      if (!stream) {
        throw new AppError(404, "MEDIA_NOT_FOUND", "Media stream unavailable");
      }
      stream.on("error", next);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
