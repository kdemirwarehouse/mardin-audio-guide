// The login page gets a `callbackUrl` from the query string, which anyone can craft. Only paths inside /admin are
// accepted, so a sign-in link can never bounce an admin to another site (open redirect).
const DEFAULT_ADMIN_PATH = "/admin";

export function safeAdminRedirect(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_ADMIN_PATH;
  // "/admin", "/admin/...", "/admin?x=1" are fine. "//evil.io", "/\evil.io", "/administrator" and absolute URLs are not.
  if (!/^\/admin(?:[/?#]|$)/.test(value)) return DEFAULT_ADMIN_PATH;
  if (value.includes("\\") || value.includes("//")) return DEFAULT_ADMIN_PATH;
  // Never send a freshly signed-in user back to the login or forbidden pages.
  if (/^\/admin\/(?:login|forbidden)(?:[/?#]|$)/.test(value)) return DEFAULT_ADMIN_PATH;
  return value;
}
