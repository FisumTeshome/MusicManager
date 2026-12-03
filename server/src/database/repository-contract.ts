import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Repositories } from "./repositories.js";

export interface ContractContext {
  repositories: Repositories;
  cleanup: () => Promise<void>;
}

export function runRepositoryContractSuite(
  adapterName: string,
  createContext: () => Promise<ContractContext>,
) {
  describe(`Repository contract (${adapterName})`, () => {
    it("creates, looks up case-insensitively, and updates users", async () => {
      const ctx = await createContext();
      const email = `User-${randomUUID()}@Example.COM`;
      try {
        const user = await ctx.repositories.users.create({
          email,
          displayName: "Contract Listener",
          passwordHash: "hashed-pw",
          avatarUrl: null,
        });
        expect(user.id).toBeTruthy();
        expect(user.email).toBe(email.toLowerCase());

        const foundByEmail = await ctx.repositories.users.findByEmail(email.toUpperCase());
        expect(foundByEmail?.id).toBe(user.id);

        const foundById = await ctx.repositories.users.findById(user.id);
        expect(foundById?.displayName).toBe("Contract Listener");

        const updated = await ctx.repositories.users.update(user.id, {
          displayName: "Updated Listener",
          avatarUrl: "https://example.com/avatar.png",
        });
        expect(updated?.displayName).toBe("Updated Listener");
        expect(updated?.avatarUrl).toBe("https://example.com/avatar.png");
      } finally {
        await ctx.cleanup();
      }
    });

    it("enforces song ownership, search, flavour filter, pagination, duplicates, and play count", async () => {
      const ctx = await createContext();
      try {
        const owner = await ctx.repositories.users.create({
          email: `owner-${randomUUID()}@example.com`,
          displayName: "Owner",
          passwordHash: "hash",
          avatarUrl: null,
        });
        const other = await ctx.repositories.users.create({
          email: `other-${randomUUID()}@example.com`,
          displayName: "Other",
          passwordHash: "hash",
          avatarUrl: null,
        });

        const album = await ctx.repositories.albums.create({
          userId: owner.id,
          title: "Golden Echoes",
          coverUrl: null,
        });

        const s1 = await ctx.repositories.songs.create({
          userId: owner.id,
          title: "Alpha Sunrise",
          artist: "Zeta Band",
          albumId: album.id,
          flavour: "cultural",
          durationSec: 210,
          audioUrl: "https://example.com/1.mp3",
          audioKey: "u/1.mp3",
          coverUrl: null,
          fileSize: 2048,
          mimeType: "audio/mpeg",
        });
        const s2 = await ctx.repositories.songs.create({
          userId: owner.id,
          title: "Beta Night",
          artist: "Alpha Vocalist",
          albumId: null,
          flavour: "oldies",
          durationSec: 180,
          audioUrl: "https://example.com/2.mp3",
          audioKey: "u/2.mp3",
          coverUrl: null,
          fileSize: 1024,
          mimeType: "audio/mpeg",
        });

        // Ownership checks
        expect(await ctx.repositories.songs.findById(s1.id, owner.id)).not.toBeNull();
        expect(await ctx.repositories.songs.findById(s1.id, other.id)).toBeNull();
        expect(
          await ctx.repositories.songs.update(s1.id, other.id, { title: "Hijack" }),
        ).toBeNull();
        expect(await ctx.repositories.songs.delete(s1.id, other.id)).toBeNull();

        // Duplicate detection (case-insensitive + excludeId)
        const dup = await ctx.repositories.songs.findDuplicate(
          owner.id,
          "alpha sunrise",
          "ZETA BAND",
        );
        expect(dup?.id).toBe(s1.id);
        expect(
          await ctx.repositories.songs.findDuplicate(owner.id, "alpha sunrise", "ZETA BAND", s1.id),
        ).toBeNull();

        // Search by album title
        const albumSearch = await ctx.repositories.songs.findPage({
          userId: owner.id,
          q: "Golden",
          page: 1,
          limit: 10,
        });
        expect(albumSearch.items.map((i) => i.id)).toEqual([s1.id]);
        expect(albumSearch.items[0]?.albumTitle).toBe("Golden Echoes");

        // Filter by flavour
        const oldies = await ctx.repositories.songs.findPage({
          userId: owner.id,
          flavour: "oldies",
          page: 1,
          limit: 10,
        });
        expect(oldies.items.map((i) => i.id)).toEqual([s2.id]);

        // Play count + sorting
        await ctx.repositories.songs.incrementPlayCount(s2.id, owner.id);
        await ctx.repositories.songs.incrementPlayCount(s2.id, owner.id);
        const byPlays = await ctx.repositories.songs.findPage({
          userId: owner.id,
          sort: "playCount",
          page: 1,
          limit: 1,
        });
        expect(byPlays.items[0]?.id).toBe(s2.id);
        expect(byPlays.items[0]?.playCount).toBe(2);
        expect(byPlays.total).toBe(2);
        expect(byPlays.totalPages).toBe(2);

        // Delete returns deleted song
        const deleted = await ctx.repositories.songs.delete(s2.id, owner.id);
        expect(deleted?.id).toBe(s2.id);
        expect(await ctx.repositories.songs.findById(s2.id, owner.id)).toBeNull();
      } finally {
        await ctx.cleanup();
      }
    });

    it("supports album CRUD, add/remove/reorder songs, and safe album deletion", async () => {
      const ctx = await createContext();
      try {
        const user = await ctx.repositories.users.create({
          email: `album-${randomUUID()}@example.com`,
          displayName: "Album User",
          passwordHash: "hash",
          avatarUrl: null,
        });

        const album = await ctx.repositories.albums.create({
          userId: user.id,
          title: "First Album",
          coverUrl: null,
        });

        const s1 = await ctx.repositories.songs.create({
          userId: user.id,
          title: "Track One",
          artist: "Artist A",
          albumId: null,
          flavour: "new_music",
          durationSec: 120,
          audioUrl: "https://example.com/a.mp3",
          audioKey: "a.mp3",
          coverUrl: null,
          fileSize: 1000,
          mimeType: "audio/mpeg",
        });
        const s2 = await ctx.repositories.songs.create({
          userId: user.id,
          title: "Track Two",
          artist: "Artist A",
          albumId: null,
          flavour: "new_music",
          durationSec: 130,
          audioUrl: "https://example.com/b.mp3",
          audioKey: "b.mp3",
          coverUrl: null,
          fileSize: 1000,
          mimeType: "audio/mpeg",
        });

        expect(await ctx.repositories.albums.addSong(album.id, s1.id, user.id)).toBe(true);
        expect(await ctx.repositories.albums.addSong(album.id, s2.id, user.id)).toBe(true);

        const listed = await ctx.repositories.albums.list(user.id);
        expect(listed[0]?.songCount).toBe(2);

        const reordered = await ctx.repositories.albums.reorderSongs(
          album.id,
          [s2.id, s1.id],
          user.id,
        );
        expect(reordered.map((s) => s.id)).toEqual([s2.id, s1.id]);

        expect(await ctx.repositories.albums.removeSong(album.id, s2.id, user.id)).toBe(true);
        expect((await ctx.repositories.albums.listSongs(album.id, user.id)).map((s) => s.id)).toEqual([
          s1.id,
        ]);

        // Deleting album leaves song intact with albumId=null
        expect(await ctx.repositories.albums.delete(album.id, user.id)).toBe(true);
        const remainingSong = await ctx.repositories.songs.findById(s1.id, user.id);
        expect(remainingSong).not.toBeNull();
        expect(remainingSong?.albumId).toBeNull();
      } finally {
        await ctx.cleanup();
      }
    });

    it("supports playlists, safe reordering without position collisions, and public read-only links", async () => {
      const ctx = await createContext();
      try {
        const user = await ctx.repositories.users.create({
          email: `pl-${randomUUID()}@example.com`,
          displayName: "Playlist User",
          passwordHash: "hash",
          avatarUrl: null,
        });

        const playlist = await ctx.repositories.playlists.create({
          userId: user.id,
          name: "Road Trip",
          description: "Long drive",
          coverUrl: null,
          isPublic: false,
        });

        const [s1, s2, s3] = await Promise.all(
          ["One", "Two", "Three"].map((title) =>
            ctx.repositories.songs.create({
              userId: user.id,
              title,
              artist: "Driver",
              albumId: null,
              flavour: "abroad",
              durationSec: 150,
              audioUrl: `https://example.com/${title}.mp3`,
              audioKey: `${title}.mp3`,
              coverUrl: null,
              fileSize: 1000,
              mimeType: "audio/mpeg",
            }),
          ),
        );

        await ctx.repositories.playlists.addSong(playlist.id, s1!.id, user.id);
        await ctx.repositories.playlists.addSong(playlist.id, s2!.id, user.id);
        await ctx.repositories.playlists.addSong(playlist.id, s3!.id, user.id);

        // Private playlist cannot be read publicly
        expect(await ctx.repositories.playlists.findPublicById(playlist.id)).toBeNull();

        // Reverse order (tests unique (playlistId, position) swap safety)
        await ctx.repositories.playlists.reorder(
          playlist.id,
          [s3!.id, s2!.id, s1!.id],
          user.id,
        );
        const ordered = await ctx.repositories.playlists.listSongs(playlist.id, user.id);
        expect(ordered.map((s) => s.id)).toEqual([s3!.id, s2!.id, s1!.id]);

        // Make public and read publicly
        await ctx.repositories.playlists.update(playlist.id, user.id, { isPublic: true });
        expect((await ctx.repositories.playlists.findPublicById(playlist.id))?.name).toBe("Road Trip");
        expect(
          (await ctx.repositories.playlists.listPublicSongs(playlist.id)).map((s) => s.id),
        ).toEqual([s3!.id, s2!.id, s1!.id]);

        // Remove song
        expect(await ctx.repositories.playlists.removeSong(playlist.id, s2!.id, user.id)).toBe(true);
        expect(
          (await ctx.repositories.playlists.listSongs(playlist.id, user.id)).map((s) => s.id),
        ).toEqual([s3!.id, s1!.id]);
      } finally {
        await ctx.cleanup();
      }
    });

    it("supports favorites, history, refresh tokens, player state, and stats", async () => {
      const ctx = await createContext();
      try {
        const user = await ctx.repositories.users.create({
          email: `full-${randomUUID()}@example.com`,
          displayName: "Full User",
          passwordHash: "hash",
          avatarUrl: null,
        });

        const song = await ctx.repositories.songs.create({
          userId: user.id,
          title: "Grace Song",
          artist: "Choir",
          albumId: null,
          flavour: "religious_melody",
          durationSec: 240,
          audioUrl: "https://example.com/grace.mp3",
          audioKey: "grace.mp3",
          coverUrl: null,
          fileSize: 4096,
          mimeType: "audio/mpeg",
        });

        // Favorites toggle on/off/on
        expect(await ctx.repositories.favorites.toggle(user.id, song.id)).toEqual({ favorite: true });
        expect((await ctx.repositories.favorites.list(user.id)).map((s) => s.id)).toEqual([song.id]);
        expect(await ctx.repositories.favorites.getFavoriteSongIds(user.id)).toEqual([song.id]);
        expect(await ctx.repositories.favorites.toggle(user.id, song.id)).toEqual({ favorite: false });
        expect(await ctx.repositories.favorites.list(user.id)).toEqual([]);
        await ctx.repositories.favorites.toggle(user.id, song.id);

        // History
        await ctx.repositories.history.record(user.id, song.id);
        await ctx.repositories.songs.incrementPlayCount(song.id, user.id);
        const recent = await ctx.repositories.history.recent(user.id, 5);
        expect(recent).toHaveLength(1);
        expect(recent[0]?.song.id).toBe(song.id);

        // Refresh tokens
        const hash = `hash-${randomUUID()}`;
        const token = await ctx.repositories.refreshTokens.create({
          userId: user.id,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + 60_000),
        });
        expect((await ctx.repositories.refreshTokens.findByTokenHash(hash))?.id).toBe(token.id);
        await ctx.repositories.refreshTokens.revoke(token.id);
        expect((await ctx.repositories.refreshTokens.findByTokenHash(hash))?.revokedAt).not.toBeNull();

        // Player state
        await ctx.repositories.playerState.upsert({
          userId: user.id,
          contextType: "library",
          contextId: null,
          queueIds: [song.id],
          currentIndex: 0,
          position: 42.5,
          shuffle: true,
          repeat: "all",
          volume: 0.8,
        });
        const savedState = await ctx.repositories.playerState.get(user.id);
        expect(savedState?.queueIds).toEqual([song.id]);
        expect(savedState?.position).toBe(42.5);
        expect(savedState?.repeat).toBe("all");

        // Stats
        const stats = await ctx.repositories.songs.getStats(user.id);
        expect(stats.totalSongs).toBe(1);
        expect(stats.totalPlays).toBe(1);
        expect(stats.totalFavorites).toBe(1);
        expect(stats.byFlavour.find((f) => f.flavour === "religious_melody")?.songCount).toBe(1);
        expect(stats.topArtists[0]?.artist).toBe("Choir");
      } finally {
        await ctx.cleanup();
      }
    });
  });
}
