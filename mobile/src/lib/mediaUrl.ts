import { MOBILE_API_URL } from "./config";

/**
 * Rewrites localhost / 127.0.0.1 media URLs (e.g. from local seed runs) and relative
 * `/api/...` paths to the configured EXPO_PUBLIC_API_URL so phones can stream audio & covers.
 */
export function resolveMobileMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url)) {
    return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, MOBILE_API_URL);
  }
  if (url.startsWith("/")) {
    return `${MOBILE_API_URL}${url}`;
  }
  return url;
}
