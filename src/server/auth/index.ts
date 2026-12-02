// Admin authorization entry point (ADR-010, ADR-016). Everything that needs "admin only" imports from here:
//   pages and server actions -> `await requireAdmin()`
//   /api/admin/* handlers    -> `export const GET = withAdmin(async (request, { admin }) => ...)`
// This is the real security check; `src/proxy.ts` is only a fast first filter.
import { redirect } from "next/navigation";
import { FORBIDDEN_PATH, LOGIN_PATH, auth } from "@/lib/auth";
import { checkAdmin, type AdminCheck, type AdminUser } from "./check";
import { createWithAdmin } from "./with-admin";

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

/** For route handlers: API clients need status codes (401 / 403), not redirects. See ./with-admin.ts. */
export const withAdmin = createWithAdmin(getAdmin);
