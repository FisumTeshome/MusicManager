import { Router } from "express";
import {
  addSongToCollectionSchema,
  albumCreateSchema,
  albumUpdateSchema,
  reorderSongsSchema,
} from "@music-manager/shared";
import type { Repositories } from "../../database/repositories.js";
import { AppError } from "../../lib/errors.js";
import { serializeAlbum, serializeSong } from "../../lib/serializers.js";
import { createRequireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import type { AuthService } from "../../services/auth.service.js";

export function createAlbumsRouter(repositories: Repositories, authService: AuthService): Router {
  const router = Router();
  router.use(createRequireAuth(authService));

  router.get("/", async (req, res, next) => {
    try {
      const items = await repositories.albums.list(req.user!.id);
      res.status(200).json({ items: items.map(serializeAlbum) });
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const id = String(req.params.id);
      const album = await repositories.albums.findById(id, userId);
      if (!album) {
        throw new AppError(404, "ALBUM_NOT_FOUND", "Album not found");
      }
      const songs = await repositories.albums.listSongs(id, userId);
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(
          userId,
          songs.map((s) => s.id),
        ),
      );
      res.status(200).json({
        ...serializeAlbum({
          ...album,
          songCount: songs.length,
          artist: songs[0]?.artist ?? null,
          coverUrl: album.coverUrl ?? songs[0]?.coverUrl ?? null,
        }),
        songs: songs.map((s) => serializeSong(s, favIds)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(albumCreateSchema), async (req, res, next) => {
    try {
      const created = await repositories.albums.create({
        userId: req.user!.id,
        title: req.body.title,
        coverUrl: req.body.coverUrl ?? null,
        coverKey: req.body.coverKey ?? null,
      });
      res.status(201).json(serializeAlbum(created));
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id", validateBody(albumUpdateSchema), async (req, res, next) => {
    try {
      const updated = await repositories.albums.update(String(req.params.id), req.user!.id, req.body);
      if (!updated) {
        throw new AppError(404, "ALBUM_NOT_FOUND", "Album not found");
      }
      res.status(200).json(serializeAlbum(updated));
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id", async (req, res, next) => {
    try {
      const deleted = await repositories.albums.delete(String(req.params.id), req.user!.id);
      if (!deleted) {
        throw new AppError(404, "ALBUM_NOT_FOUND", "Album not found");
      }
      res.status(200).json({ deleted: true });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/songs", validateBody(addSongToCollectionSchema), async (req, res, next) => {
    try {
      const added = await repositories.albums.addSong(
        String(req.params.id),
        req.body.songId,
        req.user!.id,
      );
      if (!added) {
        throw new AppError(404, "NOT_FOUND", "Album or song not found");
      }
      res.status(200).json({ added: true });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id/songs/:songId", async (req, res, next) => {
    try {
      const removed = await repositories.albums.removeSong(
        String(req.params.id),
        String(req.params.songId),
        req.user!.id,
      );
      if (!removed) {
        throw new AppError(404, "NOT_FOUND", "Song not in this album");
      }
      res.status(200).json({ removed: true });
    } catch (err) {
      next(err);
    }
  });

  router.put("/:id/songs/reorder", validateBody(reorderSongsSchema), async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const id = String(req.params.id);
      const album = await repositories.albums.findById(id, userId);
      if (!album) {
        throw new AppError(404, "ALBUM_NOT_FOUND", "Album not found");
      }
      const songs = await repositories.albums.reorderSongs(id, req.body.songIds, userId);
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(
          userId,
          songs.map((s) => s.id),
        ),
      );
      res.status(200).json({ songs: songs.map((s) => serializeSong(s, favIds)) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
