import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "medqr_session";

export function middleware(request: NextRequest) {
  const hasSessionCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value
  );
  const pathname = request.nextUrl.pathname;
  const requiresAuth =
    pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

  if (requiresAuth && !hasSessionCookie) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
