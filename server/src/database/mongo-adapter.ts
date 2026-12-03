import { randomUUID } from "node:crypto";
import mongoose, { Schema, type Model } from "mongoose";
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
  RepositoryHistoryEntry,
  RepositoryHistoryWithSong,
  RepositoryPlayerState,
  RepositoryPlaylist,
  RepositoryPlaylistSong,
  RepositoryPlaylistWithMeta,
  RepositoryRefreshToken,
  RepositorySong,
  RepositoryStats,
  RepositoryUser,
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

interface UserDoc {
  _id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  avatarUrl: string | null;
  createdAt: Date;
}

interface AlbumDoc {
  _id: string;
  userId: string;
  title: string;
  coverUrl: string | null;
  coverKey: string | null;
  createdAt: Date;
}

interface SongDoc {
  _id: string;
  userId: string;
  title: string;
  artist: string;
  albumId: string | null;
  albumPosition: number | null;
  flavour: FlavourValue;
  durationSec: number;
  audioUrl: string;
  audioKey: string;
  coverUrl: string | null;
  coverKey: string | null;
  fileSize: number;
  mimeType: string;
  playCount: number;
  createdAt: Date;
}

interface PlaylistDoc {
  _id: string;
  userId: string;
  name: string;
  description: string | null;
  coverUrl: string | null;
  coverKey: string | null;
  isPublic: boolean;
  createdAt: Date;
}

interface PlaylistSongDoc {
  _id: string;
  playlistId: string;
  songId: string;
  position: number;
  addedAt: Date;
}

interface FavoriteDoc {
  _id: string;
  userId: string;
  songId: string;
  createdAt: Date;
}

interface HistoryDoc {
  _id: string;
  userId: string;
  songId: string;
  playedAt: Date;
}

interface RefreshTokenDoc {
  _id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
  createdAt: Date;
}

interface PlayerStateDoc {
  _id: string;
  userId: string;
  contextType: string;
  contextId: string | null;
  queueIds: string[];
  currentIndex: number;
  position: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  volume: number;
  updatedAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    email: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true },
    passwordHash: { type: String, required: true },
    avatarUrl: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

const albumSchema = new Schema<AlbumDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    coverUrl: { type: String, default: null },
    coverKey: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

const songSchema = new Schema<SongDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, index: true },
    artist: { type: String, required: true, index: true },
    albumId: { type: String, default: null, index: true },
    albumPosition: { type: Number, default: null },
    flavour: { type: String, enum: ALL_FLAVOURS, required: true, index: true },
    durationSec: { type: Number, required: true },
    audioUrl: { type: String, required: true },
    audioKey: { type: String, required: true },
    coverUrl: { type: String, default: null },
    coverKey: { type: String, default: null },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },
    playCount: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

const playlistSchema = new Schema<PlaylistDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
    coverUrl: { type: String, default: null },
    coverKey: { type: String, default: null },
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

const playlistSongSchema = new Schema<PlaylistSongDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    playlistId: { type: String, required: true, index: true },
    songId: { type: String, required: true, index: true },
    position: { type: Number, required: true },
    addedAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);
playlistSongSchema.index({ playlistId: 1, songId: 1 }, { unique: true });

const favoriteSchema = new Schema<FavoriteDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, index: true },
    songId: { type: String, required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
favoriteSchema.index({ userId: 1, songId: 1 }, { unique: true });

const historySchema = new Schema<HistoryDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, index: true },
    songId: { type: String, required: true, index: true },
    playedAt: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false },
);

const refreshTokenSchema = new Schema<RefreshTokenDoc>(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
    replacedByTokenId: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

const playerStateSchema = new Schema<PlayerStateDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, unique: true },
    contextType: { type: String, required: true },
    contextId: { type: String, default: null },
    queueIds: { type: [String], default: [] },
    currentIndex: { type: Number, default: -1 },
    position: { type: Number, default: 0 },
    shuffle: { type: Boolean, default: false },
    repeat: { type: String, enum: ["off", "all", "one"], default: "off" },
    volume: { type: Number, default: 1 },
    updatedAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);

function getOrCreateModel<T>(name: string, schema: Schema<T>, collection: string): Model<T> {
  const existing = mongoose.models[name] as Model<T> | undefined;
  if (existing) return existing;
  return mongoose.model<T>(name, schema, collection);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapUser(doc: UserDoc): RepositoryUser {
  return {
    id: doc._id,
    email: doc.email,
    displayName: doc.displayName,
    passwordHash: doc.passwordHash,
    avatarUrl: doc.avatarUrl ?? null,
    createdAt: new Date(doc.createdAt),
  };
}

function mapAlbum(doc: AlbumDoc): RepositoryAlbum {
  return {
    id: doc._id,
    userId: doc.userId,
    title: doc.title,
    coverUrl: doc.coverUrl ?? null,
    coverKey: doc.coverKey ?? null,
    createdAt: new Date(doc.createdAt),
  };
}

function mapSong(doc: SongDoc, albumTitle?: string | null): RepositorySong {
  return {
    id: doc._id,
    userId: doc.userId,
    title: doc.title,
    artist: doc.artist,
    albumId: doc.albumId ?? null,
    albumTitle: albumTitle ?? null,
    albumPosition: doc.albumPosition ?? null,
    flavour: doc.flavour,
    durationSec: doc.durationSec,
    audioUrl: doc.audioUrl,
    audioKey: doc.audioKey,
    coverUrl: doc.coverUrl ?? null,
    coverKey: doc.coverKey ?? null,
    fileSize: doc.fileSize,
    mimeType: doc.mimeType,
    playCount: doc.playCount,
    createdAt: new Date(doc.createdAt),
  };
}

function mapPlaylist(doc: PlaylistDoc): RepositoryPlaylist {
  return {
    id: doc._id,
    userId: doc.userId,
    name: doc.name,
    description: doc.description ?? null,
    coverUrl: doc.coverUrl ?? null,
    coverKey: doc.coverKey ?? null,
    isPublic: Boolean(doc.isPublic),
    createdAt: new Date(doc.createdAt),
  };
}

function mapRefreshToken(doc: RefreshTokenDoc): RepositoryRefreshToken {
  return {
    id: doc._id,
    userId: doc.userId,
    tokenHash: doc.tokenHash,
    expiresAt: new Date(doc.expiresAt),
    revokedAt: doc.revokedAt ? new Date(doc.revokedAt) : null,
    replacedByTokenId: doc.replacedByTokenId ?? null,
    createdAt: new Date(doc.createdAt),
  };
}

function mapPlayerState(doc: PlayerStateDoc): RepositoryPlayerState {
  return {
    userId: doc.userId,
    contextType: doc.contextType,
    contextId: doc.contextId ?? null,
    queueIds: [...doc.queueIds],
    currentIndex: doc.currentIndex,
    position: doc.position,
    shuffle: Boolean(doc.shuffle),
    repeat: doc.repeat,
    volume: doc.volume,
    updatedAt: new Date(doc.updatedAt),
  };
}

export async function connectMongo(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
}

export async function closeMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function createMongoRepositories(): Repositories {
  const UserModel = getOrCreateModel<UserDoc>("MusicUser", userSchema, "music_users");
  const AlbumModel = getOrCreateModel<AlbumDoc>("MusicAlbum", albumSchema, "music_albums");
  const SongModel = getOrCreateModel<SongDoc>("MusicSong", songSchema, "music_songs");
  const PlaylistModel = getOrCreateModel<PlaylistDoc>(
    "MusicPlaylist",
    playlistSchema,
    "music_playlists",
  );
  const PlaylistSongModel = getOrCreateModel<PlaylistSongDoc>(
    "MusicPlaylistSong",
    playlistSongSchema,
    "music_playlist_songs",
  );
  const FavoriteModel = getOrCreateModel<FavoriteDoc>(
    "MusicFavorite",
    favoriteSchema,
    "music_favorites",
  );
  const HistoryModel = getOrCreateModel<HistoryDoc>(
    "MusicHistory",
    historySchema,
    "music_play_history",
  );
  const RefreshTokenModel = getOrCreateModel<RefreshTokenDoc>(
    "MusicRefreshToken",
    refreshTokenSchema,
    "music_refresh_tokens",
  );
  const PlayerStateModel = getOrCreateModel<PlayerStateDoc>(
    "MusicPlayerState",
    playerStateSchema,
    "music_player_state",
  );

  async function hydrateSongs(docs: SongDoc[]): Promise<RepositorySong[]> {
    const albumIds = Array.from(
      new Set(docs.map((doc) => doc.albumId).filter((id): id is string => Boolean(id))),
    );
    const albums =
      albumIds.length > 0
        ? await AlbumModel.find({ _id: { $in: albumIds } }).lean<AlbumDoc[]>()
        : [];
    const albumTitleById = new Map(albums.map((album) => [album._id, album.title]));
    return docs.map((doc) => mapSong(doc, doc.albumId ? (albumTitleById.get(doc.albumId) ?? null) : null));
  }

  const users: UserRepo = {
    async findById(id) {
      const doc = await UserModel.findById(id).lean<UserDoc | null>();
      return doc ? mapUser(doc) : null;
    },
    async findByEmail(email) {
      const doc = await UserModel.findOne({ email: email.trim().toLowerCase() }).lean<UserDoc | null>();
      return doc ? mapUser(doc) : null;
    },
    async create(input) {
      const created = await UserModel.create({
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName,
        passwordHash: input.passwordHash,
        avatarUrl: input.avatarUrl,
      });
      return mapUser(created.toObject());
    },
    async update(id, input) {
      const patch: Partial<UserDoc> = {};
      if (input.displayName !== undefined) patch.displayName = input.displayName;
      if (input.avatarUrl !== undefined) patch.avatarUrl = input.avatarUrl;
      if (input.passwordHash !== undefined) patch.passwordHash = input.passwordHash;
      const updated = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean<UserDoc | null>();
      return updated ? mapUser(updated) : null;
    },
  };

  const songs: SongRepo = {
    async findById(id, userId) {
      const doc = await SongModel.findOne({ _id: id, userId }).lean<SongDoc | null>();
      if (!doc) return null;
      const [hydrated] = await hydrateSongs([doc]);
      return hydrated ?? null;
    },
    async findByIdPublic(id) {
      const doc = await SongModel.findById(id).lean<SongDoc | null>();
      if (!doc) return null;
      const [hydrated] = await hydrateSongs([doc]);
      return hydrated ?? null;
    },
    async findByIds(ids, userId) {
      if (ids.length === 0) return [];
      const docs = await SongModel.find({ _id: { $in: ids }, userId }).lean<SongDoc[]>();
      const hydrated = await hydrateSongs(docs);
      const byId = new Map(hydrated.map((song) => [song.id, song]));
      return ids.map((id) => byId.get(id)).filter((item): item is RepositorySong => Boolean(item));
    },
    async findPage(query) {
      const filter: Record<string, unknown> = { userId: query.userId };
      if (query.flavour) filter.flavour = query.flavour;
      if (query.albumId) filter.albumId = query.albumId;

      if (query.q) {
        const regex = new RegExp(escapeRegex(query.q), "i");
        const matchingAlbums = await AlbumModel.find({
          userId: query.userId,
          title: regex,
        })
          .select({ _id: 1 })
          .lean<Array<{ _id: string }>>();
        const matchingAlbumIds = matchingAlbums.map((a) => a._id);
        filter.$or = [
          { title: regex },
          { artist: regex },
          ...(matchingAlbumIds.length > 0 ? [{ albumId: { $in: matchingAlbumIds } }] : []),
        ];
      }

      const sortSpec: Record<string, 1 | -1> =
        query.sort === "title"
          ? { title: 1, createdAt: -1 }
          : query.sort === "artist"
            ? { artist: 1, title: 1 }
            : query.sort === "playCount"
              ? { playCount: -1, createdAt: -1 }
              : { createdAt: -1 };

      const skip = (query.page - 1) * query.limit;
      const [docs, total] = await Promise.all([
        SongModel.find(filter).sort(sortSpec).skip(skip).limit(query.limit).lean<SongDoc[]>(),
        SongModel.countDocuments(filter),
      ]);

      return {
        items: await hydrateSongs(docs),
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      };
    },
    async findDuplicate(userId, title, artist, excludeId) {
      const filter: Record<string, unknown> = {
        userId,
        title: new RegExp(`^${escapeRegex(title.trim())}$`, "i"),
        artist: new RegExp(`^${escapeRegex(artist.trim())}$`, "i"),
      };
      if (excludeId) filter._id = { $ne: excludeId };
      const doc = await SongModel.findOne(filter).lean<SongDoc | null>();
      if (!doc) return null;
      const [hydrated] = await hydrateSongs([doc]);
      return hydrated ?? null;
    },
    async create(input) {
      let albumPosition = input.albumPosition ?? null;
      if (input.albumId && albumPosition === null) {
        albumPosition = await SongModel.countDocuments({
          albumId: input.albumId,
          userId: input.userId,
        });
      }
      const created = await SongModel.create({
        userId: input.userId,
        title: input.title,
        artist: input.artist,
        albumId: input.albumId,
        albumPosition,
        flavour: input.flavour,
        durationSec: input.durationSec,
        audioUrl: input.audioUrl,
        audioKey: input.audioKey,
        coverUrl: input.coverUrl,
        coverKey: input.coverKey ?? null,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        playCount: 0,
      });
      const [hydrated] = await hydrateSongs([created.toObject()]);
      return hydrated ?? mapSong(created.toObject());
    },
    async update(id, userId, input) {
      const patch: Partial<SongDoc> = {};
      if (input.title !== undefined) patch.title = input.title;
      if (input.artist !== undefined) patch.artist = input.artist;
      if (input.albumId !== undefined) patch.albumId = input.albumId;
      if (input.albumPosition !== undefined) patch.albumPosition = input.albumPosition;
      if (input.flavour !== undefined) patch.flavour = input.flavour;
      if (input.durationSec !== undefined) patch.durationSec = input.durationSec;
      if (input.audioUrl !== undefined) patch.audioUrl = input.audioUrl;
      if (input.audioKey !== undefined) patch.audioKey = input.audioKey;
      if (input.coverUrl !== undefined) patch.coverUrl = input.coverUrl;
      if (input.coverKey !== undefined) patch.coverKey = input.coverKey;
      if (input.fileSize !== undefined) patch.fileSize = input.fileSize;
      if (input.mimeType !== undefined) patch.mimeType = input.mimeType;

      const updated = await SongModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: patch },
        { new: true },
      ).lean<SongDoc | null>();
      if (!updated) return null;
      const [hydrated] = await hydrateSongs([updated]);
      return hydrated ?? null;
    },
    async delete(id, userId) {
      const existing = await SongModel.findOneAndDelete({ _id: id, userId }).lean<SongDoc | null>();
      if (!existing) return null;
      await Promise.all([
        PlaylistSongModel.deleteMany({ songId: id }),
        FavoriteModel.deleteMany({ songId: id }),
        HistoryModel.deleteMany({ songId: id }),
      ]);
      const [hydrated] = await hydrateSongs([existing]);
      return hydrated ?? null;
    },
    async incrementPlayCount(id, userId) {
      const updated = await SongModel.findOneAndUpdate(
        { _id: id, userId },
        { $inc: { playCount: 1 } },
        { new: true },
      ).lean<SongDoc | null>();
      if (!updated) return null;
      const [hydrated] = await hydrateSongs([updated]);
      return hydrated ?? null;
    },
    async getStats(userId): Promise<RepositoryStats> {
      const [allSongs, totalAlbums, totalPlaylists, totalFavorites] = await Promise.all([
        SongModel.find({ userId }).lean<SongDoc[]>(),
        AlbumModel.countDocuments({ userId }),
        PlaylistModel.countDocuments({ userId }),
        FavoriteModel.countDocuments({ userId }),
      ]);

      const totalSongs = allSongs.length;
      const totalPlays = allSongs.reduce((acc, s) => acc + s.playCount, 0);
      const totalDurationSec = allSongs.reduce((acc, s) => acc + s.durationSec, 0);

      const flavourMap = new Map<FlavourValue, { songCount: number; playCount: number }>();
      const artistMap = new Map<string, { songCount: number; playCount: number }>();

      for (const song of allSongs) {
        const f = flavourMap.get(song.flavour) ?? { songCount: 0, playCount: 0 };
        f.songCount += 1;
        f.playCount += song.playCount;
        flavourMap.set(song.flavour, f);

        const a = artistMap.get(song.artist) ?? { songCount: 0, playCount: 0 };
        a.songCount += 1;
        a.playCount += song.playCount;
        artistMap.set(song.artist, a);
      }

      const topArtists = Array.from(artistMap.entries())
        .map(([artist, meta]) => ({ artist, ...meta }))
        .sort((a, b) => b.playCount - a.playCount || b.songCount - a.songCount)
        .slice(0, 10);

      const topSongDocs = [...allSongs]
        .sort(
          (a, b) =>
            b.playCount - a.playCount ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .slice(0, 10);

      return {
        totalSongs,
        totalAlbums,
        totalPlaylists,
        totalFavorites,
        totalPlays,
        totalDurationSec,
        byFlavour: ALL_FLAVOURS.map((flavour) => ({
          flavour,
          songCount: flavourMap.get(flavour)?.songCount ?? 0,
          playCount: flavourMap.get(flavour)?.playCount ?? 0,
        })),
        topArtists,
        topSongs: await hydrateSongs(topSongDocs),
      };
    },
  };

  const albums: AlbumRepo = {
    async findById(id, userId) {
      const doc = await AlbumModel.findOne({ _id: id, userId }).lean<AlbumDoc | null>();
      return doc ? mapAlbum(doc) : null;
    },
    async list(userId): Promise<RepositoryAlbumWithMeta[]> {
      const [albumDocs, songDocs] = await Promise.all([
        AlbumModel.find({ userId }).sort({ createdAt: -1 }).lean<AlbumDoc[]>(),
        SongModel.find({ userId, albumId: { $ne: null } })
          .sort({ albumPosition: 1, createdAt: 1 })
          .lean<SongDoc[]>(),
      ]);

      const songsByAlbum = new Map<string, SongDoc[]>();
      for (const song of songDocs) {
        if (!song.albumId) continue;
        const arr = songsByAlbum.get(song.albumId) ?? [];
        arr.push(song);
        songsByAlbum.set(song.albumId, arr);
      }

      return albumDocs.map((album) => {
        const albumSongs = songsByAlbum.get(album._id) ?? [];
        return {
          ...mapAlbum(album),
          coverUrl: album.coverUrl ?? albumSongs[0]?.coverUrl ?? null,
          songCount: albumSongs.length,
          artist: albumSongs[0]?.artist ?? null,
        };
      });
    },
    async create(input) {
      const created = await AlbumModel.create({
        userId: input.userId,
        title: input.title,
        coverUrl: input.coverUrl,
        coverKey: input.coverKey ?? null,
      });
      return mapAlbum(created.toObject());
    },
    async update(id, userId, input) {
      const patch: Partial<AlbumDoc> = {};
      if (input.title !== undefined) patch.title = input.title;
      if (input.coverUrl !== undefined) patch.coverUrl = input.coverUrl;
      if (input.coverKey !== undefined) patch.coverKey = input.coverKey;
      const updated = await AlbumModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: patch },
        { new: true },
      ).lean<AlbumDoc | null>();
      return updated ? mapAlbum(updated) : null;
    },
    async delete(id, userId) {
      const res = await AlbumModel.deleteOne({ _id: id, userId });
      if (res.deletedCount > 0) {
        await SongModel.updateMany(
          { albumId: id, userId },
          { $set: { albumId: null, albumPosition: null } },
        );
        return true;
      }
      return false;
    },
    async listSongs(albumId, userId) {
      const album = await AlbumModel.findOne({ _id: albumId, userId }).lean<AlbumDoc | null>();
      if (!album) return [];
      const docs = await SongModel.find({ albumId, userId })
        .sort({ albumPosition: 1, createdAt: 1 })
        .lean<SongDoc[]>();
      return docs.map((doc) => mapSong(doc, album.title));
    },
    async addSong(albumId, songId, userId) {
      const [album, song] = await Promise.all([
        AlbumModel.findOne({ _id: albumId, userId }).lean<AlbumDoc | null>(),
        SongModel.findOne({ _id: songId, userId }).lean<SongDoc | null>(),
      ]);
      if (!album || !song) return false;
      const count = await SongModel.countDocuments({ albumId, userId });
      await SongModel.updateOne(
        { _id: songId, userId },
        { $set: { albumId, albumPosition: count } },
      );
      return true;
    },
    async removeSong(albumId, songId, userId) {
      const res = await SongModel.updateOne(
        { _id: songId, albumId, userId },
        { $set: { albumId: null, albumPosition: null } },
      );
      return res.modifiedCount > 0;
    },
    async reorderSongs(albumId, songIds, userId) {
      const album = await AlbumModel.findOne({ _id: albumId, userId }).lean<AlbumDoc | null>();
      if (!album) return [];
      await Promise.all(
        songIds.map((songId, index) =>
          SongModel.updateOne(
            { _id: songId, albumId, userId },
            { $set: { albumPosition: index } },
          ),
        ),
      );
      return albums.listSongs(albumId, userId);
    },
  };

  const playlists: PlaylistRepo = {
    async findById(id, userId) {
      const doc = await PlaylistModel.findOne({ _id: id, userId }).lean<PlaylistDoc | null>();
      return doc ? mapPlaylist(doc) : null;
    },
    async findPublicById(id) {
      const doc = await PlaylistModel.findOne({ _id: id, isPublic: true }).lean<PlaylistDoc | null>();
      return doc ? mapPlaylist(doc) : null;
    },
    async list(userId): Promise<RepositoryPlaylistWithMeta[]> {
      const docs = await PlaylistModel.find({ userId }).sort({ createdAt: -1 }).lean<PlaylistDoc[]>();
      const playlistIds = docs.map((d) => d._id);
      const links =
        playlistIds.length > 0
          ? await PlaylistSongModel.find({ playlistId: { $in: playlistIds } }).lean<PlaylistSongDoc[]>()
          : [];
      const countByPlaylist = new Map<string, number>();
      for (const link of links) {
        countByPlaylist.set(link.playlistId, (countByPlaylist.get(link.playlistId) ?? 0) + 1);
      }
      return docs.map((doc) => ({
        ...mapPlaylist(doc),
        songCount: countByPlaylist.get(doc._id) ?? 0,
      }));
    },
    async create(input) {
      const created = await PlaylistModel.create({
        userId: input.userId,
        name: input.name,
        description: input.description,
        coverUrl: input.coverUrl,
        coverKey: input.coverKey ?? null,
        isPublic: input.isPublic,
      });
      return mapPlaylist(created.toObject());
    },
    async update(id, userId, input) {
      const patch: Partial<PlaylistDoc> = {};
      if (input.name !== undefined) patch.name = input.name;
      if (input.description !== undefined) patch.description = input.description;
      if (input.coverUrl !== undefined) patch.coverUrl = input.coverUrl;
      if (input.coverKey !== undefined) patch.coverKey = input.coverKey;
      if (input.isPublic !== undefined) patch.isPublic = input.isPublic;
      const updated = await PlaylistModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: patch },
        { new: true },
      ).lean<PlaylistDoc | null>();
      return updated ? mapPlaylist(updated) : null;
    },
    async delete(id, userId) {
      const res = await PlaylistModel.deleteOne({ _id: id, userId });
      if (res.deletedCount > 0) {
        await PlaylistSongModel.deleteMany({ playlistId: id });
        return true;
      }
      return false;
    },
    async addSong(playlistId, songId, userId, position): Promise<RepositoryPlaylistSong | null> {
      const [playlist, song] = await Promise.all([
        PlaylistModel.findOne({ _id: playlistId, userId }).lean<PlaylistDoc | null>(),
        SongModel.findOne({ _id: songId, userId }).lean<SongDoc | null>(),
      ]);
      if (!playlist || !song) return null;

      const existing = await PlaylistSongModel.findOne({ playlistId, songId }).lean<PlaylistSongDoc | null>();
      if (existing) {
        return {
          playlistId: existing.playlistId,
          songId: existing.songId,
          position: existing.position,
          addedAt: new Date(existing.addedAt),
        };
      }

      const lastRow = await PlaylistSongModel.findOne({ playlistId })
        .sort({ position: -1 })
        .lean<PlaylistSongDoc | null>();
      const nextPosition = position ?? (lastRow ? lastRow.position + 1 : 0);
      const created = await PlaylistSongModel.create({
        playlistId,
        songId,
        position: nextPosition,
      });
      return {
        playlistId: created.playlistId,
        songId: created.songId,
        position: created.position,
        addedAt: new Date(created.addedAt),
      };
    },
    async removeSong(playlistId, songId, userId) {
      const playlist = await PlaylistModel.findOne({ _id: playlistId, userId }).lean<PlaylistDoc | null>();
      if (!playlist) return false;
      const res = await PlaylistSongModel.deleteOne({ playlistId, songId });
      return res.deletedCount > 0;
    },
    async reorder(playlistId, songIds, userId) {
      const playlist = await PlaylistModel.findOne({ _id: playlistId, userId }).lean<PlaylistDoc | null>();
      if (!playlist) return [];

      const existingRows = await PlaylistSongModel.find({ playlistId })
        .sort({ position: 1 })
        .lean<PlaylistSongDoc[]>();
      const existingSet = new Set(existingRows.map((row) => row.songId));
      const orderedIds = songIds.filter((id) => existingSet.has(id));
      for (const row of existingRows) {
        if (!orderedIds.includes(row.songId)) {
          orderedIds.push(row.songId);
        }
      }

      await Promise.all(
        orderedIds.map((songId, index) =>
          PlaylistSongModel.updateOne({ playlistId, songId }, { $set: { position: index } }),
        ),
      );

      const rows = await PlaylistSongModel.find({ playlistId })
        .sort({ position: 1 })
        .lean<PlaylistSongDoc[]>();
      return rows.map((row) => ({
        playlistId: row.playlistId,
        songId: row.songId,
        position: row.position,
        addedAt: new Date(row.addedAt),
      }));
    },
    async listSongs(playlistId, userId) {
      const playlist = await PlaylistModel.findOne({ _id: playlistId, userId }).lean<PlaylistDoc | null>();
      if (!playlist) return [];
      const links = await PlaylistSongModel.find({ playlistId })
        .sort({ position: 1 })
        .lean<PlaylistSongDoc[]>();
      if (links.length === 0) return [];
      const docs = await SongModel.find({
        _id: { $in: links.map((link) => link.songId) },
      }).lean<SongDoc[]>();
      const hydrated = await hydrateSongs(docs);
      const byId = new Map(hydrated.map((song) => [song.id, song]));
      return links
        .map((link) => byId.get(link.songId))
        .filter((song): song is RepositorySong => Boolean(song));
    },
    async listPublicSongs(playlistId) {
      const playlist = await PlaylistModel.findOne({ _id: playlistId, isPublic: true }).lean<PlaylistDoc | null>();
      if (!playlist) return [];
      const links = await PlaylistSongModel.find({ playlistId })
        .sort({ position: 1 })
        .lean<PlaylistSongDoc[]>();
      if (links.length === 0) return [];
      const docs = await SongModel.find({
        _id: { $in: links.map((link) => link.songId) },
      }).lean<SongDoc[]>();
      const hydrated = await hydrateSongs(docs);
      const byId = new Map(hydrated.map((song) => [song.id, song]));
      return links
        .map((link) => byId.get(link.songId))
        .filter((song): song is RepositorySong => Boolean(song));
    },
  };

  const favorites: FavoriteRepo = {
    async toggle(userId, songId) {
      const existing = await FavoriteModel.findOne({ userId, songId }).lean<FavoriteDoc | null>();
      if (existing) {
        await FavoriteModel.deleteOne({ _id: existing._id });
        return { favorite: false };
      }
      await FavoriteModel.create({ userId, songId });
      return { favorite: true };
    },
    async list(userId) {
      const rows = await FavoriteModel.find({ userId })
        .sort({ createdAt: -1 })
        .lean<FavoriteDoc[]>();
      if (rows.length === 0) return [];
      const docs = await SongModel.find({
        _id: { $in: rows.map((row) => row.songId) },
      }).lean<SongDoc[]>();
      const hydrated = await hydrateSongs(docs);
      const byId = new Map(hydrated.map((song) => [song.id, song]));
      return rows
        .map((row) => byId.get(row.songId))
        .filter((song): song is RepositorySong => Boolean(song));
    },
    async getFavoriteSongIds(userId, songIds) {
      const filter: Record<string, unknown> = { userId };
      if (songIds && songIds.length > 0) {
        filter.songId = { $in: songIds };
      }
      const rows = await FavoriteModel.find(filter)
        .select({ songId: 1 })
        .lean<Array<{ songId: string }>>();
      return rows.map((row) => row.songId);
    },
  };

  const history: HistoryRepo = {
    async record(userId, songId): Promise<RepositoryHistoryEntry> {
      const created = await HistoryModel.create({ userId, songId, playedAt: new Date() });
      return {
        id: created._id,
        userId: created.userId,
        songId: created.songId,
        playedAt: new Date(created.playedAt),
      };
    },
    async recent(userId, limit): Promise<RepositoryHistoryWithSong[]> {
      const rows = await HistoryModel.find({ userId })
        .sort({ playedAt: -1 })
        .limit(limit)
        .lean<HistoryDoc[]>();
      if (rows.length === 0) return [];
      const docs = await SongModel.find({
        _id: { $in: rows.map((row) => row.songId) },
      }).lean<SongDoc[]>();
      const hydrated = await hydrateSongs(docs);
      const byId = new Map(hydrated.map((song) => [song.id, song]));
      return rows
        .map((row) => {
          const song = byId.get(row.songId);
          if (!song) return null;
          return {
            id: row._id,
            playedAt: new Date(row.playedAt),
            song,
          };
        })
        .filter((item): item is RepositoryHistoryWithSong => Boolean(item));
    },
  };

  const refreshTokens: RefreshTokenRepo = {
    async create(input) {
      const created = await RefreshTokenModel.create({
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        revokedAt: null,
        replacedByTokenId: null,
      });
      return mapRefreshToken(created.toObject());
    },
    async findByTokenHash(tokenHash) {
      const doc = await RefreshTokenModel.findOne({ tokenHash }).lean<RefreshTokenDoc | null>();
      return doc ? mapRefreshToken(doc) : null;
    },
    async revoke(id, replacedByTokenId) {
      await RefreshTokenModel.updateOne(
        { _id: id },
        {
          $set: {
            revokedAt: new Date(),
            ...(replacedByTokenId ? { replacedByTokenId } : {}),
          },
        },
      );
    },
    async revokeAllForUser(userId) {
      await RefreshTokenModel.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    },
  };

  const playerState: PlayerStateRepo = {
    async get(userId) {
      const doc = await PlayerStateModel.findOne({ userId }).lean<PlayerStateDoc | null>();
      return doc ? mapPlayerState(doc) : null;
    },
    async upsert(input) {
      const now = new Date();
      const updated = await PlayerStateModel.findOneAndUpdate(
        { userId: input.userId },
        {
          $set: {
            _id: input.userId,
            userId: input.userId,
            contextType: input.contextType,
            contextId: input.contextId,
            queueIds: input.queueIds,
            currentIndex: input.currentIndex,
            position: input.position,
            shuffle: input.shuffle,
            repeat: input.repeat,
            volume: input.volume,
            updatedAt: now,
          },
        },
        { upsert: true, new: true },
      ).lean<PlayerStateDoc | null>();

      if (!updated) {
        return {
          ...input,
          updatedAt: now,
        };
      }
      return mapPlayerState(updated);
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
