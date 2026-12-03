import type { ApiError, Pagination } from "./types.js";

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken?: () => string | null;
  onUnauthorized?: () => Promise<boolean>;
}

export class MusicManagerApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string[] | undefined> | undefined;

  constructor(error: ApiError) {
    super(error.message);
    this.name = "MusicManagerApiError";
    this.status = error.status;
    this.code = error.code;
    this.fields = error.fields;
  }
}

export function createApiClient(options: ApiClientOptions) {
  const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const token = options.getAccessToken?.() ?? null;
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const doFetch = () => fetch(`${options.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    let response = await doFetch();
    if (response.status === 401 && options.onUnauthorized) {
      const refreshed = await options.onUnauthorized();
      if (refreshed) {
        const retryToken = options.getAccessToken?.() ?? null;
        if (retryToken) headers.set("Authorization", `Bearer ${retryToken}`);
        response = await doFetch();
      }
    }

    const text = await response.text();
    const body = text ? JSON.parse(text) as T | ApiError : undefined;
    if (!response.ok) {
      const error = body as ApiError;
      const apiError: ApiError = {
        status: response.status,
        code: error.code ?? "UNKNOWN_ERROR",
        message: error.message ?? "Request failed",
      };
      if (error.fields) apiError.fields = error.fields;
      throw new MusicManagerApiError(apiError);
    }

    return body as T;
  };

  const mutationInit = (body: unknown): RequestInit => {
    const init: RequestInit = {};
    if (body !== undefined) init.body = JSON.stringify(body);
    return init;
  };

  return {
    get: <T>(path: string) => request<T>(path),
    post: <T>(path: string, body?: unknown) => request<T>(path, {
      method: "POST",
      ...mutationInit(body),
    }),
    put: <T>(path: string, body?: unknown) => request<T>(path, {
      method: "PUT",
      ...mutationInit(body),
    }),
    patch: <T>(path: string, body?: unknown) => request<T>(path, {
      method: "PATCH",
      ...mutationInit(body),
    }),
    delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
    paginated: <T>(path: string) => request<Pagination<T>>(path),
  };
}
