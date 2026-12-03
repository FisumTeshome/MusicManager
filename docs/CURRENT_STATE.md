# MusicManager — Current State

## Summary

MusicManager is a small full-stack music catalog application. The React 18 web client manages song records and statistics, while an Express API stores those records in MongoDB through Mongoose.

## Repository structure

- `/package.json` — root package metadata; currently only declares `gh-pages`.
- `/package-lock.json` — root npm lockfile.
- `/README.md` — contains the deployed Vercel link.
- `/client` — Create React App frontend with TypeScript.
  - `src/App.tsx` — browser routes.
  - `src/components` — home, list, create, update, and statistics screens.
  - `src/redux/store.ts` — Redux Toolkit store with Redux-Saga middleware.
  - `src/redux/slices/songSlice.ts` — song list and statistics state.
  - `src/redux/sagas/songSaga.ts` — song API side effects.
  - `src/styles/styles.css` — CSS and table/form styles.
  - `build` — generated Create React App production build.
  - `public` — CRA static assets.
- `/server` — JavaScript Express API.
  - `index.js` — application startup and MongoDB connection.
  - `models/song.js` — Mongoose song schema.
  - `controllers/songController.js` — CRUD and statistics logic.
  - `routes/song.js` — legacy API routes.
  - `.env` — local MongoDB URI (contains local configuration, not credentials in this workspace).

There are no existing workspace packages for shared code, web migration, or mobile application code.

## Frontend routes

| Route | Component | Purpose |
|---|---|---|
| `/` | `Home` | Welcome page and category navigation |
| `/music-store` | `SongList` | List songs and provide update/delete actions |
| `/create` | `CreateSong` | Create a song |
| `/musicInfo` | `SongInfo` | Display song totals and grouping statistics |
| `/update/:id` | `UpdateSong` | Load and update one song |

The app uses `BrowserRouter` with basename `/`.

## Backend API routes

All legacy routes are mounted under `/api`.

| Method | Path | Controller behavior |
|---|---|---|
| `POST` | `/api/create` | Create a song |
| `GET` | `/api/songs` | Return all songs |
| `PUT` | `/api/update/:id` | Update a song by ID |
| `DELETE` | `/api/delete/:id` | Find and delete a song |
| `GET` | `/api/songs/stats` | Return totals and MongoDB aggregations |

## MongoDB model

The `Song` model has:

- `title` — required string
- `artist` — required string
- `album` — required string
- `genre` — required string
- `createdAt` / `updatedAt` — timestamps

## State management

Redux Toolkit owns song state and loading/error flags. Redux-Saga performs read/statistics requests. The create, update, and delete screens call Axios directly. Browser reload is used after deletion rather than updating Redux state.

## UI and dependencies

The client uses React 18, TypeScript, Material UI, Bootstrap, Emotion, Axios, and React Router. Styling is spread across Emotion, inline Material UI styles, and global CSS. The test setup is the default Create React App setup.

## Known bugs and upgrade blockers

1. **Hardcoded API URL:** create, update, delete, list, and statistics requests use `http://localhost:5000`.
2. **Missing single-song route:** `UpdateSong` calls `GET /api/songs/:id`, but the server exposes no `getSongById` controller or route.
3. **Route ordering risk:** the statistics route must be registered before a future generic `GET /api/songs/:id` route so `stats` is not interpreted as an ID.
4. **No delete confirmation:** deleting immediately reloads the page.
5. **No duplicate detection:** the API and UI accept duplicate title/artist combinations.
6. **Minimal test coverage:** `App.test.tsx` only checks for default CRA text `learn react`; it does not test application behavior.
7. **Category cards do not filter:** all four Home category cards navigate to `/music-store` without a category query or filter.
8. **No authentication or ownership:** anyone can create, update, or delete any record.
9. **No playlist, album, favorite, history, or upload model.**
10. **No production health endpoint or server observability.**
11. **No pagination, sorting, search, or stable API response format.**
12. **Create/update inputs are not validated beyond browser `required` attributes.**
13. **Frontend and backend are separate packages without workspace orchestration.**
14. **No environment-based CORS configuration.**
15. **The `UpdateSong` loading guard is ineffective because `song` begins as an object, not `null`.**
16. **No storage cleanup for uploaded media; no media upload support exists yet.**
17. **Mongo `mongoose.connect` options are not needed in current Mongoose versions and configuration must be moved to a typed server.**

## Legacy compatibility requirement

The existing MongoDB database and generated data must remain usable. The upgrade must preserve `/client` only as legacy source during migration, not delete existing Mongo records or history. Legacy routes should remain available and be documented as deprecated after `/api/v1` is introduced.
