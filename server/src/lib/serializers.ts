import { FLAVOUR_LABELS, type Album, type Playlist, type Song, type StatsResponse } from "@music-manager/shared";
import type {
  RepositoryAlbum,
  RepositoryAlbumWithMeta,
  RepositoryPlaylist,
  RepositoryPlaylistWithMeta,
  RepositorySong,
  RepositoryStats,
} from "../database/repositories.js";

export function serializeSong(song: RepositorySong, favoriteIds?: Set<string>): Song {
  return {
    id: song.id,
    userId: song.userId,
    title: song.title,
    artist: song.artist,
    albumId: song.albumId,
    albumTitle: song.albumTitle ?? null,
    albumPosition: song.albumPosition,
    flavour: song.flavour,
    durationSec: song.durationSec,
    audioUrl: song.audioUrl,
    audioKey: song.audioKey,
    coverUrl: song.coverUrl,
    coverKey: song.coverKey,
    fileSize: song.fileSize,
    mimeType: song.mimeType,
    playCount: song.playCount,
    ...(favoriteIds ? { isFavorite: favoriteIds.has(song.id) } : {}),
    createdAt: song.createdAt.toISOString(),
  };
}

export function serializeAlbum(album: RepositoryAlbum | RepositoryAlbumWithMeta): Album {
  const meta = album as Partial<RepositoryAlbumWithMeta>;
  return {
    id: album.id,
    userId: album.userId,
    title: album.title,
    coverUrl: album.coverUrl,
    songCount: meta.songCount ?? 0,
    artist: meta.artist ?? null,
    createdAt: album.createdAt.toISOString(),
  };
}

export function serializePlaylist(playlist: RepositoryPlaylist | RepositoryPlaylistWithMeta): Playlist {
  const meta = playlist as Partial<RepositoryPlaylistWithMeta>;
  return {
    id: playlist.id,
    userId: playlist.userId,
    name: playlist.name,
    description: playlist.description,
    coverUrl: playlist.coverUrl,
    isPublic: playlist.isPublic,
    songCount: meta.songCount ?? 0,
    createdAt: playlist.createdAt.toISOString(),
  };
}

export function serializeStats(stats: RepositoryStats): StatsResponse {
  return {
    totalSongs: stats.totalSongs,
    totalAlbums: stats.totalAlbums,
    totalPlaylists: stats.totalPlaylists,
    totalFavorites: stats.totalFavorites,
    totalPlays: stats.totalPlays,
    totalDurationSec: stats.totalDurationSec,
    byFlavour: stats.byFlavour.map((row) => ({
      flavour: row.flavour,
      label: FLAVOUR_LABELS[row.flavour],
      songCount: row.songCount,
      playCount: row.playCount,
    })),
    topArtists: stats.topArtists,
    topSongs: stats.topSongs.map((song) => serializeSong(song)),
  };
}
