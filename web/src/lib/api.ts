import { createApiClient } from "@music-manager/shared";

let currentAccessToken: string | null = null;
let refreshHandler: (() => Promise<boolean>) | null = null;
let slowChangeHandler: ((isSlow: boolean) => void) | null = null;

export function setApiAccessToken(token: string | null): void {
  currentAccessToken = token;
}

export function setApiRefreshHandler(handler: (() => Promise<boolean>) | null): void {
  refreshHandler = handler;
}

export function setApiSlowRequestHandler(handler: ((isSlow: boolean) => void) | null): void {
  slowChangeHandler = handler;
}

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

export const api = createApiClient({
  baseUrl: API_BASE_URL,
  credentials: "include",
  clientType: "web",
  getAccessToken: () => currentAccessToken,
  onUnauthorized: async () => {
    if (!refreshHandler) return false;
    return refreshHandler();
  },
  onSlowRequestChange: (slow) => {
    slowChangeHandler?.(slow);
  },
  slowRequestThresholdMs: 2500,
});
