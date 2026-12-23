import axios from "axios";

/** All API calls go through the web app's /api/proxy route, which adds the session token. */
export const API_BASE_URL = "/api/proxy";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 0,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== "undefined") {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?next=${next}`;
    }
    return Promise.reject(error);
  },
);

/** The error message the orchestration service sent, if any. */
export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Base URL for the LangGraph SDK client (the chat API). */
export function chatApiUrl(): string {
  const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
  return `${origin}${API_BASE_URL}/chat`;
}
