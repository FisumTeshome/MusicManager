export type FlavourValue =
  | "religious_melody"
  | "cultural"
  | "abroad"
  | "new_music"
  | "oldies";

export interface RepositoryUser {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  avatarUrl: string | null;
  createdAt: Date;
}

export interface RepositoryAlbum {
  id: string;
  userId: string;
  title: string;
  coverUrl: string | null;
  coverKey: string | null;
  createdAt: Date;
}

export interface RepositoryAlbumWithMeta extends RepositoryAlbum {
  songCount: number;
  artist: string | null;
}

export interface RepositorySong {
  id: string;
  userId: string;
  title: string;
  artist: string;
  albumId: string | null;
  albumTitle?: string | null;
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

export interface RepositoryPlaylist {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  coverUrl: string | null;
  coverKey: string | null;
  isPublic: boolean;
  createdAt: Date;
}

export interface RepositoryPlaylistWithMeta extends RepositoryPlaylist {
  songCount: number;
}

export interface RepositoryPlaylistSong {
  playlistId: string;
  songId: string;
  position: number;
  addedAt: Date;
}

export interface RepositoryFavorite {
  userId: string;
  songId: string;
  createdAt: Date;
}

export interface RepositoryHistoryEntry {
  id: string;
  userId: string;
  songId: string;
  playedAt: Date;
}

export interface RepositoryHistoryWithSong {
  id: string;
  playedAt: Date;
  song: RepositorySong;
}

export interface RepositoryRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
  createdAt: Date;
}

export interface RepositoryPlayerState {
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

export interface RepositoryStats {
  totalSongs: number;
  totalAlbums: number;
  totalPlaylists: number;
  totalFavorites: number;
  totalPlays: number;
  totalDurationSec: number;
  byFlavour: Array<{ flavour: FlavourValue; songCount: number; playCount: number }>;
  topArtists: Array<{ artist: string; songCount: number; playCount: number }>;
  topSongs: RepositorySong[];
}

export interface CreateUserInput {
  email: string;
  displayName: string;
  passwordHash: string;
  avatarUrl: string | null;
}

export interface UpdateUserInput {
  displayName?: string;
  avatarUrl?: string | null;
  passwordHash?: string;
}

export interface UserRepo {
  findById(id: string): Promise<RepositoryUser | null>;
  findByEmail(email: string): Promise<RepositoryUser | null>;
  create(input: CreateUserInput): Promise<RepositoryUser>;
  update(id: string, input: UpdateUserInput): Promise<RepositoryUser | null>;
}

export interface SongQuery {
  userId: string;
  q?: string | undefined;
  flavour?: FlavourValue | undefined;
  albumId?: string | undefined;
  sort?: "createdAt" | "title" | "artist" | "playCount" | undefined;
  page: number;
  limit: number;
}

export interface SongPage {
  items: RepositorySong[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateSongInput {
  userId: string;
  title: string;
  artist: string;
  albumId: string | null;
  albumPosition?: number | null;
  flavour: FlavourValue;
  durationSec: number;
  audioUrl: string;
  audioKey: string;
  coverUrl: string | null;
  coverKey?: string | null;
  fileSize: number;
  mimeType: string;
}

export interface UpdateSongInput {
  title?: string;
  artist?: string;
  albumId?: string | null;
  albumPosition?: number | null;
  flavour?: FlavourValue;
  durationSec?: number;
  audioUrl?: string;
  audioKey?: string;
  coverUrl?: string | null;
  coverKey?: string | null;
  fileSize?: number;
  mimeType?: string;
}

export interface SongRepo {
  findById(id: string, userId: string): Promise<RepositorySong | null>;
  findByIdPublic(id: string): Promise<RepositorySong | null>;
  findByIds(ids: string[], userId: string): Promise<RepositorySong[]>;
  findPage(query: SongQuery): Promise<SongPage>;
  findDuplicate(
    userId: string,
    title: string,
    artist: string,
    excludeId?: string,
  ): Promise<RepositorySong | null>;
  create(input: CreateSongInput): Promise<RepositorySong>;
  update(id: string, userId: string, input: UpdateSongInput): Promise<RepositorySong | null>;
  delete(id: string, userId: string): Promise<RepositorySong | null>;
  incrementPlayCount(id: string, userId: string): Promise<RepositorySong | null>;
  getStats(userId: string): Promise<RepositoryStats>;
}

export interface CreateAlbumInput {
  userId: string;
  title: string;
  coverUrl: string | null;
  coverKey?: string | null;
}

export interface UpdateAlbumInput {
  title?: string;
  coverUrl?: string | null;
  coverKey?: string | null;
}

export interface AlbumRepo {
  findById(id: string, userId: string): Promise<RepositoryAlbum | null>;
  list(userId: string): Promise<RepositoryAlbumWithMeta[]>;
  create(input: CreateAlbumInput): Promise<RepositoryAlbum>;
  update(id: string, userId: string, input: UpdateAlbumInput): Promise<RepositoryAlbum | null>;
  delete(id: string, userId: string): Promise<boolean>;
  listSongs(albumId: string, userId: string): Promise<RepositorySong[]>;
  addSong(albumId: string, songId: string, userId: string): Promise<boolean>;
  removeSong(albumId: string, songId: string, userId: string): Promise<boolean>;
  reorderSongs(albumId: string, songIds: string[], userId: string): Promise<RepositorySong[]>;
}

export interface CreatePlaylistInput {
  userId: string;
  name: string;
  description: string | null;
  coverUrl: string | null;
  coverKey?: string | null;
  isPublic: boolean;
}

export interface UpdatePlaylistInput {
  name?: string;
  description?: string | null;
  coverUrl?: string | null;
  coverKey?: string | null;
  isPublic?: boolean;
}

export interface PlaylistRepo {
  findById(id: string, userId: string): Promise<RepositoryPlaylist | null>;
  findPublicById(id: string): Promise<RepositoryPlaylist | null>;
  list(userId: string): Promise<RepositoryPlaylistWithMeta[]>;
  create(input: CreatePlaylistInput): Promise<RepositoryPlaylist>;
  update(
    id: string,
    userId: string,
    input: UpdatePlaylistInput,
  ): Promise<RepositoryPlaylist | null>;
  delete(id: string, userId: string): Promise<boolean>;
  addSong(
    playlistId: string,
    songId: string,
    userId: string,
    position?: number,
  ): Promise<RepositoryPlaylistSong | null>;
  removeSong(playlistId: string, songId: string, userId: string): Promise<boolean>;
  reorder(playlistId: string, songIds: string[], userId: string): Promise<RepositoryPlaylistSong[]>;
  listSongs(playlistId: string, userId: string): Promise<RepositorySong[]>;
  listPublicSongs(playlistId: string): Promise<RepositorySong[]>;
}

export interface FavoriteRepo {
  toggle(userId: string, songId: string): Promise<{ favorite: boolean }>;
  list(userId: string): Promise<RepositorySong[]>;
  getFavoriteSongIds(userId: string, songIds?: string[]): Promise<string[]>;
}

export interface HistoryRepo {
  record(userId: string, songId: string): Promise<RepositoryHistoryEntry>;
  recent(userId: string, limit: number): Promise<RepositoryHistoryWithSong[]>;
}

export interface CreateRefreshTokenInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface RefreshTokenRepo {
  create(input: CreateRefreshTokenInput): Promise<RepositoryRefreshToken>;
  findByTokenHash(tokenHash: string): Promise<RepositoryRefreshToken | null>;
  revoke(id: string, replacedByTokenId?: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}

export interface SavePlayerStateInput {
  userId: string;
  contextType: string;
  contextId: string | null;
  queueIds: string[];
  currentIndex: number;
  position: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  volume: number;
}

export interface PlayerStateRepo {
  get(userId: string): Promise<RepositoryPlayerState | null>;
  upsert(input: SavePlayerStateInput): Promise<RepositoryPlayerState>;
}

export interface Repositories {
  users: UserRepo;
  songs: SongRepo;
  albums: AlbumRepo;
  playlists: PlaylistRepo;
  favorites: FavoriteRepo;
  history: HistoryRepo;
  refreshTokens: RefreshTokenRepo;
  playerState: PlayerStateRepo;
}
