// Makes an error message safe to log or show (T15b, ADR-020 §8). Provider and storage errors often quote the URL they
// called or the token they were given; a log line must say WHAT failed without carrying a secret.

const PLACEHOLDER = "[redacted]";
const MAX_LENGTH = 300;

/** Env values that are secrets, or contain one (a connection string carries a password). */
const SECRET_ENV_KEYS = ["BLOB_READ_WRITE_TOKEN", "DATABASE_URL", "DIRECT_URL", "TTS_API_KEY", "TRANSLATION_API_KEY", "AUTH_SECRET", "AUTH_GITHUB_SECRET"] as const;

/** The values of the secret env variables that are set. Passed to `redactSecrets` so an exact copy is always masked. */
export function knownSecrets(env: Record<string, string | undefined> = process.env): string[] {
  return SECRET_ENV_KEYS.map((key) => env[key]?.trim() ?? "").filter((value) => value.length >= 6);
}

/**
 * Removes anything that looks like a secret, then collapses whitespace and shortens. Order matters: exact known
 * values first (they may be any shape), then URLs (they can contain a token in the path or password), then token shapes.
 */
export function redactSecrets(text: string, known: readonly string[] = knownSecrets()): string {
  let out = text;
  for (const secret of known) {
    if (secret.length >= 6) out = out.split(secret).join(PLACEHOLDER);
  }
  out = out
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)]+/gi, PLACEHOLDER) // https://..., postgres://user:pass@host/db
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, `Bearer ${PLACEHOLDER}`)
    .replace(/\bvercel_blob_rw_[A-Za-z0-9_-]+/g, PLACEHOLDER)
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, PLACEHOLDER)
    .replace(/\b[A-Za-z0-9._-]+(?:\.[A-Za-z0-9-]+)+:\d{2,5}\b/g, PLACEHOLDER) // host.name:5432
    .replace(/[A-Za-z0-9_+/=-]{32,}/g, PLACEHOLDER) // any long opaque string
    .replace(/\s+/g, " ")
    .trim();
  return out.length > MAX_LENGTH ? `${out.slice(0, MAX_LENGTH)}…` : out;
}

/** "Name: redacted message" for a thrown value; "unknown" when it is not an Error. Never the stack. */
export function describeError(error: unknown, known?: readonly string[]): string {
  if (!(error instanceof Error)) return "unknown";
  const message = redactSecrets(error.message, known);
  return message ? `${error.name}: ${message}` : error.name;
}
