import { Router, type NextFunction, type Request, type Response } from "express";
import type { FlavourValue, Repositories } from "../database/repositories.js";
import { mapLegacyGenreToFlavour } from "../database/migrate-mongo.js";

/**
 * Deprecated legacy /api/* routes preserved for backward compatibility with the
 * original Create React App client.
 *
 * Fixes included from Phase 0 audit:
 * - GET /api/songs/stats is registered BEFORE GET /api/songs/:id
 * - GET /api/songs/:id now exists for the legacy UpdateSong screen
 */
export function createLegacyRouter(repositories: Repositories): Router {
  const router = Router();

  router.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Deprecation", "true");
    res.setHeader("Sunset", "Wed, 31 Dec 2027 23:59:59 GMT");
    res.setHeader("Link", '</api/v1/songs>; rel="successor-version"');
    next();
  });

  async function resolveLegacyOwnerId(): Promise<string | null> {
    const demoEmail = (process.env.DEMO_USER_EMAIL ?? "demo@musicmanager.local").trim().toLowerCase();
    const user = await repositories.users.findByEmail(demoEmail);
    return user?.id ?? null;
  }

  // IMPORTANT: /songs/stats MUST be registered BEFORE /songs/:id
  router.get("/songs/stats", async (_req, res, next) => {
    try {
      const ownerId = await resolveLegacyOwnerId();
      if (!ownerId) {
        res.status(200).json({
          totalSongs: 0,
          totalArtists: 0,
          totalAlbums: 0,
          totalGenres: 0,
          songsPerGenre: [],
          songsPerArtist: [],
          songsPerAlbum: [],
        });
        return;
      }

      const page = await repositories.songs.findPage({
        userId: ownerId,
        page: 1,
        limit: 1000,
      });
      const songs = page.items;
      const genreCounts = new Map<string, number>();
      const artistCounts = new Map<string, number>();
      const albumCounts = new Map<string, number>();

      for (const s of songs) {
        genreCounts.set(s.flavour, (genreCounts.get(s.flavour) ?? 0) + 1);
        artistCounts.set(s.artist, (artistCounts.get(s.artist) ?? 0) + 1);
        const albumName = s.albumTitle ?? "Unknown";
        albumCounts.set(albumName, (albumCounts.get(albumName) ?? 0) + 1);
      }

      res.status(200).json({
        totalSongs: songs.length,
        totalArtists: artistCounts.size,
        totalAlbums: albumCounts.size,
        totalGenres: genreCounts.size,
        songsPerGenre: Array.from(genreCounts.entries()).map(([_id, count]) => ({ _id, count })),
        songsPerArtist: Array.from(artistCounts.entries()).map(([_id, count]) => ({ _id, count })),
        songsPerAlbum: Array.from(albumCounts.entries()).map(([_id, count]) => ({ _id, count })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/songs", async (_req, res, next) => {
    try {
      const ownerId = await resolveLegacyOwnerId();
      if (!ownerId) {
        res.status(200).json([]);
        return;
      }
      const page = await repositories.songs.findPage({ userId: ownerId, page: 1, limit: 500 });
      res.status(200).json(
        page.items.map((song) => ({
          _id: song.id,
          id: song.id,
          title: song.title,
          artist: song.artist,
          album: song.albumTitle ?? "",
          genre: song.flavour,
          createdAt: song.createdAt,
        })),
      );
    } catch (err) {
      next(err);
    }
  });

  // Fixed missing legacy single-song lookup route
  router.get("/songs/:id", async (req, res, next) => {
    try {
      const ownerId = await resolveLegacyOwnerId();
      if (!ownerId) {
        res.status(404).json({ message: "Song not found" });
        return;
      }
      const song = await repositories.songs.findById(String(req.params.id), ownerId);
      if (!song) {
        res.status(404).json({ message: "Song not found" });
        return;
      }
      res.status(200).json({
        _id: song.id,
        id: song.id,
        title: song.title,
        artist: song.artist,
        album: song.albumTitle ?? "",
        genre: song.flavour,
        createdAt: song.createdAt,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/create", async (req, res, next) => {
    try {
      const ownerId = await resolveLegacyOwnerId();
      if (!ownerId) {
        res.status(503).json({ error: "Demo user not initialized; use /api/v1/auth/register" });
        return;
      }
      const title = String(req.body?.title ?? "").trim();
      const artist = String(req.body?.artist ?? "").trim();
      const albumTitle = String(req.body?.album ?? "").trim();
      const genre = String(req.body?.genre ?? "new_music");

      if (!title || !artist) {
        res.status(400).json({ error: "title and artist are required" });
        return;
      }

      let albumId: string | null = null;
      if (albumTitle) {
        const albums = await repositories.albums.list(ownerId);
        const existing = albums.find((a) => a.title.toLowerCase() === albumTitle.toLowerCase());
        albumId =
          existing?.id ??
          (await repositories.albums.create({ userId: ownerId, title: albumTitle, coverUrl: null }))
            .id;
      }

      const flavour = mapLegacyGenreToFlavour(genre) as FlavourValue;
      const created = await repositories.songs.create({
        userId: ownerId,
        title,
        artist,
        albumId,
        flavour,
        durationSec: 0,
        audioUrl: "",
        audioKey: "legacy-migration-placeholder",
        coverUrl: null,
        fileSize: 0,
        mimeType: "audio/mpeg",
      });

      res.status(201).json({
        _id: created.id,
        id: created.id,
        title: created.title,
        artist: created.artist,
        album: albumTitle,
        genre: created.flavour,
      });
    } catch (err) {
      next(err);
    }
  });

  router.put("/update/:id", async (req, res, next) => {
    try {
      const ownerId = await resolveLegacyOwnerId();
      if (!ownerId) {
        res.status(404).json({ message: "Song not found" });
        return;
      }
      const patch: { title?: string; artist?: string; flavour?: FlavourValue } = {};
      if (typeof req.body?.title === "string") patch.title = req.body.title.trim();
      if (typeof req.body?.artist === "string") patch.artist = req.body.artist.trim();
      if (typeof req.body?.genre === "string") {
        patch.flavour = mapLegacyGenreToFlavour(req.body.genre) as FlavourValue;
      }

      const updated = await repositories.songs.update(String(req.params.id), ownerId, patch);
      if (!updated) {
        res.status(404).json({ message: "Song not found" });
        return;
      }
      res.status(200).json({
        _id: updated.id,
        id: updated.id,
        title: updated.title,
        artist: updated.artist,
        album: updated.albumTitle ?? "",
        genre: updated.flavour,
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/delete/:id", async (req, res, next) => {
    try {
      const ownerId = await resolveLegacyOwnerId();
      if (!ownerId) {
        res.status(404).json({ message: "Song not found" });
        return;
      }
      const deleted = await repositories.songs.delete(String(req.params.id), ownerId);
      if (!deleted) {
        res.status(404).json({ message: "Song not found" });
        return;
      }
      res.status(200).json({ message: "Song deleted successfully" });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
