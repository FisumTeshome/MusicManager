# MusicManager

A modern, full-stack, Spotify-style music streaming and library platform built as an npm workspaces monorepo with **one TypeScript Express API**, a **Vite + React 18 web app**, and a **React Native (Expo) mobile app** synced through shared user accounts, shared playback logic, and direct-to-storage audio uploads.

---

## Live Demo & Demo Credentials


- **Web App:** Ready to deploy via [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Vercel + Render + Neon + Cloudflare R2) — legacy preview was hosted at `(https://web-ivory-kappa-tgejtrivxx.vercel.app/)`
- **API Swagger Docs (Local):** `http://localhost:5000/api/docs`
- **Demo Account (created via seed script):**
  - **Email:** `demo@musicmanager.local`
  - **Password:** `DemoMusic123!`
  - *(The web & mobile login screens include a one-click **"Fill Demo Account Credentials"** button.)*

---

## Web & Mobile Preview

| Home & Flavour Discovery | Library Filtered by Flavour |
| :---: | :---: |
| ![Home Screen](docs/screenshots/home.png) | ![Library Screen](docs/screenshots/library.png) |

| Full-Screen Now Playing & Live Visualizer | Statistics & Flavour Insights |
| :---: | :---: |
| ![Now Playing](docs/screenshots/now-playing.png) | ![Statistics](docs/screenshots/stats.png) |

The **React Native (Expo SDK 54)** app in `/mobile` mirrors the exact same dark-first design tokens, bottom tab navigation (`Home`, `Search`, `Library`, `Profile`), floating frosted-glass mini player, swipe-down full-screen Now Playing modal, native haptics, `expo-document-picker` upload flow, `expo-secure-store` auth, and `expo-audio` background & lock-screen playback.

---

## Architecture Diagram

```mermaid
flowchart TB
  subgraph Clients
    Web["Web App (/web)\nVite · React 18 · TanStack Query · Tailwind · Radix UI"]
    Mobile["Mobile App (/mobile)\nExpo SDK 54 · React Native 0.81 · Expo Router · expo-audio"]
  end

  Shared["@music-manager/shared\nplayer-core · Zustand Adapter · Zod Schemas · Typed API Client · Design Tokens"]

  subgraph Backend["API Server (/server — Express + TypeScript)"]
    Auth["JWT (15m) + Rotating Refresh Tokens\nHttpOnly Cookies / SecureStore"]
    API["Versioned REST API (/api/v1)\nOpenAPI Swagger (/api/docs) + Legacy (/api/*)"]
    Upload["Presigned Upload + Magic Bytes\nmusic-metadata ID3 + Range 206 Streaming"]
    Repos["Repository Layer (User/Song/Album/Playlist/Favorite/History/PlayerState)"]
  end

  PG["PostgreSQL 16 (Default)\nPrisma + pg_trgm Search Indexes"]
  Mongo["MongoDB (Optional)\nDB_PROVIDER=mongo · Legacy Data Preserved"]
  Store["Object Storage\nLocalDisk (Dev) · Cloudflare R2 / S3 (Prod)"]

  Shared -.-> Web
  Shared -.-> Mobile
  Shared -.-> Backend

  Web --> API
  Mobile --> API
  Web -->|Direct PUT & Range GET| Store
  Mobile -->|Direct PUT & Range GET| Store
  API --> Auth
  API --> Upload
  API --> Repos
  Upload --> Store
  Repos -->|default| PG
  Repos -->|DB_PROVIDER=mongo| Mongo
```

---

## Technical Highlights

### 1. Framework-Independent `player-core` (`/packages/shared/src/player-core`)
- Pure TypeScript state machine backed by a thin `zustand/vanilla` adapter shared verbatim between **Web** (`HTMLAudioElement` mounted at the root outside `<Routes>`, Media Session API, global keyboard shortcuts, Web Audio frequency visualizer) and **Mobile** (`expo-audio` background playback, lock-screen controls, and OS audio interruption handling).
- **7 Enforced & 100% Unit-Tested Rules:**
  1. Context-owned queues (`album`, `playlist`, `library`, `favorites`, `search`) — tracks never jump into unrelated collections.
  2. Browsing or editing other collections never disturbs active playback.
  3. Shuffle builds a non-repeating permutation starting at the current track and restores exact original order on disable.
  4. Previous restarts tracks past 3 seconds else navigates back; Next respects `off` / `all` / `one` repeat modes.
  5. Live editing (add, remove, drag-reorder, delete current) syncs the active queue without interrupting the playing track.
  6. Now-playing highlighting requires matching **both** `context` and `trackId`.
  7. Cross-device persistence (`localStorage`, `AsyncStorage`, and `/api/v1/player-state`) restores **paused** on relaunch.

### 2. Dual-Database Repository Pattern & Shared Contract Suite
- Every service depends on repository interfaces (`server/src/database/repositories.ts`), decoupled from database drivers.
- **PostgreSQL 16 (Prisma)** is the default with normalized snake_case tables (`users`, `songs`, `albums`, `playlists`, `playlist_songs`, `favorites`, `play_history`, `refresh_tokens`, `player_state`), `Flavour` enum, and `pg_trgm` GIN search indexes.
- **MongoDB (Mongoose)** remains fully selectable via `DB_PROVIDER=mongo` without touching legacy collections.
- One shared contract test suite (`server/src/database/repository-contract.test.ts`) runs against **both** real PostgreSQL and in-memory MongoDB.

### 3. Direct-to-Storage Presigned Upload & HTTP Range Streaming
- Clients request a short-lived presigned `PUT` URL (`/api/v1/uploads/presign`), upload directly to storage with live progress bars, and trigger server-side validation (`/api/v1/uploads/extract-metadata`).
- Server validates **magic bytes** (MP3 ID3/frame sync, M4A `ftyp`, WAV `RIFF..WAVE`, OGG `OggS`; JPEG/PNG/WebP covers), extracts ID3 tags, duration, and embedded cover art with `music-metadata`, streams with HTTP `206 Partial Content` Range support, and deletes storage objects when tracks are deleted.

### 4. Fixed Legacy Issues (Phase 0 Audit)
- Removed hardcoded `http://localhost:5000` URLs in favor of `VITE_API_URL` / `EXPO_PUBLIC_API_URL`.
- Fixed missing `GET /api/songs/:id` route and ensured `GET /api/songs/stats` registers before `GET /api/songs/:id`.
- Added delete confirmation dialogs everywhere, real-time duplicate detection (`user + title + artist`), real flavour filtering from Home cards, and comprehensive unit, contract, API, component, and Playwright E2E test suites.

---

## Local Setup

### Prerequisites
- Node.js `>= 20` and npm `>= 10`
- Docker & Docker Compose (for PostgreSQL 16 and optional MongoDB 7)

### 1. Install Dependencies & Start Database

```bash
npm install --legacy-peer-deps
docker compose up -d postgres
# If local port 5432 is occupied:
# POSTGRES_PORT=5433 docker compose up -d postgres
```

### 2. Configure Environment Files

Copy the `.env.example` templates:
- `server/.env.example` → `server/.env`
- `web/.env.example` → `web/.env`
- `mobile/.env.example` → `mobile/.env`

### 3. Build Shared Package, Migrate & Seed Postgres

```bash
npm run shared:build
npm run prisma:generate -w server
npm run prisma:deploy -w server
npm run db:seed -w server
```

*(Optional)* Migrate legacy MongoDB songs into PostgreSQL without modifying MongoDB:

```bash
MONGO_URI="mongodb://localhost:27017/music" \
DATABASE_URL="postgresql://music_manager:music_manager@localhost:5432/music_manager" \
  npm run db:migrate-mongo -w server
```

### 4. Start Development Servers

```bash
# Terminal 1: TypeScript API (http://localhost:5000, Swagger at /api/docs)
npm run server:dev

# Terminal 2: Vite Web App (http://localhost:5173)
npm run web:dev

# Terminal 3: Expo SDK 54 React Native Mobile App (Expo Go or EAS build)
npm run mobile:start:go
```

### 5. Run Verification Suites

```bash
npm run typecheck
npm run test
npm run build
npm run test:e2e -w @music-manager/web
```

---

## Documentation

- [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md) — Phase 0 repository audit & legacy issues
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Target monorepo, database, player, and storage design
- [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md) — Engineering decisions & defaults
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Free-tier deployment runbook (Neon, Render, Cloudflare R2, Vercel, EAS)
