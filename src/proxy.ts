import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { LOCALE_COOKIE, defaultLocale, isLocale } from "@/lib/i18n/config";
import { pickLocale } from "@/lib/i18n/negotiate";

/**
 * Two jobs, one file (Next.js 16 allows a single proxy):
 *  1. /admin/* and /api/admin/*: a fast sign-in / 401 / 403 filter (ADR-016). The real check is server-side.
 *  2. Locale routing (ADR-006): a public path without a locale prefix is redirected to /{locale}/... using, in order:
 *     NEXT_LOCALE cookie, Accept-Language header, default (tr).
 * /api/auth/* (Auth.js), the other API routes, the QR route, Next internals and static files are excluded via `config.matcher`.
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname } = request.nextUrl;

  if (isAdminPath(pathname)) return runAdminGate(request, event);

  const firstSegment = pathname.split("/")[1];
  if (isLocale(firstSegment)) return NextResponse.next();

  const locale =
    pickLocale({
      cookie: request.cookies.get(LOCALE_COOKIE)?.value,
      acceptLanguage: request.headers.get("accept-language"),
    }) ?? defaultLocale;

  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

function isAdminPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/")
  );
}

async function runAdminGate(request: NextRequest, event: NextFetchEvent) {
  try {
    // Imported lazily so public pages never load Auth.js (and keep working with no auth keys at all).
    const { adminGate } = await import("@/server/auth/proxy-gate");
    return await adminGate(request, event);
  } catch {
    // Broken auth setup (e.g. missing AUTH_SECRET): fail closed, never let the request through.
    const { pathname } = request.nextUrl;
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "unauthenticated" },
        { status: 401, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    // The login page must stay reachable, otherwise this redirect would loop. It explains the problem itself.
    if (pathname === "/admin/login") return NextResponse.next();
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
}

export const config = {
  // Locale routing skips: /api, /p/* (language-neutral QR route, T9), Next/Vercel internals, and files with an extension.
  // /admin/* is matched by the first pattern and /api/admin/* by the second; both are handled by the admin gate.
  matcher: ["/((?!api(?:/|$)|p/|_next|_vercel|.*\\..*).*)", "/api/admin/:path*"],
};
