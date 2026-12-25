import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { SESSION_COOKIE, USER_COOKIE, backendUrl } from "@/shared/auth/constants";

export const dynamic = "force-dynamic";

const FORWARDED_REQUEST_HEADERS = ["content-type", "accept", "last-event-id"];
const FORWARDED_RESPONSE_HEADERS = ["content-type", "content-location", "cache-control", "location"];

/**
 * Forwards /api/proxy/* to the orchestration service with the user's token, including
 * server-sent event streams from the chat API.
 */
async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) {
    return Response.json({ detail: "Not authenticated" }, { status: 401 });
  }

  // Keep the trailing slash: the service's collection routes end with one.
  const suffix = request.nextUrl.pathname.endsWith("/") ? "/" : "";
  const target = `${backendUrl()}/${path.map(encodeURIComponent).join("/")}${suffix}${request.nextUrl.search}`;

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const hasBody = !["GET", "HEAD"].includes(request.method);
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      // FastAPI redirects collection paths to a trailing slash; follow it server-side.
      redirect: "follow",
      signal: request.signal,
    });
  } catch {
    return Response.json({ detail: "The orchestration service is not reachable" }, { status: 502 });
  }

  // The session was ended elsewhere. Without this the sign-in page would send the browser straight back.
  if (upstream.status === 401) {
    jar.delete(SESSION_COOKIE);
    jar.delete(USER_COOKIE);
  }

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  if (upstream.headers.get("content-type")?.includes("text/event-stream")) {
    responseHeaders.set("Cache-Control", "no-cache, no-transform");
    responseHeaders.set("X-Accel-Buffering", "no");
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
