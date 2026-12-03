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

export interface Song {
  id: string;
  userId: string;
  title: string;
  artist: string;
  albumId: string | null;
  album?: string | null;
  flavour: Flavour;
  durationSec: number;
  audioUrl: string;
  audioKey: string;
  coverUrl: string | null;
  fileSize: number;
  mimeType: string;
  playCount: number;
  createdAt: string;
}

export interface Album {
  id: string;
  userId: string;
  title: string;
  coverUrl: string | null;
  createdAt: string;
}

export interface Playlist {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  coverUrl: string | null;
  isPublic: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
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
