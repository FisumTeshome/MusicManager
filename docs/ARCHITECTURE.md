# MusicManager — Architecture

## Monorepo Layout (npm workspaces)

```text
/
├── packages/shared      # Dual ESM+CJS shared library: types, Zod schemas, API client, player-core, Zustand adapter, design tokens
├── server               # TypeScript Express API (/api/v1 + deprecated /api/*), Prisma (Postgres) + Mongoose (Mongo), LocalDisk + S3 storage
├── web                  # Vite + React 18 + TypeScript + TanStack Query + Tailwind CSS + Radix/shadcn UI + Framer Motion + Playwright E2E
├── mobile               # React Native + Expo SDK 54 + Expo Router + expo-audio + expo-secure-store + EAS profiles
├── client               # Legacy Create React App frontend (preserved intact)
├── docs                 # CURRENT_STATE.md, ARCHITECTURE.md, ASSUMPTIONS.md, DEPLOYMENT.md, screenshots/
└── docker-compose.yml   # Local PostgreSQL 16 (and optional MongoDB 7 profile)
```

## System Data Flow

```mermaid
flowchart LR
  Web["Web App (Vite + React 18)"] -->|JWT + HttpOnly Refresh Cookie| API["Express TypeScript API (/api/v1)"]
  Mobile["Mobile App (Expo React Native)"] -->|JWT + SecureStore Refresh Token| API
  Web -->|Direct Presigned PUT + Range GET| Storage["Object Storage (LocalDisk / Cloudflare R2)"]
  Mobile -->|Direct Presigned PUT + Range GET| Storage
  API --> Repos["Repository Interfaces"]
  Repos -->|DB_PROVIDER=postgres| PG["PostgreSQL 16 (Prisma + pg_trgm)"]
  Repos -->|DB_PROVIDER=mongo| Mongo["MongoDB (Mongoose)"]
  API --> Storage
  Shared["@music-manager/shared\n(player-core, schemas, tokens, API client)"] -.-> Web
  Shared -.-> Mobile
  Shared -.-> API
```

## Key Architectural Pillars

### 1. Repository Pattern & Dual-DB Parity
All route handlers and services interact solely with typed interfaces in `server/src/database/repositories.ts`:
- `UserRepo`, `SongRepo`, `AlbumRepo`, `PlaylistRepo`, `FavoriteRepo`, `HistoryRepo`, `RefreshTokenRepo`, `PlayerStateRepo`.
- `DB_PROVIDER=postgres` (default) selects `createPostgresRepositories()` backed by Prisma + `pg_trgm` GIN indexes.
- `DB_PROVIDER=mongo` selects `createMongoRepositories()` backed by Mongoose in `music_*` collections (keeping legacy `songs` untouched).
- Both adapters are verified against one shared contract test suite (`server/src/database/repository-contract.test.ts`).

### 2. Framework-Independent `player-core`
Implemented as pure functions in `packages/shared/src/player-core/` with a thin `zustand/vanilla` adapter (`createPlayerStore`):
- Enforces strict context-owned queues (`album`, `playlist`, `library`, `favorites`, `search`).
- Browsing or editing other collections never touches playback.
- Shuffle creates a non-repeating permutation starting at the current track and restores original order cleanly when toggled off.
- Editing the active queue (add, remove, reorder, delete current) updates live playback cleanly without interrupting the active track.
- Now-playing highlighting requires matching **both** `context` and `trackId`.
- Persists and restores paused across `localStorage`, `AsyncStorage`, and `/api/v1/player-state`.

### 3. Direct-to-Storage Upload & Range Streaming
1. Client requests `/api/v1/uploads/presign` (validated against MIME allowlist & 25 MB audio / 5 MB cover limits).
2. Client uploads directly via `PUT` to the presigned URL (R2/S3 in production; HMAC-signed `/api/v1/uploads/direct/:token` in dev) with a real progress bar.
3. Server validates magic bytes, parses ID3 tags, duration, and embedded cover art via `music-metadata` (`/api/v1/uploads/extract-metadata`), and uploads embedded cover art automatically.
4. Playback streams with `Accept-Ranges: bytes` and HTTP `206 Partial Content` seeking support.
5. Deleting a song deletes both database records and storage objects (`audioKey` and `coverKey`).
