const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");

/**
 * Rewrites localhost / 127.0.0.1 media URLs (e.g. from local seed runs) to the
 * configured EXPO_PUBLIC_API_URL so physical phones on LAN can stream audio & covers.
 */
export function resolveMobileMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url)) {
    return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, API_ORIGIN);
  }
  if (url.startsWith("/")) {
    return `${API_ORIGIN}${url}`;
  }
  return url;
}
