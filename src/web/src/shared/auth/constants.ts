export const SESSION_COOKIE = "fustat_session";
export const USER_COOKIE = "fustat_user";

/** Server-side URL of the orchestration service. The browser never calls it directly. */
export function backendUrl(): string {
  return (process.env.ORCHESTRATOR_API_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");
}
