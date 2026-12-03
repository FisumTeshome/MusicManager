import { Router } from "express";
import type { Repositories } from "../../database/repositories.js";
import { AppError } from "../../lib/errors.js";
import { serializeSong } from "../../lib/serializers.js";
import { createRequireAuth } from "../../middleware/auth.js";
import type { AuthService } from "../../services/auth.service.js";

export function createFavoritesRouter(
  repositories: Repositories,
  authService: AuthService,
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));

  router.get("/", async (req, res, next) => {
    try {
      const items = await repositories.favorites.list(req.user!.id);
      const favSet = new Set(items.map((item) => item.id));
      res.status(200).json({ items: items.map((song) => serializeSong(song, favSet)) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:songId/toggle", async (req, res, next) => {
    try {
      const songId = String(req.params.songId);
      const song = await repositories.songs.findById(songId, req.user!.id);
      if (!song) {
        throw new AppError(404, "SONG_NOT_FOUND", "Song not found");
      }
      const result = await repositories.favorites.toggle(req.user!.id, songId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
