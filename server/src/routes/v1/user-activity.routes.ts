import { Router } from "express";
import { playerStateUpdateSchema } from "@music-manager/shared";
import type { Repositories } from "../../database/repositories.js";
import { serializeSong, serializeStats } from "../../lib/serializers.js";
import { createRequireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import type { AuthService } from "../../services/auth.service.js";

export function createHistoryRouter(repositories: Repositories, authService: AuthService): Router {
  const router = Router();
  router.use(createRequireAuth(authService));

  router.get("/", async (req, res, next) => {
    try {
      const rawLimit = Number(req.query.limit ?? 20);
      const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 20;
      const items = await repositories.history.recent(req.user!.id, limit);
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(
          req.user!.id,
          items.map((item) => item.song.id),
        ),
      );
      res.status(200).json({
        items: items.map((entry) => ({
          id: entry.id,
          playedAt: entry.playedAt.toISOString(),
          song: serializeSong(entry.song, favIds),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createStatsRouter(repositories: Repositories, authService: AuthService): Router {
  const router = Router();
  router.use(createRequireAuth(authService));

  router.get("/", async (req, res, next) => {
    try {
      const stats = await repositories.songs.getStats(req.user!.id);
      res.status(200).json(serializeStats(stats));
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createPlayerStateRouter(
  repositories: Repositories,
  authService: AuthService,
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));

  router.get("/", async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const saved = await repositories.playerState.get(userId);
      if (!saved) {
        res.status(200).json({ state: null });
        return;
      }

      const songs = await repositories.songs.findByIds(saved.queueIds, userId);
      const favIds = new Set(
        await repositories.favorites.getFavoriteSongIds(
          userId,
          songs.map((s) => s.id),
        ),
      );

      res.status(200).json({
        state: {
          contextType: saved.contextType,
          contextId: saved.contextId,
          queue: songs.map((s) => serializeSong(s, favIds)),
          currentIndex: Math.min(saved.currentIndex, Math.max(-1, songs.length - 1)),
          position: saved.position,
          shuffle: saved.shuffle,
          repeat: saved.repeat,
          volume: saved.volume,
          updatedAt: saved.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put("/", validateBody(playerStateUpdateSchema), async (req, res, next) => {
    try {
      await repositories.playerState.upsert({
        userId: req.user!.id,
        contextType: req.body.contextType,
        contextId: req.body.contextId,
        queueIds: req.body.queueIds,
        currentIndex: req.body.currentIndex,
        position: req.body.position,
        shuffle: req.body.shuffle,
        repeat: req.body.repeat,
        volume: req.body.volume,
      });
      res.status(200).json({ saved: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
