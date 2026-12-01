// Auth.js setup (ADR-010, ADR-016). Admin-only: GitHub OAuth, stateless JWT session, no database adapter.
// AUTH_SECRET, AUTH_GITHUB_ID and AUTH_GITHUB_SECRET are read by Auth.js itself from the environment;
// nothing here reads or logs their values.
import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { parseAllowlist, pickAdminEmail, type EmailCandidate } from "./allowlist";

/** Where an authenticated-but-not-allowlisted GitHub user is sent. The proxy serves this page with status 403. */
export const FORBIDDEN_PATH = "/admin/forbidden";
export const LOGIN_PATH = "/admin/login";

/** One working day: a stolen session cookie stops working by itself after this. */
const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

/** True when the three variables Auth.js needs are present. Never returns or logs the values. */
export function isAuthConfigured(): boolean {
  return Boolean(process.env.AUTH_SECRET && process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET);
}

/** Lists the account's emails with GitHub's own `verified` flag (needs the `user:email` scope, which is the default). */
async function fetchGitHubEmails(accessToken: string): Promise<EmailCandidate[] | null> {
  try {
    const response = await fetch("https://api.github.com/user/emails", {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (!Array.isArray(data)) return null;
    return data.flatMap((entry): EmailCandidate[] =>
      entry && typeof entry.email === "string" ? [{ email: entry.email, verified: entry.verified === true }] : [],
    );
  } catch {
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub],
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
  pages: { signIn: LOGIN_PATH, error: LOGIN_PATH },
  callbacks: {
    // Runs once, at sign-in. Not-allowlisted users get no session at all (returning a path redirects there).
    async signIn({ user, account }) {
      const allowlist = parseAllowlist(process.env.ADMIN_EMAILS);
      if (allowlist.length === 0 || !account?.access_token) return FORBIDDEN_PATH;

      const emails = await fetchGitHubEmails(account.access_token);
      if (!emails) return `${LOGIN_PATH}?error=GitHubUnavailable`;

      const adminEmail = pickAdminEmail(emails, allowlist);
      if (!adminEmail) return FORBIDDEN_PATH;

      // This object becomes the session's user, so the session carries the verified allowlisted email,
      // even when it is not the GitHub account's primary one.
      user.email = adminEmail;
      return true;
    },
  },
});
