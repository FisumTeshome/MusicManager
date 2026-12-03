export function buildOpenApiSpec(publicApiUrl: string) {
  return {
    openapi: "3.0.3",
    info: {
      title: "MusicManager API",
      version: "1.0.0",
      description:
        "Modern cross-platform music streaming & library API backing the MusicManager web and Expo React Native mobile applications.",
    },
    servers: [{ url: publicApiUrl }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        Flavour: {
          type: "string",
          enum: ["religious_melody", "cultural", "abroad", "new_music", "oldies"],
        },
        ApiError: {
          type: "object",
          properties: {
            status: { type: "integer" },
            code: { type: "string" },
            message: { type: "string" },
            fields: { type: "object", additionalProperties: { type: "array", items: { type: "string" } } },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            email: { type: "string", format: "email" },
            displayName: { type: "string" },
            avatarUrl: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        Song: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            artist: { type: "string" },
            albumId: { type: "string", format: "uuid", nullable: true },
            albumTitle: { type: "string", nullable: true },
            flavour: { $ref: "#/components/schemas/Flavour" },
            durationSec: { type: "integer" },
            audioUrl: { type: "string" },
            coverUrl: { type: "string", nullable: true },
            playCount: { type: "integer" },
            isFavorite: { type: "boolean" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    paths: {
      "/health": {
        get: {
          tags: ["System"],
          summary: "Health and database readiness check",
          responses: { "200": { description: "Healthy" } },
        },
      },
      "/api/v1/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Register a new user account",
          responses: { "201": { description: "Account created with access token & refresh cookie" } },
        },
      },
      "/api/v1/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Authenticate with email and password",
          responses: { "200": { description: "Authenticated session" } },
        },
      },
      "/api/v1/auth/refresh": {
        post: {
          tags: ["Auth"],
          summary: "Rotate refresh token and issue a new access token",
          responses: { "200": { description: "Rotated session" } },
        },
      },
      "/api/v1/auth/logout": {
        post: {
          tags: ["Auth"],
          summary: "Revoke current refresh token",
          responses: { "200": { description: "Logged out" } },
        },
      },
      "/api/v1/auth/me": {
        get: {
          tags: ["Auth"],
          security: [{ bearerAuth: [] }],
          summary: "Get authenticated user profile",
          responses: { "200": { description: "User profile" } },
        },
        patch: {
          tags: ["Auth"],
          security: [{ bearerAuth: [] }],
          summary: "Update display name or avatar URL",
          responses: { "200": { description: "Updated user profile" } },
        },
      },
      "/api/v1/songs": {
        get: {
          tags: ["Songs"],
          security: [{ bearerAuth: [] }],
          summary: "List user songs with search, flavour filter, album filter, sorting, and pagination",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "flavour", in: "query", schema: { $ref: "#/components/schemas/Flavour" } },
            { name: "albumId", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["createdAt", "title", "artist", "playCount"] } },
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          ],
          responses: { "200": { description: "Paginated songs list" } },
        },
        post: {
          tags: ["Songs"],
          security: [{ bearerAuth: [] }],
          summary: "Register a newly uploaded song",
          responses: { "201": { description: "Song created" }, "409": { description: "Duplicate title & artist detected" } },
        },
      },
      "/api/v1/songs/duplicate-check": {
        get: {
          tags: ["Songs"],
          security: [{ bearerAuth: [] }],
          summary: "Check whether a title + artist already exists for the current user",
          responses: { "200": { description: "Duplicate status" } },
        },
      },
      "/api/v1/songs/{id}": {
        get: { tags: ["Songs"], security: [{ bearerAuth: [] }], summary: "Get song by ID", responses: { "200": { description: "Song detail" } } },
        patch: { tags: ["Songs"], security: [{ bearerAuth: [] }], summary: "Update song metadata", responses: { "200": { description: "Updated song" } } },
        delete: { tags: ["Songs"], security: [{ bearerAuth: [] }], summary: "Delete song and remove media object from storage", responses: { "200": { description: "Deleted" } } },
      },
      "/api/v1/songs/{id}/play": {
        post: { tags: ["Songs"], security: [{ bearerAuth: [] }], summary: "Increment play count and record play history", responses: { "200": { description: "Updated song" } } },
      },
      "/api/v1/albums": {
        get: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "List user albums", responses: { "200": { description: "Albums" } } },
        post: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "Create an album", responses: { "201": { description: "Created album" } } },
      },
      "/api/v1/albums/{id}": {
        get: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "Get album with ordered tracks", responses: { "200": { description: "Album detail" } } },
        patch: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "Update album", responses: { "200": { description: "Updated album" } } },
        delete: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "Delete album", responses: { "200": { description: "Deleted" } } },
      },
      "/api/v1/albums/{id}/songs": {
        post: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "Add a song to an album", responses: { "200": { description: "Added" } } },
      },
      "/api/v1/albums/{id}/songs/reorder": {
        put: { tags: ["Albums"], security: [{ bearerAuth: [] }], summary: "Reorder songs inside an album", responses: { "200": { description: "Reordered track list" } } },
      },
      "/api/v1/playlists": {
        get: { tags: ["Playlists"], security: [{ bearerAuth: [] }], summary: "List user playlists", responses: { "200": { description: "Playlists" } } },
        post: { tags: ["Playlists"], security: [{ bearerAuth: [] }], summary: "Create a playlist", responses: { "201": { description: "Created playlist" } } },
      },
      "/api/v1/playlists/public/{id}": {
        get: { tags: ["Playlists"], summary: "Read a public shareable playlist without authentication", responses: { "200": { description: "Public playlist detail" } } },
      },
      "/api/v1/playlists/{id}": {
        get: { tags: ["Playlists"], security: [{ bearerAuth: [] }], summary: "Get playlist with ordered tracks", responses: { "200": { description: "Playlist detail" } } },
        patch: { tags: ["Playlists"], security: [{ bearerAuth: [] }], summary: "Update playlist", responses: { "200": { description: "Updated playlist" } } },
        delete: { tags: ["Playlists"], security: [{ bearerAuth: [] }], summary: "Delete playlist", responses: { "200": { description: "Deleted" } } },
      },
      "/api/v1/playlists/{id}/songs/reorder": {
        put: { tags: ["Playlists"], security: [{ bearerAuth: [] }], summary: "Reorder songs in a playlist", responses: { "200": { description: "Reordered tracks" } } },
      },
      "/api/v1/favorites": {
        get: { tags: ["Favorites"], security: [{ bearerAuth: [] }], summary: "List liked songs", responses: { "200": { description: "Favorites" } } },
      },
      "/api/v1/favorites/{songId}/toggle": {
        post: { tags: ["Favorites"], security: [{ bearerAuth: [] }], summary: "Toggle song favorite status", responses: { "200": { description: "Favorite toggle result" } } },
      },
      "/api/v1/history": {
        get: { tags: ["History"], security: [{ bearerAuth: [] }], summary: "Get recently played songs", responses: { "200": { description: "Play history" } } },
      },
      "/api/v1/stats": {
        get: { tags: ["Stats"], security: [{ bearerAuth: [] }], summary: "Library & listening statistics by flavour and top artists", responses: { "200": { description: "Stats payload" } } },
      },
      "/api/v1/uploads/presign": {
        post: { tags: ["Uploads"], security: [{ bearerAuth: [] }], summary: "Request a presigned direct-to-storage upload URL", responses: { "200": { description: "Presigned URL details" } } },
      },
      "/api/v1/uploads/extract-metadata": {
        post: { tags: ["Uploads"], security: [{ bearerAuth: [] }], summary: "Validate audio magic bytes and extract ID3 tags, duration, and embedded cover art", responses: { "200": { description: "Extracted metadata" } } },
      },
      "/api/v1/uploads/stream/{key}": {
        get: { tags: ["Uploads"], summary: "Stream audio/cover with HTTP Range (206 Partial Content) support", responses: { "200": { description: "Full media stream" }, "206": { description: "Partial media stream" } } },
      },
      "/api/v1/player-state": {
        get: { tags: ["Player"], security: [{ bearerAuth: [] }], summary: "Restore cross-device player queue and playback position", responses: { "200": { description: "Saved player state" } } },
        put: { tags: ["Player"], security: [{ bearerAuth: [] }], summary: "Save player queue and playback position", responses: { "200": { description: "Saved" } } },
      },
    },
  };
}
