import { Router } from "express";
import {
  addSongToCollectionSchema,
  playlistCreateSchema,
  playlistUpdateSchema,
  reorderSongsSchema,
} from "@music-manager/shared";
import type { Repositories } from "../../database/repositories.js";
import { AppError } from "../../lib/errors.js";
import { serializePlaylist, serializeSong } from "../../lib/serializers.js";
import { createRequireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import type { AuthService } from "../../services/auth.service.js";

export function createPlaylistsRouter(
  repositories: Repositories,
  authService: AuthService,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);

  // Public read-only shareable playlist endpoint (no auth required)
  router.get("/public/:id", async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const playlist = await repositories.playlists.findPublicById(id);
      if (!playlist) {
        throw new AppError(404, "PLAYLIST_NOT_FOUND", "Public playlist not found");
      }
      const songs = await repositories.playlists.listPublicSongs(id);
      res.status(200).json({
        ...serializePlaylist({ ...playlist, songCount: songs.length }),
        songs: songs.map((song) => serializeSong(song)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const items = await repositories.playlists.list(req.user!.id);
      res.status(200).json({ items: items.map(serializePlaylist) });
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const id = String(req.params.id);
      const playlist = await repositories.playlists.findById(id, userId);
      if (!playlist) {
        throw new AppError(404, "PLAYLIST_NOT_FOUND", "Playlist not found");
      }
      const songs = await repositories.playlists.listSongs(id, userId);
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(
          userId,
          songs.map((s) => s.id),
        ),
      );
      res.status(200).json({
        ...serializePlaylist({ ...playlist, songCount: songs.length }),
        songs: songs.map((song) => serializeSong(song, favIds)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(playlistCreateSchema), async (req, res, next) => {
    try {
      const created = await repositories.playlists.create({
        userId: req.user!.id,
        name: req.body.name,
        description: req.body.description ?? null,
        coverUrl: req.body.coverUrl ?? null,
        coverKey: req.body.coverKey ?? null,
        isPublic: Boolean(req.body.isPublic),
      });
      res.status(201).json(serializePlaylist(created));
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id", validateBody(playlistUpdateSchema), async (req, res, next) => {
    try {
      const updated = await repositories.playlists.update(
        String(req.params.id),
        req.user!.id,
        req.body,
      );
      if (!updated) {
        throw new AppError(404, "PLAYLIST_NOT_FOUND", "Playlist not found");
      }
      res.status(200).json(serializePlaylist(updated));
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id", async (req, res, next) => {
    try {
      const deleted = await repositories.playlists.delete(String(req.params.id), req.user!.id);
      if (!deleted) {
        throw new AppError(404, "PLAYLIST_NOT_FOUND", "Playlist not found");
      }
      res.status(200).json({ deleted: true });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/songs", validateBody(addSongToCollectionSchema), async (req, res, next) => {
    try {
      const added = await repositories.playlists.addSong(
        String(req.params.id),
        req.body.songId,
        req.user!.id,
        req.body.position,
      );
      if (!added) {
        throw new AppError(404, "NOT_FOUND", "Playlist or song not found");
      }
      res.status(200).json({ added: true });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id/songs/:songId", async (req, res, next) => {
    try {
      const removed = await repositories.playlists.removeSong(
        String(req.params.id),
        String(req.params.songId),
        req.user!.id,
      );
      if (!removed) {
        throw new AppError(404, "NOT_FOUND", "Song not in this playlist");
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
      const playlist = await repositories.playlists.findById(id, userId);
      if (!playlist) {
        throw new AppError(404, "PLAYLIST_NOT_FOUND", "Playlist not found");
      }
      await repositories.playlists.reorder(id, req.body.songIds, userId);
      const songs = await repositories.playlists.listSongs(id, userId);
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(
          userId,
          songs.map((s) => s.id),
        ),
      );
      res.status(200).json({ songs: songs.map((song) => serializeSong(song, favIds)) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
