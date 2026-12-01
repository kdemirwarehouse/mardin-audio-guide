// The one place that decides "is this session an admin?" (ADR-016). Pure: no Next.js, no Auth.js, no env access.
// Relative imports on purpose, so Vitest can load it without a path-alias config.
import { isAllowedEmail, parseAllowlist } from "../../lib/auth/allowlist";

export type AdminUser = { email: string; name: string | null };

export type AdminCheck =
  | { status: "ok"; admin: AdminUser }
  | { status: "unauthenticated" } // no usable session: send to sign-in / answer 401
  | { status: "forbidden" }; // signed in, but not on the allowlist: answer 403

/** The part of an Auth.js session this check needs. */
export type SessionLike = { user?: { email?: string | null; name?: string | null } | null } | null | undefined;

/**
 * Decides from a session and the raw ADMIN_EMAILS value. The allowlist is checked on every call, and the session
 * never carries an "isAdmin" flag, so removing an email from ADMIN_EMAILS revokes access even for a still-valid cookie.
 */
export function checkAdmin(session: SessionLike, allowlistRaw: string | null | undefined): AdminCheck {
  const email = session?.user?.email;
  if (!email || email.trim().length === 0) return { status: "unauthenticated" };
  if (!isAllowedEmail(email, parseAllowlist(allowlistRaw))) return { status: "forbidden" };
  return { status: "ok", admin: { email: email.trim().toLowerCase(), name: session?.user?.name ?? null } };
}
