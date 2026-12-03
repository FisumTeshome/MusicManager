import type {
  Album,
  AlbumDetail,
  ApiError,
  AuthSession,
  ExtractedMetadata,
  HealthResponse,
  Pagination,
  PlayHistoryItem,
  Playlist,
  PlaylistDetail,
  PresignUploadResponse,
  SavedPlayerStateResponse,
  Song,
  StatsResponse,
  User,
} from "./types.js";
import type {
  AlbumCreateInput,
  AlbumUpdateInput,
  LoginInput,
  PlayerStateUpdateInput,
  PlaylistCreateInput,
  PlaylistUpdateInput,
  PresignUploadInput,
  RegisterInput,
  SongCreateInput,
  SongUpdateInput,
  UpdateProfileInput,
} from "./schemas.js";

export interface ApiClientOptions {
  baseUrl: string;
  credentials?: RequestCredentials;
  clientType?: "web" | "mobile";
  getAccessToken?: () => string | null;
  onUnauthorized?: () => Promise<boolean>;
  onSlowRequestChange?: (isSlow: boolean) => void;
  slowRequestThresholdMs?: number;
}

export class MusicManagerApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string[] | undefined> | undefined;

  constructor(error: ApiError) {
    super(error.message);
    this.name = "MusicManagerApiError";
    this.status = error.status;
    this.code = error.code;
    this.fields = error.fields;
  }
}

export interface ListSongsParams {
  q?: string;
  flavour?: string;
  albumId?: string;
  sort?: "createdAt" | "title" | "artist" | "playCount";
  page?: number;
  limit?: number;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

export function createApiClient(options: ApiClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const credentials = options.credentials ?? "include";
  const slowMs = options.slowRequestThresholdMs ?? 3000;
  let slowInFlight = 0;

  const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const headers = new Headers(init.headers);
    if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (options.clientType) {
      headers.set("X-Client-Type", options.clientType);
    }

    const token = options.getAccessToken?.() ?? null;
    if (token) headers.set("Authorization", `Bearer ${token}`);

    let markedSlow = false;
    const timer = options.onSlowRequestChange
      ? setTimeout(() => {
          markedSlow = true;
          slowInFlight += 1;
          if (slowInFlight === 1) {
            options.onSlowRequestChange?.(true);
          }
        }, slowMs)
      : null;

    const doFetch = () =>
      fetch(`${baseUrl}${path}`, {
        ...init,
        headers,
        credentials,
      });

    try {
      let response = await doFetch();
      if (response.status === 401 && options.onUnauthorized && !path.includes("/auth/refresh")) {
        const refreshed = await options.onUnauthorized();
        if (refreshed) {
          const retryToken = options.getAccessToken?.() ?? null;
          if (retryToken) headers.set("Authorization", `Bearer ${retryToken}`);
          response = await doFetch();
        }
      }

      const text = await response.text();
      let body: unknown = undefined;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = { message: text };
        }
      }

      if (!response.ok) {
        const error = (body ?? {}) as Partial<ApiError>;
        const apiError: ApiError = {
          status: response.status,
          code: error.code ?? "UNKNOWN_ERROR",
          message: error.message ?? `Request failed (${response.status})`,
        };
        if (error.fields) apiError.fields = error.fields;
        throw new MusicManagerApiError(apiError);
      }

      return body as T;
    } finally {
      if (timer) clearTimeout(timer);
      if (markedSlow) {
        slowInFlight = Math.max(0, slowInFlight - 1);
        if (slowInFlight === 0) {
          options.onSlowRequestChange?.(false);
        }
      }
    }
  };

  const jsonInit = (body: unknown): RequestInit => {
    if (body === undefined) return {};
    return { body: JSON.stringify(body) };
  };

  const raw = {
    get: <T>(path: string) => request<T>(path),
    post: <T>(path: string, body?: unknown) =>
      request<T>(path, { method: "POST", ...jsonInit(body) }),
    put: <T>(path: string, body?: unknown) =>
      request<T>(path, { method: "PUT", ...jsonInit(body) }),
    patch: <T>(path: string, body?: unknown) =>
      request<T>(path, { method: "PATCH", ...jsonInit(body) }),
    delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
    paginated: <T>(path: string) => request<Pagination<T>>(path),
  };

  return {
    ...raw,
    baseUrl,
    health: () => raw.get<HealthResponse>("/health"),
    auth: {
      register: (input: RegisterInput) => raw.post<AuthSession>("/api/v1/auth/register", input),
      login: (input: LoginInput) => raw.post<AuthSession>("/api/v1/auth/login", input),
      refresh: (refreshToken?: string) =>
        raw.post<AuthSession>("/api/v1/auth/refresh", refreshToken ? { refreshToken } : undefined),
      logout: (refreshToken?: string) =>
        raw.post<{ ok: boolean }>("/api/v1/auth/logout", refreshToken ? { refreshToken } : undefined),
      me: () => raw.get<{ user: User }>("/api/v1/auth/me"),
      updateProfile: (input: UpdateProfileInput) =>
        raw.patch<{ user: User }>("/api/v1/auth/me", input),
    },
    songs: {
      list: (params: ListSongsParams = {}) =>
        raw.paginated<Song>(
          `/api/v1/songs${buildQuery({
            q: params.q,
            flavour: params.flavour,
            albumId: params.albumId,
            sort: params.sort,
            page: params.page,
            limit: params.limit,
          })}`,
        ),
      get: (id: string) => raw.get<Song>(`/api/v1/songs/${encodeURIComponent(id)}`),
      checkDuplicate: (title: string, artist: string, excludeId?: string) =>
        raw.get<{ duplicate: boolean; existing: Song | null }>(
          `/api/v1/songs/duplicate-check${buildQuery({ title, artist, excludeId })}`,
        ),
      create: (input: SongCreateInput) => raw.post<Song>("/api/v1/songs", input),
      update: (id: string, input: SongUpdateInput) =>
        raw.patch<Song>(`/api/v1/songs/${encodeURIComponent(id)}`, input),
      delete: (id: string) =>
        raw.delete<{ deleted: boolean }>(`/api/v1/songs/${encodeURIComponent(id)}`),
      recordPlay: (id: string) => raw.post<Song>(`/api/v1/songs/${encodeURIComponent(id)}/play`),
    },
    albums: {
      list: () => raw.get<{ items: Album[] }>("/api/v1/albums"),
      get: (id: string) => raw.get<AlbumDetail>(`/api/v1/albums/${encodeURIComponent(id)}`),
      create: (input: AlbumCreateInput) => raw.post<Album>("/api/v1/albums", input),
      update: (id: string, input: AlbumUpdateInput) =>
        raw.patch<Album>(`/api/v1/albums/${encodeURIComponent(id)}`, input),
      delete: (id: string) =>
        raw.delete<{ deleted: boolean }>(`/api/v1/albums/${encodeURIComponent(id)}`),
      addSong: (albumId: string, songId: string) =>
        raw.post<{ added: boolean }>(`/api/v1/albums/${encodeURIComponent(albumId)}/songs`, {
          songId,
        }),
      removeSong: (albumId: string, songId: string) =>
        raw.delete<{ removed: boolean }>(
          `/api/v1/albums/${encodeURIComponent(albumId)}/songs/${encodeURIComponent(songId)}`,
        ),
      reorderSongs: (albumId: string, songIds: string[]) =>
        raw.put<{ songs: Song[] }>(`/api/v1/albums/${encodeURIComponent(albumId)}/songs/reorder`, {
          songIds,
        }),
    },
    playlists: {
      list: () => raw.get<{ items: Playlist[] }>("/api/v1/playlists"),
      get: (id: string) => raw.get<PlaylistDetail>(`/api/v1/playlists/${encodeURIComponent(id)}`),
      getPublic: (id: string) =>
        raw.get<PlaylistDetail>(`/api/v1/playlists/public/${encodeURIComponent(id)}`),
      create: (input: PlaylistCreateInput) => raw.post<Playlist>("/api/v1/playlists", input),
      update: (id: string, input: PlaylistUpdateInput) =>
        raw.patch<Playlist>(`/api/v1/playlists/${encodeURIComponent(id)}`, input),
      delete: (id: string) =>
        raw.delete<{ deleted: boolean }>(`/api/v1/playlists/${encodeURIComponent(id)}`),
      addSong: (playlistId: string, songId: string) =>
        raw.post<{ added: boolean }>(`/api/v1/playlists/${encodeURIComponent(playlistId)}/songs`, {
          songId,
        }),
      removeSong: (playlistId: string, songId: string) =>
        raw.delete<{ removed: boolean }>(
          `/api/v1/playlists/${encodeURIComponent(playlistId)}/songs/${encodeURIComponent(songId)}`,
        ),
      reorderSongs: (playlistId: string, songIds: string[]) =>
        raw.put<{ songs: Song[] }>(
          `/api/v1/playlists/${encodeURIComponent(playlistId)}/songs/reorder`,
          { songIds },
        ),
    },
    favorites: {
      list: () => raw.get<{ items: Song[] }>("/api/v1/favorites"),
      toggle: (songId: string) =>
        raw.post<{ favorite: boolean }>(`/api/v1/favorites/${encodeURIComponent(songId)}/toggle`),
    },
    history: {
      recent: (limit = 20) =>
        raw.get<{ items: PlayHistoryItem[] }>(`/api/v1/history${buildQuery({ limit })}`),
    },
    stats: {
      get: () => raw.get<StatsResponse>("/api/v1/stats"),
    },
    uploads: {
      presign: (input: PresignUploadInput) =>
        raw.post<PresignUploadResponse>("/api/v1/uploads/presign", input),
      extractMetadata: (audioKey: string, mimeType?: string) =>
        raw.post<ExtractedMetadata>("/api/v1/uploads/extract-metadata", {
          audioKey,
          mimeType,
        }),
    },
    playerState: {
      get: () => raw.get<{ state: SavedPlayerStateResponse | null }>("/api/v1/player-state"),
      save: (input: PlayerStateUpdateInput) =>
        raw.put<{ saved: boolean }>("/api/v1/player-state", input),
    },
  };
}

export type MusicManagerApiClient = ReturnType<typeof createApiClient>;
