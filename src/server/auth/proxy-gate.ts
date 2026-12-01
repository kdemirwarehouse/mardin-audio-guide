// First filter for /admin/* and /api/admin/*, called from src/proxy.ts (ADR-016). It saves a render for people who
// are obviously not allowed in and gives page visitors a sign-in redirect. It is NOT the real lock: every admin page,
// server action and API route still calls requireAdmin() / withAdmin() itself.
import { NextResponse, type NextMiddleware } from "next/server";
import { FORBIDDEN_PATH, LOGIN_PATH, auth } from "@/lib/auth";
import { checkAdmin } from "./check";

const noStore = { "Cache-Control": "private, no-store" };

// `auth(fn)` is typed as a route-handler wrapper, but it returns the same `(request, context) => Response` function
// Auth.js documents for `export default auth(...)` in a proxy/middleware file, so it is typed as one here.
export const adminGate = auth((request) => {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname === "/api/admin" || pathname.startsWith("/api/admin/");

  // The forbidden page is public on purpose (an unlisted GitHub user never gets a session) but always answers 403.
  if (pathname === FORBIDDEN_PATH) {
    return NextResponse.rewrite(new URL(FORBIDDEN_PATH, request.url), { status: 403, headers: noStore });
  }

  const result = checkAdmin(request.auth, process.env.ADMIN_EMAILS);

  if (pathname === LOGIN_PATH) {
    // Already signed in as an admin: nothing to do on the login page.
    return result.status === "ok" ? NextResponse.redirect(new URL("/admin", request.url)) : NextResponse.next();
  }

  if (result.status === "ok") return NextResponse.next();

  if (isApi) {
    const forbidden = result.status === "forbidden";
    return NextResponse.json(
      { error: forbidden ? "forbidden" : "unauthenticated" },
      { status: forbidden ? 403 : 401, headers: noStore },
    );
  }

  if (result.status === "forbidden") {
    return NextResponse.rewrite(new URL(FORBIDDEN_PATH, request.url), { status: 403, headers: noStore });
  }

  const login = new URL(LOGIN_PATH, request.url);
  login.searchParams.set("callbackUrl", `${pathname}${search}`);
  return NextResponse.redirect(login);
}) as unknown as NextMiddleware;
