# MusicManager — Deployment Runbook

This guide walks through deploying MusicManager on free-tier-friendly cloud infrastructure:
- **Database:** Neon (Serverless PostgreSQL)
- **API:** Render (Docker Web Service)
- **Audio & Cover Storage:** Cloudflare R2 (S3-compatible, zero egress fees)
- **Web Frontend:** Vercel (Vite SPA)
- **Mobile App:** Expo Application Services (EAS Build preview APK)

---

## Verified Free-Tier Provider Limits (Checked: 2026-12-03)

> Always check official provider pricing pages before scaling, as free tiers can change.

| Provider | Role | Free-Tier Allowance | Operational Notes |
|---|---|---|---|
| **Neon** | PostgreSQL 16 | 1 GB storage per project, 100 CU-hours/month, 5 GB egress/month, 10 branches | Scales to zero after 5 min idle; instant wake-up (~500ms). |
| **Render** | Express API | 750 instance hours/month, ~512 MB RAM | Ephemeral filesystem (never store production audio on disk). Spins down after 15 min idle — `/health` + client "Waking up the server..." banner handles cold starts gracefully. |
| **Cloudflare R2** | Audio & Covers | 10 GB-month Standard storage, 1M Class A ops/mo, 10M Class B ops/mo, **\$0 egress** | Supports S3 presigned `PUT` URLs & HTTP `Range` streaming natively. |
| **Vercel Hobby** | Vite Web App | 100 GB Fast Data Transfer/mo, 100 deployments/day | `web/vercel.json` handles SPA client-side routing rewrites. |

Alternative S3-compatible storage options (identical `STORAGE_PROVIDER=s3` env vars):
- **Backblaze B2:** 10 GB free storage + S3-compatible endpoint (`https://s3.<region>.backblazeb2.com`).
- **Supabase Storage:** 1 GB free storage + S3 protocol compatibility.

---

## Step 1: Provision PostgreSQL on Neon

1. Create a free project at [neon.tech](https://neon.tech) and select PostgreSQL 16.
2. In Neon's **Connect** dialog, copy the **Direct (non-pooled)** PostgreSQL connection string (`DATABASE_URL`, ensuring `?sslmode=require` is included). Using the direct connection string avoids PgBouncer advisory-lock issues during `prisma migrate deploy` while still handling all connections from a single Render web service cleanly.
3. Run the production schema migration from your local machine (optional — Render's Docker entrypoint also runs `prisma migrate deploy` automatically on every boot):

```bash
DATABASE_URL="postgresql://<user>:<pass>@<neon-host>/neondb?sslmode=require" \
  npm run prisma:deploy -w server
```

4. (Optional) Seed the demo account and royalty-free CC0 sample tracks:

```bash
DATABASE_URL="postgresql://<user>:<pass>@<neon-host>/neondb?sslmode=require" \
  PUBLIC_API_URL="https://<your-render-service>.onrender.com" \
  npm run db:seed -w server
```

---

## Step 2: One-Time Legacy MongoDB-to-PostgreSQL Migration

If you have existing songs in your original MongoDB database, migrate them safely without deleting or modifying any MongoDB records:

```bash
MONGO_URI="mongodb+srv://<mongo-user>:<mongo-pass>@<cluster>/music" \
DATABASE_URL="postgresql://<user>:<pass>@<neon-host>/neondb?sslmode=require" \
DEMO_USER_EMAIL="demo@musicmanager.local" \
DEMO_PASSWORD="DemoMusic123!" \
  npm run db:migrate-mongo -w server
```

What the migration script does (idempotently):
1. Creates or looks up the seeded demo user in PostgreSQL.
2. Reads documents from the legacy `songs` collection (read-only).
3. Creates normalized `albums` rows from legacy `album` strings.
4. Maps legacy `genre` values to the shared `Flavour` enum (unknown genres become `new_music`).
5. Skips tracks that already exist for the demo user and prints a migration summary.

---

## Step 3: Configure Object Storage (Cloudflare R2)

1. In the Cloudflare dashboard, open **R2 Object Storage** and create a bucket (e.g. `musicmanager-media`).
2. Under **Settings → Public Access**, enable a custom domain or `r2.dev` public URL (this becomes `S3_PUBLIC_BASE_URL`).
3. Under **Settings → CORS Policy**, allow direct browser `PUT` uploads and `GET`/`HEAD` Range playback from your Vercel origin:

```json
[
  {
    "AllowedOrigins": [
      "https://your-musicmanager-web.vercel.app",
      "http://localhost:5173"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type", "Range"],
    "ExposeHeaders": ["ETag", "Content-Range", "Accept-Ranges", "Content-Length"],
    "MaxAgeSeconds": 3600
  }
]
```

4. Create an R2 API Token with **Object Read & Write** permissions scoped to `musicmanager-media`. Record `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and your account endpoint `https://<account-id>.r2.cloudflarestorage.com`.

---

## Step 4: Deploy the API on Render

1. Create a new **Web Service** on [render.com](https://render.com) connected to your GitHub repo.
2. Choose **Docker** runtime:
   - **Dockerfile Path:** `./server/Dockerfile`
   - **Docker Build Context:** `.` (repository root so workspace packages build cleanly)
3. Configure **Health Check Path:** `/health`
4. Set environment variables in Render Dashboard:

```env
NODE_ENV=production
PORT=5000
DB_PROVIDER=postgres
DATABASE_URL=postgresql://<user>:<pass>@<neon-host>/neondb?sslmode=require
PUBLIC_API_URL=https://<your-render-service>.onrender.com
CORS_ORIGINS=https://<your-vercel-app>.vercel.app
JWT_ACCESS_SECRET=<64-char-random-hex>
JWT_REFRESH_SECRET=<different-64-char-random-hex>
STORAGE_PROVIDER=s3
S3_ENDPOINT=https://<cloudflare-account-id>.r2.cloudflarestorage.com
S3_REGION=auto
S3_BUCKET=musicmanager-media
S3_ACCESS_KEY_ID=<r2-access-key>
S3_SECRET_ACCESS_KEY=<r2-secret-key>
S3_PUBLIC_BASE_URL=https://<public-r2-domain>
```

> Generate strong secrets locally with `openssl rand -hex 32`. Never commit secrets or `.env` files.

The Dockerfile entrypoint automatically runs `npx prisma migrate deploy` before starting `node dist/src/index.js`.

---

## Step 5: Deploy the Web App on Vercel

1. Import the repository at [vercel.com](https://vercel.com).
2. Configure build settings:
   - **Root Directory:** `web`
   - **Install Command:** `npm install --prefix ..`
   - **Build Command:** `npm run shared:build --prefix .. && npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable in Vercel Dashboard:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com`
4. Deploy, then add your final Vercel URL (`https://<your-app>.vercel.app`) to `CORS_ORIGINS` on Render and to R2's CORS policy.

---

## Step 6: Run & Build the React Native Mobile App (Expo SDK 54 + EAS Preview APK)

`/mobile` targets **Expo SDK 54** (React Native `0.81.5`, Android 15 & 16 compatible) using **`expo-audio`** for native background playback and lock-screen controls, so it runs directly in **Expo Go SDK 54** over Wi-Fi as well as in standalone **EAS APK / production builds**.

1. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Configure `EXPO_PUBLIC_API_URL` per environment in **EAS Environment Variables** (never hardcoded in `eas.json` or source files):
   ```bash
   cd mobile
   eas env:create --name EXPO_PUBLIC_API_URL --value "https://<your-render-service>.onrender.com" --environment preview --visibility plaintext
   eas env:create --name EXPO_PUBLIC_API_URL --value "https://<your-render-service>.onrender.com" --environment production --visibility plaintext
   ```
   *(Alternatively, set `EXPO_PUBLIC_API_URL` in the Expo Dashboard under **Project → Environment variables** for both `preview` and `production`.)*
3. Build an installable Android preview APK:
   ```bash
   cd mobile
   eas build --platform android --profile preview
   ```
4. For local development in **Expo Go SDK 54**, put your LAN IP in `mobile/.env` (gitignored, copied from `mobile/.env.example`):
   ```env
   EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000
   ```
   Then run:
   ```bash
   REACT_NATIVE_PACKAGER_HOSTNAME="<YOUR_LAN_IP>" npm run mobile:start:go
   ```

Never commit Android `.keystore`/`.jks` files or iOS `.p12`/`.mobileprovision` credentials to git (already excluded in `.gitignore`).
