import { Router } from "express";
import {
  duplicateCheckQuerySchema,
  songCreateSchema,
  songQuerySchema,
  songUpdateSchema,
  type SongQuery as SharedSongQuery,
} from "@music-manager/shared";
import type { Repositories } from "../../database/repositories.js";
import { AppError } from "../../lib/errors.js";
import { serializeSong } from "../../lib/serializers.js";
import { createRequireAuth } from "../../middleware/auth.js";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import type { AuthService } from "../../services/auth.service.js";
import { detectAudioMagicBytes } from "../../storage/magic-bytes.js";
import type { StorageAdapter } from "../../storage/storage.interface.js";

export function createSongsRouter(
  repositories: Repositories,
  storage: StorageAdapter,
  authService: AuthService,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);

  router.use(requireAuth);

  router.get("/", validateQuery(songQuerySchema), async (req, res, next) => {
    try {
      const q = res.locals.validatedQuery as SharedSongQuery;
      const page = await repositories.songs.findPage({
        userId: req.user!.id,
        q: q.q,
        flavour: q.flavour,
        albumId: q.albumId,
        sort: q.sort,
        page: q.page,
        limit: q.limit,
      });

      const songIds = page.items.map((item) => item.id);
      const favIds = new Set(await repositories.favorites.getFavoriteSongIds(req.user!.id, songIds));

      res.status(200).json({
        items: page.items.map((song) => serializeSong(song, favIds)),
        page: page.page,
        limit: page.limit,
        total: page.total,
        totalPages: page.totalPages,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/duplicate-check",
    validateQuery(duplicateCheckQuerySchema),
    async (req, res, next) => {
      try {
        const q = res.locals.validatedQuery as {
          title: string;
          artist: string;
          excludeId?: string;
        };
        const existing = await repositories.songs.findDuplicate(
          req.user!.id,
          q.title,
          q.artist,
          q.excludeId,
        );
        res.status(200).json({
          duplicate: Boolean(existing),
          existing: existing ? serializeSong(existing) : null,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get("/:id", async (req, res, next) => {
    try {
      const song = await repositories.songs.findById(String(req.params.id), req.user!.id);
      if (!song) {
        throw new AppError(404, "SONG_NOT_FOUND", "Song not found");
      }
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(req.user!.id, [song.id]),
      );
      res.status(200).json(serializeSong(song, favIds));
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(songCreateSchema), async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const body = req.body;

      // Duplicate check unless explicitly allowed
      if (!body.allowDuplicate) {
        const duplicate = await repositories.songs.findDuplicate(userId, body.title, body.artist);
        if (duplicate) {
          throw new AppError(
            409,
            "DUPLICATE_SONG",
            `"${body.title}" by ${body.artist} already exists in your library`,
          );
        }
      }

      // Verify uploaded object magic bytes when stored under user's key prefix
      if (body.audioKey.startsWith(`${userId}/`)) {
        const buf = await storage.readObjectBuffer(body.audioKey);
        if (!buf || !detectAudioMagicBytes(buf.subarray(0, 32))) {
          await storage.deleteObject(body.audioKey);
          throw new AppError(
            400,
            "INVALID_AUDIO_FILE",
            "Audio object is missing or failed magic-byte validation",
          );
        }
      }

      // Resolve albumId or create album inline if requested
      let albumId: string | null = body.albumId ?? null;
      if (!albumId && body.newAlbumTitle) {
        const existingAlbums = await repositories.albums.list(userId);
        const match = existingAlbums.find(
          (a) => a.title.toLowerCase() === String(body.newAlbumTitle).trim().toLowerCase(),
        );
        if (match) {
          albumId = match.id;
        } else {
          const createdAlbum = await repositories.albums.create({
            userId,
            title: String(body.newAlbumTitle).trim(),
            coverUrl: body.coverUrl ?? null,
            coverKey: body.coverKey ?? null,
          });
          albumId = createdAlbum.id;
        }
      } else if (albumId) {
        const album = await repositories.albums.findById(albumId, userId);
        if (!album) {
          throw new AppError(404, "ALBUM_NOT_FOUND", "Selected album does not exist");
        }
      }

      const song = await repositories.songs.create({
        userId,
        title: body.title,
        artist: body.artist,
        albumId,
        flavour: body.flavour,
        durationSec: body.durationSec,
        audioUrl: body.audioUrl,
        audioKey: body.audioKey,
        coverUrl: body.coverUrl ?? null,
        coverKey: body.coverKey ?? null,
        fileSize: body.fileSize,
        mimeType: body.mimeType,
      });

      res.status(201).json(serializeSong(song, new Set()));
    } catch (err) {
      next(err);
    }
  });

  const handleUpdate = async (
    req: Parameters<Parameters<typeof router.patch>[1]>[0],
    res: Parameters<Parameters<typeof router.patch>[1]>[1],
    next: Parameters<Parameters<typeof router.patch>[1]>[2],
  ) => {
    try {
      const userId = req.user!.id;
      const id = String(req.params.id);

      if (req.body.albumId) {
        const album = await repositories.albums.findById(req.body.albumId, userId);
        if (!album) {
          throw new AppError(404, "ALBUM_NOT_FOUND", "Selected album does not exist");
        }
      }

      const updated = await repositories.songs.update(id, userId, req.body);
      if (!updated) {
        throw new AppError(404, "SONG_NOT_FOUND", "Song not found");
      }
      const favIds = new Set(await repositories.favorites.getFavoriteSongIds(userId, [updated.id]));
      res.status(200).json(serializeSong(updated, favIds));
    } catch (err) {
      next(err);
    }
  };

  router.patch("/:id", validateBody(songUpdateSchema), handleUpdate);
  router.put("/:id", validateBody(songUpdateSchema), handleUpdate);

  router.delete("/:id", async (req, res, next) => {
    try {
      const deleted = await repositories.songs.delete(String(req.params.id), req.user!.id);
      if (!deleted) {
        throw new AppError(404, "SONG_NOT_FOUND", "Song not found");
      }

      // Remove stored audio and cover objects cleanly
      await Promise.all([
        storage.deleteObject(deleted.audioKey),
        deleted.coverKey ? storage.deleteObject(deleted.coverKey) : Promise.resolve(),
      ]);

      res.status(200).json({ deleted: true });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/play", async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const userId = req.user!.id;
      const updated = await repositories.songs.incrementPlayCount(id, userId);
      if (!updated) {
        throw new AppError(404, "SONG_NOT_FOUND", "Song not found");
      }
      await repositories.history.record(userId, id);
      const favIds = new Set(await repositories.favorites.getFavoriteSongIds(userId, [updated.id]));
      res.status(200).json(serializeSong(updated, favIds));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
