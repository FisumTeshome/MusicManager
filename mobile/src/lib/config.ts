/**
 * Single source of truth for the mobile app's API base URL.
 *
 * - Local dev: Expo automatically reads EXPO_PUBLIC_API_URL from `mobile/.env`
 *   (use your computer's LAN IP, e.g. http://192.168.1.23:5000, so physical phones can reach it).
 * - Preview / Production builds (EAS): set EXPO_PUBLIC_API_URL via EAS Environment Variables
 *   (`eas env:create`) or `mobile/.env.production` so released builds talk to your deployed API.
 */
const rawApiUrl = (process.env.EXPO_PUBLIC_API_URL ?? "").trim();

const isDevOrTest =
  (typeof __DEV__ !== "undefined" && __DEV__) || process.env.NODE_ENV === "test";

if (!rawApiUrl && !isDevOrTest) {
  throw new Error(
    "Missing EXPO_PUBLIC_API_URL environment variable for production build. Set EXPO_PUBLIC_API_URL in EAS Environment Variables or mobile/.env.production.",
  );
}

export const MOBILE_API_URL = (rawApiUrl || "http://localhost:5000").replace(/\/$/, "");
