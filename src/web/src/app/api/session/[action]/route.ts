import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, USER_COOKIE, backendUrl } from "@/shared/auth/constants";

type Action = "login" | "signup" | "demo" | "logout";

/** Signs in against the orchestration service and keeps the token in an httpOnly cookie. */
export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  const jar = await cookies();

  if (action === "logout") {
    const token = jar.get(SESSION_COOKIE)?.value;
    if (token) {
      // Ends the session in the service, so a copy of the token stops working too.
      await fetch(`${backendUrl()}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }).catch(() => {});
    }
    jar.delete(SESSION_COOKIE);
    jar.delete(USER_COOKIE);
    return NextResponse.json({ ok: true });
  }
  if (!["login", "signup", "demo"].includes(action)) {
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }

  const body = action === "demo" ? "{}" : await request.text();
  let response: Response;
  try {
    response = await fetch(`${backendUrl()}/auth/${action as Action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "The orchestration service is not reachable" }, { status: 502 });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return NextResponse.json(data, { status: response.status });
  }

  const secure = process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false";
  const options = { httpOnly: true, sameSite: "lax" as const, secure, path: "/", maxAge: data.expires_in };
  jar.set(SESSION_COOKIE, data.access_token, options);
  // Readable copy of the public profile for the top bar; never the token.
  jar.set(USER_COOKIE, encodeURIComponent(JSON.stringify(data.user)), { ...options, httpOnly: false });
  return NextResponse.json({ user: data.user });
}
