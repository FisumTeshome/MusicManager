import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import { createApiClient } from "@music-manager/shared";

export const REFRESH_TOKEN_STORE_KEY = "mm_refresh_token_v1";

let currentAccessToken: string | null = null;
let refreshHandler: (() => Promise<boolean>) | null = null;
let slowChangeHandler: ((slow: boolean) => void) | null = null;

export function setMobileAccessToken(token: string | null): void {
  currentAccessToken = token;
}

export function setMobileRefreshHandler(handler: (() => Promise<boolean>) | null): void {
  refreshHandler = handler;
}

export function setMobileSlowRequestHandler(handler: ((slow: boolean) => void) | null): void {
  slowChangeHandler = handler;
}

export async function getStoredRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_STORE_KEY);
  } catch {
    return null;
  }
}

export async function saveStoredRefreshToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_STORE_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_STORE_KEY);
    }
  } catch {
    // Ignore secure store errors in non-native environments
  }
}

export const MOBILE_API_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

export const mobileApi = createApiClient({
  baseUrl: MOBILE_API_URL,
  credentials: "omit",
  clientType: "mobile",
  getAccessToken: () => currentAccessToken,
  onUnauthorized: async () => {
    if (!refreshHandler) return false;
    return refreshHandler();
  },
  onSlowRequestChange: (slow) => slowChangeHandler?.(slow),
  slowRequestThresholdMs: 2500,
});

export async function uploadUriWithProgress(
  uploadUrl: string,
  fileUri: string,
  headers: Record<string, string>,
  onProgress: (percent: number) => void,
): Promise<void> {
  const task = FileSystem.createUploadTask(
    uploadUrl,
    fileUri,
    {
      httpMethod: "PUT",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers,
    },
    (data) => {
      if (data.totalBytesExpectedToSend > 0) {
        onProgress(Math.round((data.totalBytesSent / data.totalBytesExpectedToSend) * 100));
      }
    },
  );

  const result = await task.uploadAsync();
  if (!result || result.status < 200 || result.status >= 300) {
    throw new Error(`Upload failed (${result?.status ?? "unknown"})`);
  }
  onProgress(100);
}
