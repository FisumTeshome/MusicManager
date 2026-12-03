# MusicManager — Target Architecture

## Phase plan

1. **Inspect and document** — completed in `/docs/CURRENT_STATE.md`.
2. **Monorepo and shared package** — npm/pnpm workspaces, strict TypeScript, shared types, Zod schemas, API client, player core, tokens, and tooling.
3. **Database layer** — Postgres by default with Prisma/Drizzle, Mongo compatibility, repository interfaces, migrations, contract tests, and legacy Mongo migration.
4. **Authentication** — registration/login, refresh rotation, web cookies, mobile secure storage, ownership checks, and security middleware.
5. **Storage and upload** — LocalDisk/S3-compatible adapters, presigned uploads, magic-byte validation, metadata extraction, cover art, and streaming range support.
6. **Domain APIs** — albums, playlists, favorites, history, statistics, player state, Swagger documentation, and deprecated legacy routes.
7. **Framework-independent player** — unit-tested queue/context/repeat/shuffle rules and thin web/mobile state adapters.
8. **Web application** — Vite, Tailwind, shadcn/ui, TanStack Query, browser audio, responsive player, themes, and core pages.
9. **Mobile application** — Expo Router, shared API types, secure auth, tabs, native player, and upload support.
10. **Polish and testing** — accessibility, animations, loading/error/empty states, unit/component/API/E2E tests.
11. **Deployment and documentation** — Docker, CI, provider setup, migration runbook, screenshots, README, and live/demo data.

## Monorepo

```text
/server                 Express TypeScript API
/web                    Vite React application
/mobile                 Expo React Native application
/packages/shared        Types, Zod schemas, API client, player-core, design tokens
/docs                   Architecture and operating documentation
```

The repository will use npm workspaces initially for low setup complexity unless pnpm becomes necessary for native tooling.

## Data architecture

Postgres is the default database and Mongo remains a selectable adapter. A service layer depends on repository interfaces rather than Prisma or Mongoose models:

- `UserRepo`
- `SongRepo`
- `AlbumRepo`
- `PlaylistRepo`
- `FavoriteRepo`
- `HistoryRepo`
- `PlayerStateRepo`
- `RefreshTokenRepo`

`DB_PROVIDER=postgres|mongo`, defaulting to `postgres`. A shared repository contract suite runs against both implementations. Every repository mutation receives or validates the authenticated user ID.

Postgres entities include users, albums, songs, playlists, playlist_songs, favorites, play_history, refresh_tokens, and player_state. Song ownership is represented by `user_id`; album and playlist ownership follow the same rule. Pagination and search filters are repository-supported rather than client-side.

## API architecture

Routes will be versioned at `/api/v1` and Swagger is exposed at `/api/docs`. Legacy `/api/*` routes remain temporarily and are marked deprecated.

The API will use:

- Zod request validation.
- A consistent JSON error envelope.
- Helmet, CORS allowlists, JSON limits, and request logging.
- Auth-specific rate limits and refresh-token rotation.
- Short-lived access JWTs and rotating refresh tokens.
- HTTP range support for authenticated or public media streaming.
- Cursor/page pagination with explicit `page`, `limit`, `sort`, `q`, and `flavour` parameters.
- Ownership middleware on mutations.

A direct-to-storage upload flow signs an object key and URL in the API, validates it after upload or by a registration step, extracts metadata, and then registers the song.

## Web architecture

Vite will replace Create React App. TanStack Query will own server state; Redux/Saga will be removed rather than kept for song state. A thin Zustand or Redux Toolkit adapter will wrap framework-independent player-core logic.

The app shell owns one persistent `HTMLAudioElement`, so route changes cannot stop playback. TanStack Query invalidation will update relevant library and playlist views.

## Mobile architecture

Expo Router provides tabs and native detail routes. Zustand or Redux Toolkit will use the same player-core package and a platform adapter. `react-native-track-player` will require an Expo development/EAS build. Expo Secure Store will hold refresh credentials.

## Storage architecture

A storage adapter exposes upload, download/stream, delete, and optional cover operations. The default development adapter is LocalDisk. Production storage will prefer Cloudflare R2 or another S3-compatible provider. Free-tier and implementation limits are documented rather than assumed.

## Legacy migration

A one-time script will read existing MongoDB `Song` documents, seed a demo owner, create album records from album strings, map legacy genres to shared `Flavour` values, and insert Postgres songs. Unknown genres map to `new_music`. The script will be idempotent, reported, and will not delete MongoDB data.
