import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/shared/auth/constants";

const PUBLIC_PATHS = ["/login", "/signup"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    // Link prefetches from the sign-in page can still be in flight after
    // signing in. Redirecting them sends the router a page it can't use (404),
    // so only full page loads are redirected. Next hides its own router
    // headers from the proxy, so the browser's fetch metadata decides.
    const dest = request.headers.get("sec-fetch-dest");
    const pageLoad = dest === null || dest === "document";
    return signedIn && pageLoad ? NextResponse.redirect(new URL("/home", request.url)) : NextResponse.next();
  }
  if (!signedIn) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the API routes, Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|logo.svg|.*\\.(?:png|svg|jpg|ico)$).*)"],
};
