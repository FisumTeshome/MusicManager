/**
 * Single source of truth for the web app's API base URL.
 *
 * - Local dev: reads VITE_API_URL from `web/.env` (defaults to http://localhost:5000 in dev/test).
 * - Production build (Vercel / static host): MUST set VITE_API_URL via environment variables
 *   or `web/.env.production` so deployed users never hit localhost.
 */
const rawApiUrl = (import.meta.env.VITE_API_URL ?? "").trim();

if (!rawApiUrl && import.meta.env.PROD && import.meta.env.MODE !== "test") {
  throw new Error(
    "Missing VITE_API_URL environment variable for production build. Set VITE_API_URL in your hosting dashboard (e.g. Vercel) or web/.env.production.",
  );
}

export const API_BASE_URL = (rawApiUrl || "http://localhost:5000").replace(/\/$/, "");
