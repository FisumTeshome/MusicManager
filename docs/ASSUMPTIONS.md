# MusicManager — Assumptions

These defaults were chosen without stopping implementation so later work is deterministic. They can be changed in follow-up phases.

## Database and runtime

- Postgres is the default database; MongoDB remains supported through `DB_PROVIDER=mongo`.
- Prisma or Drizzle may be selected during implementation, with Prisma preferred only if migration/tooling is compatible with the final monorepo setup.
- Neon is the default production Postgres provider.
- The Mongo-to-Postgres migration does not modify or delete the Mongo database.
- Existing Mongo songs are assigned to one seeded demo user.
- Album strings from Mongo become one normalized album record per exact or case-normalized string. Duplicate normalization is applied conservatively.

## Authentication

- Email uniqueness is case-insensitive.
- Access tokens expire in 15 minutes.
- Refresh tokens rotate on every successful refresh.
- Web refresh tokens are stored in a secure, HttpOnly, SameSite cookie.
- Mobile refresh tokens are stored in Expo Secure Store.
- Demo credentials and user registration are public in the portfolio deployment, but mutation limits and auth rate limits remain enabled.

## Security and validation

- Passwords use Argon2 when native availability is reliable, otherwise bcrypt.
- Minimum password length is 8 characters, unless a library or deployment constraint requires a temporary compatibility choice.
- API errors use a stable JSON envelope rather than provider-specific errors.
- CORS is allowlist-only in production and allows localhost origins in development.
- Every mutation is owned and authorized through the authenticated user ID.

## Flavours

- `religious_melody`: “Religious Melody”
- `cultural`: “Cultural”
- `abroad`: “Abroad Music”
- `new_music`: “New Music”
- `oldies`: “Oldies”

Legacy Mongo `genre` mapping will be case-insensitive with aliases such as `religious`, `religious melody`, `culture/cultural`, `abroad`, `abroad music`, `new/new music`, and `oldies/oldies music`. Unknown values map to `new_music`.

## Storage

- Cloudflare R2 is the preferred S3-compatible production provider because it supports an S3 API and typically has object-storage economics suitable for a portfolio project.
- LocalDisk is used for local development and tests.
- Direct uploads are the target; the API signs scoped, short-lived upload URLs.
- Allowed MIME extensions are MP3, M4A, WAV, and OGG.
- The initial upload limit is 25 MB per track.
- Cover image limits and formats will be selected during storage implementation and documented.
- Free-tier limits can change; deployment documentation will link to current provider pages and record a verification date.

## Metadata and media

- `music-metadata` is used to read duration and ID3 tags after upload or during server-side processing.
- Metadata extraction prefers tags, but the upload form allows a user to review and override title, artist, album, and cover.
- Album names are used to find or create an album; exact normalized names avoid accidental duplicates.
- Embedded cover art is not sent to a public client by default until a cover object URL is generated.

## Player

- One framework-independent player-core is authoritative for queue and playback state rules.
- Web, mobile, and server state may lag behind by a small synchronization interval; the server stores a resume snapshot rather than a real-time audio stream state.
- Player position is persisted approximately every few seconds and on pause/unmount.
- Restoring a queue restores the state paused, as requested.
- Shuffle is a permutation of the current queue with the current track first and does not introduce cross-context tracks.
- Broken URLs are skipped once or stopped if no valid queue track remains.

## UI and framework choices

- React web is migrated to Vite without preserving the generated CRA build as runtime code.
- TanStack Query is preferred for server state; Redux/Saga will be removed.
- Tailwind CSS plus shadcn/ui is preferred for web.
- Zustand is preferred for the thin player adapter unless Redux Toolkit integration is required by existing tooling.
- Expo Router and NativeWind/StyleSheet are acceptable; NativeWind is preferred for token reuse.
- The mobile app uses React Native and does not become a PWA.
- `react-native-track-player` compatibility is verified in a development/EAS build, not in Expo Go.

## Deployment

- Vercel hosts the web app.
- Render hosts the API; cold starts may require a “waking up” state.
- Ephemeral storage is not used for production uploads.
- Neon's connection details come from environment variables.
- A live demo URL and credentials will be included only after a real deployment exists.
- Development seed tracks are royalty-free or Creative Commons and no copyrighted tracks are bundled.

## Testing and scope

- Contract tests use isolated temporary databases or test containers where practical.
- Mongo tests use a disposable database and Postgres tests use a disposable Postgres database.
- Phase 0 creates documentation only; legacy application behavior is not modified yet.
- Optional features such as public playlists and offline downloads are implemented only if time and stability permit.
