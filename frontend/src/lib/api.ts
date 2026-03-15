/** Centralized API client. */

const LOCAL_TOKEN_KEY = "promptarena_token";

function getApiBase(): string {
  if (typeof window !== "undefined") {
    const envUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!envUrl) {
      return `${window.location.protocol}//${window.location.hostname}:8000`;
    }
    return envUrl;
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem(LOCAL_TOKEN_KEY);
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const headers = getAuthHeaders();
  const optHeaders = options?.headers as Record<string, string> | undefined;
  if (optHeaders) {
    Object.assign(headers, optHeaders);
  }
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const body = err as { detail?: string; error?: string };
    throw new Error(
      body.detail ?? body.error ?? `HTTP ${res.status}`
    );
  }
  return res.json() as Promise<T>;
}

/** Use when catching api errors to show a clearer message for network failures. */
export function getApiErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.message === "Failed to fetch") {
      return "Could not reach the server. Check that the backend is running and, if you opened the app via an IP (e.g. 192.168.0.103:3000), that the backend is reachable on the same host at port 8000.";
    }
    return err.message;
  }
  return "Something went wrong.";
}

/** Upload avatar image; returns updated profile. Do not set Content-Type so browser sends multipart/form-data. */
export async function uploadAvatar(file: File): Promise<{ avatar_url: string; [k: string]: unknown }> {
  const base = getApiBase();
  const token = typeof window !== "undefined" ? localStorage.getItem("promptarena_token") : null;
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${base}/api/user/me/avatar`, {
    method: "POST",
    headers,
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const body = err as { detail?: string };
    throw new Error(body.detail ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      ...(body !== undefined && { body: JSON.stringify(body) }),
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PATCH",
      ...(body !== undefined && { body: JSON.stringify(body) }),
    }),
};
