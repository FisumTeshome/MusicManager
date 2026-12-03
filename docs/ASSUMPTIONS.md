# MusicManager — Assumptions & Engineering Decisions

These defaults were selected deliberately so the entire monorepo (server, web, mobile, and shared package) builds, runs, and passes tests deterministically without blocking on open questions.

## Database & Persistence

- **PostgreSQL 16 (via Prisma)** is the default database (`DB_PROVIDER=postgres`).
- **MongoDB (via Mongoose)** remains fully supported (`DB_PROVIDER=mongo`) and passes the exact same repository contract test suite.
- Both adapters issue **RFC 4122 UUIDs** so shared Zod `.uuid()` validators work identically regardless of database provider.
- The v1 MongoDB adapter uses dedicated `music_*` collections so legacy `songs` documents from the original application are **never mutated or deleted**.
- Local Docker Compose defaults to port `5432` and supports `${POSTGRES_PORT:-5432}` when host PostgreSQL already occupies `5432`.
- Album track ordering is persisted via an `album_position` column on `songs`; playlist reordering updates positions in two transaction phases (shifting to negative positions before assigning `0..n-1`) to avoid `UNIQUE(playlist_id, position)` collisions.

## Authentication & Security

- Passwords are hashed with **bcrypt (12 rounds)** (native availability verified across Node 20 Linux/Alpine containers).
- Emails are normalized (`trim().toLowerCase()`) before validation and storage.
- Access tokens are short-lived JWTs (**15 minutes**).
- Refresh tokens rotate on every `/api/v1/auth/refresh` call and store only SHA-256 hashes in `refresh_tokens`. Presenting an already-revoked refresh token triggers **reuse detection**, revoking all active refresh tokens for that user.
- **Web** stores refresh tokens in an `HttpOnly`, `SameSite` (`lax` in dev, `none` + `secure` in prod) cookie.
- **Mobile** identifies itself via `X-Client-Type: mobile` so auth endpoints include `refreshToken` in JSON for storage in `expo-secure-store`.
- Every song, album, playlist, favorite, and history mutation checks user ownership (`userId`).

## Flavours & Legacy Migration

- Shared enum values and labels:
  - `religious_melody` → **Religious Melody**
  - `cultural` → **Cultural**
  - `abroad` → **Abroad Music**
  - `new_music` → **New Music**
  - `oldies` → **Oldies**
- `server/src/database/migrate-mongo.ts` maps legacy genres case-insensitively (e.g. `religious/gospel/mezmur`, `culture/traditional`, `abroad/pop/international`, `old/classic`, `new/latest`), defaulting unknown genres to `new_music`. It never modifies MongoDB.
- Legacy `/api/*` routes remain live with `Deprecation: true` and `Sunset` headers, with `GET /api/songs/stats` registered before `GET /api/songs/:id` and the previously missing `GET /api/songs/:id` controller fixed.

## Storage, Uploads & Seed Media

- `STORAGE_PROVIDER=local` (LocalDisk) is the development/test default; `STORAGE_PROVIDER=s3` targets Cloudflare R2, Backblaze B2, or Supabase Storage using AWS SDK v3 (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`).
- Even LocalDisk uses the exact same presigned `PUT` direct-upload workflow via HMAC-signed short-lived upload tokens (`/api/v1/uploads/direct/:token`).
- Audio files are restricted to **25 MB** and validated server-side via **magic bytes** (MP3 ID3/frame sync, M4A `ftyp`, WAV `RIFF..WAVE`, OGG `OggS`). Cover images are restricted to **5 MB** (JPEG, PNG, WebP).
- `music-metadata` extracts ID3 tags, duration, and embedded cover art (automatically uploaded to storage when present).
- Seeded tracks (`npm run db:seed -w server`) synthesize original **royalty-free CC0 WAV audio** and SVG covers into LocalDisk storage so playback, seeking (`206 Partial Content`), visualizers, and E2E tests work reliably with zero copyrighted assets or flaky external URLs.

## Global Player & Mobile Compatibility

- `@music-manager/shared` builds dual **ESM + CommonJS** bundles so Node CJS (`server`), Vite ESM (`web`), and Expo Metro (`mobile`) all import the exact same `player-core`, Zustand store adapter, schemas, API client, and design tokens.
- Verified on **2026-12-03**: `/mobile` targets **Expo SDK 54** (`expo@~54.0.38`, React Native `0.81.5`, Android 15 & 16 ready) and uses **`expo-audio`** (`~1.1.1`) with `setActiveForLockScreen` and `shouldPlayInBackground: true` so background audio and lock-screen controls work on **both** Expo Go SDK 54 and EAS builds without requiring legacy bridge architecture.
- Player state persists to `localStorage` (web), `AsyncStorage` (mobile), and `/api/v1/player-state` (server) and always restores **paused** on next launch.

## Deployment

- Live production URLs are placeholders in `README.md` and `mobile/eas.json` until the repository owner provisions their own Neon, Cloudflare R2, Render, Vercel, and EAS accounts using `/docs/DEPLOYMENT.md`.
