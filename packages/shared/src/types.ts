export const FLAVOURS = [
  "religious_melody",
  "cultural",
  "abroad",
  "new_music",
  "oldies",
] as const;

export type Flavour = (typeof FLAVOURS)[number];

export const FLAVOUR_LABELS: Record<Flavour, string> = {
  religious_melody: "Religious Melody",
  cultural: "Cultural",
  abroad: "Abroad Music",
  new_music: "New Music",
  oldies: "Oldies",
};

export interface FlavourMeta {
  id: Flavour;
  label: string;
  description: string;
  color: string;
  gradientFrom: string;
  gradientTo: string;
  icon: "sparkles" | "drum" | "globe" | "zap" | "disc";
}

export const FLAVOUR_META: Record<Flavour, FlavourMeta> = {
  religious_melody: {
    id: "religious_melody",
    label: "Religious Melody",
    description: "Uplifting choral, gospel, and spiritual harmonies",
    color: "#F59E0B",
    gradientFrom: "#F59E0B",
    gradientTo: "#78350F",
    icon: "sparkles",
  },
  cultural: {
    id: "cultural",
    label: "Cultural",
    description: "Traditional roots, krar, masinko, and heritage rhythms",
    color: "#A78BFA",
    gradientFrom: "#A78BFA",
    gradientTo: "#4C1D95",
    icon: "drum",
  },
  abroad: {
    id: "abroad",
    label: "Abroad Music",
    description: "International grooves, pop, R&B, and global sounds",
    color: "#38BDF8",
    gradientFrom: "#38BDF8",
    gradientTo: "#0C4A6E",
    icon: "globe",
  },
  new_music: {
    id: "new_music",
    label: "New Music",
    description: "Fresh releases, modern beats, and rising tracks",
    color: "#22C55E",
    gradientFrom: "#22C55E",
    gradientTo: "#14532D",
    icon: "zap",
  },
  oldies: {
    id: "oldies",
    label: "Oldies",
    description: "Timeless vinyl classics and golden-era memories",
    color: "#FB7185",
    gradientFrom: "#FB7185",
    gradientTo: "#881337",
    icon: "disc",
  },
};

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
  refreshToken?: string;
}

export interface Song {
  id: string;
  userId: string;
  title: string;
  artist: string;
  albumId: string | null;
  albumTitle: string | null;
  albumPosition: number | null;
  flavour: Flavour;
  durationSec: number;
  audioUrl: string;
  audioKey: string;
  coverUrl: string | null;
  coverKey?: string | null;
  fileSize: number;
  mimeType: string;
  playCount: number;
  isFavorite?: boolean;
  createdAt: string;
}

export interface Album {
  id: string;
  userId: string;
  title: string;
  coverUrl: string | null;
  songCount: number;
  artist: string | null;
  createdAt: string;
}

export interface AlbumDetail extends Album {
  songs: Song[];
}

export interface Playlist {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  coverUrl: string | null;
  isPublic: boolean;
  songCount: number;
  createdAt: string;
}

export interface PlaylistDetail extends Playlist {
  songs: Song[];
}

export interface PlayHistoryItem {
  id: string;
  playedAt: string;
  song: Song;
}

export interface StatsResponse {
  totalSongs: number;
  totalAlbums: number;
  totalPlaylists: number;
  totalFavorites: number;
  totalPlays: number;
  totalDurationSec: number;
  byFlavour: Array<{
    flavour: Flavour;
    label: string;
    songCount: number;
    playCount: number;
  }>;
  topArtists: Array<{
    artist: string;
    songCount: number;
    playCount: number;
  }>;
  topSongs: Song[];
}

export interface PresignUploadResponse {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresInSec: number;
}

export interface ExtractedMetadata {
  title: string | null;
  artist: string | null;
  album: string | null;
  durationSec: number;
  coverUrl: string | null;
  coverKey: string | null;
  fileSize: number;
  mimeType: string;
}

export interface SavedPlayerStateResponse {
  contextType: "album" | "playlist" | "library" | "favorites" | "search";
  contextId: string | null;
  queue: Song[];
  currentIndex: number;
  position: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  volume: number;
  updatedAt: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  db: "postgres" | "mongo";
  uptimeSec: number;
  timestamp: string;
}

export interface Pagination<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string[] | undefined>;
}
