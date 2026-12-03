import { PrismaClient, Flavour as PrismaFlavour, Prisma } from "@prisma/client";
import type {
  AlbumRepo,
  FavoriteRepo,
  FlavourValue,
  HistoryRepo,
  PlayerStateRepo,
  PlaylistRepo,
  RefreshTokenRepo,
  Repositories,
  RepositoryAlbum,
  RepositoryAlbumWithMeta,
  RepositoryPlayerState,
  RepositoryPlaylist,
  RepositoryPlaylistWithMeta,
  RepositorySong,
  RepositoryStats,
  SongRepo,
  UserRepo,
} from "./repositories.js";

const ALL_FLAVOURS: FlavourValue[] = [
  "religious_melody",
  "cultural",
  "abroad",
  "new_music",
  "oldies",
];

function toFlavour(flavour: PrismaFlavour): FlavourValue {
  return flavour;
}

function toPrismaFlavour(flavour: FlavourValue): PrismaFlavour {
  return flavour as PrismaFlavour;
}

type PrismaSongWithAlbum = Prisma.SongGetPayload<{
  include: { album: { select: { title: true } } };
}>;

function mapSong(song: PrismaSongWithAlbum): RepositorySong {
  return {
    id: song.id,
    userId: song.userId,
    title: song.title,
    artist: song.artist,
    albumId: song.albumId,
    albumTitle: song.album?.title ?? null,
    albumPosition: song.albumPosition,
    flavour: toFlavour(song.flavour),
    durationSec: song.durationSec,
    audioUrl: song.audioUrl,
    audioKey: song.audioKey,
    coverUrl: song.coverUrl,
    coverKey: song.coverKey,
    fileSize: song.fileSize,
    mimeType: song.mimeType,
    playCount: song.playCount,
    createdAt: song.createdAt,
  };
}

function parseRepeat(value: string): "off" | "all" | "one" {
  if (value === "all" || value === "one") return value;
  return "off";
}

function parseQueueIds(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function createPostgresRepositories(client: PrismaClient): Repositories {
  const users: UserRepo = {
    async findById(id) {
      if (!isUuid(id)) return null;
      return client.user.findUnique({ where: { id } });
    },
    async findByEmail(email) {
      return client.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    },
    async create(input) {
      return client.user.create({
        data: {
          email: input.email.trim().toLowerCase(),
          displayName: input.displayName,
          passwordHash: input.passwordHash,
          avatarUrl: input.avatarUrl,
        },
      });
    },
    async update(id, input) {
      if (!isUuid(id)) return null;
      const existing = await client.user.findUnique({ where: { id } });
      if (!existing) return null;
      const data: Prisma.UserUpdateInput = {};
      if (input.displayName !== undefined) data.displayName = input.displayName;
      if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl;
      if (input.passwordHash !== undefined) data.passwordHash = input.passwordHash;
      return client.user.update({ where: { id }, data });
    },
  };

  const songs: SongRepo = {
    async findById(id, userId) {
      if (!isUuid(id) || !isUuid(userId)) return null;
      const song = await client.song.findFirst({
        where: { id, userId },
        include: { album: { select: { title: true } } },
      });
      return song ? mapSong(song) : null;
    },
    async findByIdPublic(id) {
      if (!isUuid(id)) return null;
      const song = await client.song.findUnique({
        where: { id },
        include: { album: { select: { title: true } } },
      });
      return song ? mapSong(song) : null;
    },
    async findByIds(ids, userId) {
      if (!isUuid(userId)) return [];
      const validIds = ids.filter(isUuid);
      if (validIds.length === 0) return [];
      const rows = await client.song.findMany({
        where: { id: { in: validIds }, userId },
        include: { album: { select: { title: true } } },
      });
      const byId = new Map(rows.map((row) => [row.id, mapSong(row)]));
      return validIds.map((id) => byId.get(id)).filter((item): item is RepositorySong => Boolean(item));
    },
    async findPage(query) {
      const skip = (query.page - 1) * query.limit;
      const where: Prisma.SongWhereInput = {
        userId: query.userId,
        ...(query.flavour ? { flavour: toPrismaFlavour(query.flavour) } : {}),
        ...(query.albumId && isUuid(query.albumId) ? { albumId: query.albumId } : {}),
        ...(query.q
          ? {
              OR: [
                { title: { contains: query.q, mode: "insensitive" } },
                { artist: { contains: query.q, mode: "insensitive" } },
                { album: { title: { contains: query.q, mode: "insensitive" } } },
              ],
            }
          : {}),
      };

      const orderBy: Prisma.SongOrderByWithRelationInput[] =
        query.sort === "title"
          ? [{ title: "asc" }, { createdAt: "desc" }]
          : query.sort === "artist"
            ? [{ artist: "asc" }, { title: "asc" }]
            : query.sort === "playCount"
              ? [{ playCount: "desc" }, { createdAt: "desc" }]
              : [{ createdAt: "desc" }];

      const [rows, total] = await Promise.all([
        client.song.findMany({
          where,
          include: { album: { select: { title: true } } },
          orderBy,
          skip,
          take: query.limit,
        }),
        client.song.count({ where }),
      ]);

      return {
        items: rows.map(mapSong),
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      };
    },
    async findDuplicate(userId, title, artist, excludeId) {
      if (!isUuid(userId)) return null;
      const song = await client.song.findFirst({
        where: {
          userId,
          title: { equals: title.trim(), mode: "insensitive" },
          artist: { equals: artist.trim(), mode: "insensitive" },
          ...(excludeId && isUuid(excludeId) ? { id: { not: excludeId } } : {}),
        },
        include: { album: { select: { title: true } } },
      });
      return song ? mapSong(song) : null;
    },
    async create(input) {
      let albumPosition = input.albumPosition ?? null;
      if (input.albumId && albumPosition === null) {
        const count = await client.song.count({
          where: { albumId: input.albumId, userId: input.userId },
        });
        albumPosition = count;
      }
      const song = await client.song.create({
        data: {
          userId: input.userId,
          title: input.title,
          artist: input.artist,
          albumId: input.albumId,
          albumPosition,
          flavour: toPrismaFlavour(input.flavour),
          durationSec: input.durationSec,
          audioUrl: input.audioUrl,
          audioKey: input.audioKey,
          coverUrl: input.coverUrl,
          coverKey: input.coverKey ?? null,
          fileSize: input.fileSize,
          mimeType: input.mimeType,
        },
        include: { album: { select: { title: true } } },
      });
      return mapSong(song);
    },
    async update(id, userId, input) {
      if (!isUuid(id) || !isUuid(userId)) return null;
      const existing = await client.song.findFirst({ where: { id, userId } });
      if (!existing) return null;

      const data: Prisma.SongUncheckedUpdateInput = {};
      if (input.title !== undefined) data.title = input.title;
      if (input.artist !== undefined) data.artist = input.artist;
      if (input.albumId !== undefined) data.albumId = input.albumId;
      if (input.albumPosition !== undefined) data.albumPosition = input.albumPosition;
      if (input.flavour !== undefined) data.flavour = toPrismaFlavour(input.flavour);
      if (input.durationSec !== undefined) data.durationSec = input.durationSec;
      if (input.audioUrl !== undefined) data.audioUrl = input.audioUrl;
      if (input.audioKey !== undefined) data.audioKey = input.audioKey;
      if (input.coverUrl !== undefined) data.coverUrl = input.coverUrl;
      if (input.coverKey !== undefined) data.coverKey = input.coverKey;
      if (input.fileSize !== undefined) data.fileSize = input.fileSize;
      if (input.mimeType !== undefined) data.mimeType = input.mimeType;

      const song = await client.song.update({
        where: { id },
        data,
        include: { album: { select: { title: true } } },
      });
      return mapSong(song);
    },
    async delete(id, userId) {
      if (!isUuid(id) || !isUuid(userId)) return null;
      const existing = await client.song.findFirst({
        where: { id, userId },
        include: { album: { select: { title: true } } },
      });
      if (!existing) return null;
      await client.song.delete({ where: { id } });
      return mapSong(existing);
    },
    async incrementPlayCount(id, userId) {
      if (!isUuid(id) || !isUuid(userId)) return null;
      const existing = await client.song.findFirst({ where: { id, userId } });
      if (!existing) return null;
      const song = await client.song.update({
        where: { id },
        data: { playCount: { increment: 1 } },
        include: { album: { select: { title: true } } },
      });
      return mapSong(song);
    },
    async getStats(userId): Promise<RepositoryStats> {
      const [
        songAgg,
        totalAlbums,
        totalPlaylists,
        totalFavorites,
        flavourGroups,
        artistGroups,
        topSongRows,
      ] = await Promise.all([
        client.song.aggregate({
          where: { userId },
          _count: { id: true },
          _sum: { playCount: true, durationSec: true },
        }),
        client.album.count({ where: { userId } }),
        client.playlist.count({ where: { userId } }),
        client.favorite.count({ where: { userId } }),
        client.song.groupBy({
          by: ["flavour"],
          where: { userId },
          _count: { id: true },
          _sum: { playCount: true },
        }),
        client.song.groupBy({
          by: ["artist"],
          where: { userId },
          _count: { id: true },
          _sum: { playCount: true },
          orderBy: [{ _sum: { playCount: "desc" } }, { _count: { id: "desc" } }],
          take: 10,
        }),
        client.song.findMany({
          where: { userId },
          include: { album: { select: { title: true } } },
          orderBy: [{ playCount: "desc" }, { createdAt: "desc" }],
          take: 10,
        }),
      ]);

      const flavourMap = new Map(
        flavourGroups.map((g) => [
          toFlavour(g.flavour),
          { songCount: g._count.id, playCount: g._sum.playCount ?? 0 },
        ]),
      );

      return {
        totalSongs: songAgg._count.id,
        totalAlbums,
        totalPlaylists,
        totalFavorites,
        totalPlays: songAgg._sum.playCount ?? 0,
        totalDurationSec: songAgg._sum.durationSec ?? 0,
        byFlavour: ALL_FLAVOURS.map((flavour) => ({
          flavour,
          songCount: flavourMap.get(flavour)?.songCount ?? 0,
          playCount: flavourMap.get(flavour)?.playCount ?? 0,
        })),
        topArtists: artistGroups.map((g) => ({
          artist: g.artist,
          songCount: g._count.id,
          playCount: g._sum.playCount ?? 0,
        })),
        topSongs: topSongRows.map(mapSong),
      };
    },
  };

  const albums: AlbumRepo = {
    async findById(id, userId): Promise<RepositoryAlbum | null> {
      if (!isUuid(id) || !isUuid(userId)) return null;
      return client.album.findFirst({ where: { id, userId } });
    },
    async list(userId): Promise<RepositoryAlbumWithMeta[]> {
      const rows = await client.album.findMany({
        where: { userId },
        include: {
          _count: { select: { songs: true } },
          songs: {
            select: { artist: true, coverUrl: true },
            orderBy: [{ albumPosition: "asc" }, { createdAt: "asc" }],
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        title: row.title,
        coverUrl: row.coverUrl ?? row.songs[0]?.coverUrl ?? null,
        coverKey: row.coverKey,
        createdAt: row.createdAt,
        songCount: row._count.songs,
        artist: row.songs[0]?.artist ?? null,
      }));
    },
    async create(input) {
      return client.album.create({
        data: {
          userId: input.userId,
          title: input.title,
          coverUrl: input.coverUrl,
          coverKey: input.coverKey ?? null,
        },
      });
    },
    async update(id, userId, input) {
      if (!isUuid(id) || !isUuid(userId)) return null;
      const existing = await client.album.findFirst({ where: { id, userId } });
      if (!existing) return null;
      const data: Prisma.AlbumUpdateInput = {};
      if (input.title !== undefined) data.title = input.title;
      if (input.coverUrl !== undefined) data.coverUrl = input.coverUrl;
      if (input.coverKey !== undefined) data.coverKey = input.coverKey;
      return client.album.update({ where: { id }, data });
    },
    async delete(id, userId) {
      if (!isUuid(id) || !isUuid(userId)) return false;
      const result = await client.album.deleteMany({ where: { id, userId } });
      return result.count > 0;
    },
    async listSongs(albumId, userId) {
      if (!isUuid(albumId) || !isUuid(userId)) return [];
      const album = await client.album.findFirst({ where: { id: albumId, userId } });
      if (!album) return [];
      const rows = await client.song.findMany({
        where: { albumId, userId },
        include: { album: { select: { title: true } } },
        orderBy: [{ albumPosition: "asc" }, { createdAt: "asc" }],
      });
      return rows.map(mapSong);
    },
    async addSong(albumId, songId, userId) {
      if (!isUuid(albumId) || !isUuid(songId) || !isUuid(userId)) return false;
      const [album, song] = await Promise.all([
        client.album.findFirst({ where: { id: albumId, userId } }),
        client.song.findFirst({ where: { id: songId, userId } }),
      ]);
      if (!album || !song) return false;
      const maxPos = await client.song.aggregate({
        where: { albumId, userId },
        _max: { albumPosition: true },
      });
      const nextPos = (maxPos._max.albumPosition ?? -1) + 1;
      await client.song.update({
        where: { id: songId },
        data: { albumId, albumPosition: nextPos },
      });
      return true;
    },
    async removeSong(albumId, songId, userId) {
      if (!isUuid(albumId) || !isUuid(songId) || !isUuid(userId)) return false;
      const result = await client.song.updateMany({
        where: { id: songId, albumId, userId },
        data: { albumId: null, albumPosition: null },
      });
      return result.count > 0;
    },
    async reorderSongs(albumId, songIds, userId) {
      if (!isUuid(albumId) || !isUuid(userId)) return [];
      const album = await client.album.findFirst({ where: { id: albumId, userId } });
      if (!album) return [];
      const validIds = songIds.filter(isUuid);
      if (validIds.length > 0) {
        await client.$transaction(
          validIds.map((songId, index) =>
            client.song.updateMany({
              where: { id: songId, albumId, userId },
              data: { albumPosition: index },
            }),
          ),
        );
      }
      return albums.listSongs(albumId, userId);
    },
  };

  const playlists: PlaylistRepo = {
    async findById(id, userId): Promise<RepositoryPlaylist | null> {
      if (!isUuid(id) || !isUuid(userId)) return null;
      return client.playlist.findFirst({ where: { id, userId } });
    },
    async findPublicById(id): Promise<RepositoryPlaylist | null> {
      if (!isUuid(id)) return null;
      return client.playlist.findFirst({ where: { id, isPublic: true } });
    },
    async list(userId): Promise<RepositoryPlaylistWithMeta[]> {
      const rows = await client.playlist.findMany({
        where: { userId },
        include: { _count: { select: { songs: true } } },
        orderBy: { createdAt: "desc" },
      });
      return rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        name: row.name,
        description: row.description,
        coverUrl: row.coverUrl,
        coverKey: row.coverKey,
        isPublic: row.isPublic,
        createdAt: row.createdAt,
        songCount: row._count.songs,
      }));
    },
    async create(input) {
      return client.playlist.create({
        data: {
          userId: input.userId,
          name: input.name,
          description: input.description,
          coverUrl: input.coverUrl,
          coverKey: input.coverKey ?? null,
          isPublic: input.isPublic,
        },
      });
    },
    async update(id, userId, input) {
      if (!isUuid(id) || !isUuid(userId)) return null;
      const existing = await client.playlist.findFirst({ where: { id, userId } });
      if (!existing) return null;
      const data: Prisma.PlaylistUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.description !== undefined) data.description = input.description;
      if (input.coverUrl !== undefined) data.coverUrl = input.coverUrl;
      if (input.coverKey !== undefined) data.coverKey = input.coverKey;
      if (input.isPublic !== undefined) data.isPublic = input.isPublic;
      return client.playlist.update({ where: { id }, data });
    },
    async delete(id, userId) {
      if (!isUuid(id) || !isUuid(userId)) return false;
      const result = await client.playlist.deleteMany({ where: { id, userId } });
      return result.count > 0;
    },
    async addSong(playlistId, songId, userId, position) {
      if (!isUuid(playlistId) || !isUuid(songId) || !isUuid(userId)) return null;
      const [playlist, song] = await Promise.all([
        client.playlist.findFirst({ where: { id: playlistId, userId } }),
        client.song.findFirst({ where: { id: songId, userId } }),
      ]);
      if (!playlist || !song) return null;

      const existing = await client.playlistSong.findUnique({
        where: { playlistId_songId: { playlistId, songId } },
      });
      if (existing) return existing;

      const maxRow = await client.playlistSong.aggregate({
        where: { playlistId },
        _max: { position: true },
      });
      const nextPosition = position ?? (maxRow._max.position ?? -1) + 1;
      return client.playlistSong.create({
        data: { playlistId, songId, position: nextPosition },
      });
    },
    async removeSong(playlistId, songId, userId) {
      if (!isUuid(playlistId) || !isUuid(songId) || !isUuid(userId)) return false;
      const playlist = await client.playlist.findFirst({ where: { id: playlistId, userId } });
      if (!playlist) return false;
      const result = await client.playlistSong.deleteMany({ where: { playlistId, songId } });
      return result.count > 0;
    },
    async reorder(playlistId, songIds, userId) {
      if (!isUuid(playlistId) || !isUuid(userId)) return [];
      const playlist = await client.playlist.findFirst({ where: { id: playlistId, userId } });
      if (!playlist) return [];

      const existingRows = await client.playlistSong.findMany({
        where: { playlistId },
        orderBy: { position: "asc" },
      });
      const existingSet = new Set(existingRows.map((row) => row.songId));
      const orderedIds = songIds.filter((id) => existingSet.has(id));
      for (const row of existingRows) {
        if (!orderedIds.includes(row.songId)) {
          orderedIds.push(row.songId);
        }
      }

      if (orderedIds.length === 0) return [];

      await client.$transaction([
        // Shift to negative positions first to prevent unique (playlistId, position) collisions
        ...orderedIds.map((songId, index) =>
          client.playlistSong.update({
            where: { playlistId_songId: { playlistId, songId } },
            data: { position: -(index + 1) },
          }),
        ),
        ...orderedIds.map((songId, index) =>
          client.playlistSong.update({
            where: { playlistId_songId: { playlistId, songId } },
            data: { position: index },
          }),
        ),
      ]);

      return client.playlistSong.findMany({
        where: { playlistId },
        orderBy: { position: "asc" },
      });
    },
    async listSongs(playlistId, userId) {
      if (!isUuid(playlistId) || !isUuid(userId)) return [];
      const playlist = await client.playlist.findFirst({ where: { id: playlistId, userId } });
      if (!playlist) return [];
      const rows = await client.playlistSong.findMany({
        where: { playlistId },
        include: { song: { include: { album: { select: { title: true } } } } },
        orderBy: { position: "asc" },
      });
      return rows.map((row) => mapSong(row.song));
    },
    async listPublicSongs(playlistId) {
      if (!isUuid(playlistId)) return [];
      const playlist = await client.playlist.findFirst({ where: { id: playlistId, isPublic: true } });
      if (!playlist) return [];
      const rows = await client.playlistSong.findMany({
        where: { playlistId },
        include: { song: { include: { album: { select: { title: true } } } } },
        orderBy: { position: "asc" },
      });
      return rows.map((row) => mapSong(row.song));
    },
  };

  const favorites: FavoriteRepo = {
    async toggle(userId, songId) {
      if (!isUuid(userId) || !isUuid(songId)) {
        throw new Error("Invalid identifier");
      }
      const existing = await client.favorite.findUnique({
        where: { userId_songId: { userId, songId } },
      });
      if (existing) {
        await client.favorite.delete({ where: { userId_songId: { userId, songId } } });
        return { favorite: false };
      }
      await client.favorite.create({ data: { userId, songId } });
      return { favorite: true };
    },
    async list(userId) {
      const rows = await client.favorite.findMany({
        where: { userId },
        include: { song: { include: { album: { select: { title: true } } } } },
        orderBy: { createdAt: "desc" },
      });
      return rows.map((row) => mapSong(row.song));
    },
    async getFavoriteSongIds(userId, songIds) {
      const rows = await client.favorite.findMany({
        where: {
          userId,
          ...(songIds && songIds.length > 0 ? { songId: { in: songIds.filter(isUuid) } } : {}),
        },
        select: { songId: true },
      });
      return rows.map((row) => row.songId);
    },
  };

  const history: HistoryRepo = {
    async record(userId, songId) {
      return client.playHistory.create({ data: { userId, songId } });
    },
    async recent(userId, limit) {
      const rows = await client.playHistory.findMany({
        where: { userId },
        include: { song: { include: { album: { select: { title: true } } } } },
        orderBy: { playedAt: "desc" },
        take: limit,
      });
      return rows.map((row) => ({
        id: row.id,
        playedAt: row.playedAt,
        song: mapSong(row.song),
      }));
    },
  };

  const refreshTokens: RefreshTokenRepo = {
    async create(input) {
      return client.refreshToken.create({
        data: {
          userId: input.userId,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        },
      });
    },
    async findByTokenHash(tokenHash) {
      return client.refreshToken.findUnique({ where: { tokenHash } });
    },
    async revoke(id, replacedByTokenId) {
      if (!isUuid(id)) return;
      await client.refreshToken.updateMany({
        where: { id },
        data: {
          revokedAt: new Date(),
          ...(replacedByTokenId ? { replacedByTokenId } : {}),
        },
      });
    },
    async revokeAllForUser(userId) {
      if (!isUuid(userId)) return;
      await client.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },
  };

  const playerState: PlayerStateRepo = {
    async get(userId): Promise<RepositoryPlayerState | null> {
      if (!isUuid(userId)) return null;
      const row = await client.playerState.findUnique({ where: { userId } });
      if (!row) return null;
      return {
        userId: row.userId,
        contextType: row.contextType,
        contextId: row.contextId,
        queueIds: parseQueueIds(row.queueIds),
        currentIndex: row.currentIndex,
        position: row.position,
        shuffle: row.shuffle,
        repeat: parseRepeat(row.repeat),
        volume: row.volume,
        updatedAt: row.updatedAt,
      };
    },
    async upsert(input): Promise<RepositoryPlayerState> {
      const row = await client.playerState.upsert({
        where: { userId: input.userId },
        create: {
          userId: input.userId,
          contextType: input.contextType,
          contextId: input.contextId,
          queueIds: input.queueIds,
          currentIndex: input.currentIndex,
          position: input.position,
          shuffle: input.shuffle,
          repeat: input.repeat,
          volume: input.volume,
        },
        update: {
          contextType: input.contextType,
          contextId: input.contextId,
          queueIds: input.queueIds,
          currentIndex: input.currentIndex,
          position: input.position,
          shuffle: input.shuffle,
          repeat: input.repeat,
          volume: input.volume,
        },
      });
      return {
        userId: row.userId,
        contextType: row.contextType,
        contextId: row.contextId,
        queueIds: parseQueueIds(row.queueIds),
        currentIndex: row.currentIndex,
        position: row.position,
        shuffle: row.shuffle,
        repeat: parseRepeat(row.repeat),
        volume: row.volume,
        updatedAt: row.updatedAt,
      };
    },
  };

  return {
    users,
    songs,
    albums,
    playlists,
    favorites,
    history,
    refreshTokens,
    playerState,
  };
}

let defaultPrismaClient: PrismaClient | null = null;

export function getPrismaClient(): PrismaClient {
  if (!defaultPrismaClient) {
    defaultPrismaClient = new PrismaClient();
  }
  return defaultPrismaClient;
}

export function getPostgresRepositories(): Repositories {
  return createPostgresRepositories(getPrismaClient());
}

export async function closePostgres(): Promise<void> {
  if (defaultPrismaClient) {
    await defaultPrismaClient.$disconnect();
    defaultPrismaClient = null;
  }
}
