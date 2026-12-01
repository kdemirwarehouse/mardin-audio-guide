// Admin authorization entry point (ADR-010, ADR-016). Everything that needs "admin only" imports from here:
//   pages and server actions -> `await requireAdmin()`
//   /api/admin/* handlers    -> `export const GET = withAdmin(async (request, { admin }) => ...)`
// This is the real security check; `src/proxy.ts` is only a fast first filter.
import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { FORBIDDEN_PATH, LOGIN_PATH, auth } from "@/lib/auth";
import { checkAdmin, type AdminCheck, type AdminUser } from "./check";

export type { AdminCheck, AdminUser } from "./check";

/** Reads the session and decides. A broken or missing auth configuration counts as "not signed in" (fail closed). */
export async function getAdmin(): Promise<AdminCheck> {
  try {
    return checkAdmin(await auth(), process.env.ADMIN_EMAILS);
  } catch {
    return { status: "unauthenticated" };
  }
}

/** For pages and server actions: returns the admin, or redirects away. Never returns for a non-admin. */
export async function requireAdmin(): Promise<AdminUser> {
  const result = await getAdmin();
  if (result.status === "unauthenticated") redirect(LOGIN_PATH);
  if (result.status === "forbidden") redirect(FORBIDDEN_PATH);
  return result.admin;
}

type AdminHandler<Context> = (
  request: NextRequest,
  context: Context & { admin: AdminUser },
) => Response | Promise<Response>;

/** For route handlers: API clients need status codes (401 / 403), not redirects. */
export function withAdmin<Context = unknown>(handler: AdminHandler<Context>) {
  return async (request: NextRequest, context: Context): Promise<Response> => {
    const result = await getAdmin();
    if (result.status !== "ok") {
      const status = result.status === "forbidden" ? 403 : 401;
      return NextResponse.json(
        { error: status === 403 ? "forbidden" : "unauthenticated" },
        { status, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    return handler(request, { ...context, admin: result.admin });
  };
}
