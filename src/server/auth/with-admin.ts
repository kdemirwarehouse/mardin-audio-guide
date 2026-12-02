// The route-handler adapter over the admin decision (ADR-016). It takes `getAdmin` as a parameter instead of importing
// Auth.js, so tests can run it with a fake session and no auth keys. Relative imports on purpose (no Vitest alias config).
import { NextResponse, type NextRequest } from "next/server";
import type { AdminCheck, AdminUser } from "./check";

export type AdminHandler<Context> = (
  request: NextRequest,
  context: Context & { admin: AdminUser },
) => Response | Promise<Response>;

/** For route handlers: API clients need status codes (401 / 403), not redirects. */
export function createWithAdmin(getAdmin: () => Promise<AdminCheck>) {
  return function withAdmin<Context = unknown>(handler: AdminHandler<Context>) {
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
  };
}
