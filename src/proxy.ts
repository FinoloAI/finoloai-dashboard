import { NextResponse, type NextRequest } from "next/server";

// Optimistic routing only: the API validates the session on every request.
const SESSION_COOKIE = "finolo_session";
const PROTECTED = ["/dashboard", "/screener", "/lab", "/settings"];
const AUTH_PAGES = ["/login", "/signup"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (!hasSession && PROTECTED.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (hasSession && AUTH_PAGES.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/screener/:path*", "/lab/:path*", "/settings/:path*", "/login", "/signup"],
};
