// Pure helpers for the admin email allowlist (ADR-010, ADR-016). No imports, so they are trivial to unit test.

/** Lowercase + trim. Email comparison is case-insensitive in practice, so we compare the normalized form only. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Parses the ADMIN_EMAILS value ("a@x.com, B@x.com") into a list of normalized emails.
 * Commas, semicolons and whitespace all separate entries; empty entries are dropped.
 * A missing or empty value gives an empty list, which means nobody is admin (fail closed).
 */
export function parseAllowlist(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map(normalizeEmail)
    .filter((entry) => entry.length > 0);
}

/** Exact match only: no substring, domain or prefix matching. */
export function isAllowedEmail(email: string | null | undefined, allowlist: readonly string[]): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  if (normalized.length === 0) return false;
  return allowlist.includes(normalized);
}

export type EmailCandidate = { email: string; verified: boolean };

/**
 * From the emails GitHub reports for an account, returns the first one that is both verified by GitHub
 * and on the allowlist (normalized), or null. Unverified emails never count: anyone can type any address
 * into an unverified field, so only a verified one proves the account owner controls it.
 */
export function pickAdminEmail(candidates: readonly EmailCandidate[], allowlist: readonly string[]): string | null {
  for (const candidate of candidates) {
    if (candidate.verified && isAllowedEmail(candidate.email, allowlist)) {
      return normalizeEmail(candidate.email);
    }
  }
  return null;
}
