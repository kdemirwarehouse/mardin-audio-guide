// Result type shared by every admin service function (ADR-017). Services never throw for expected problems
// (validation, forbidden transition, missing source): they return a failure, and the caller decides how to show it
// (form message in a server action, HTTP status in an API route).

export type AdminErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "NO_SOURCES"
  | "INCOMPLETE_TEXT"
  | "SLUG_TAKEN"
  | "SLUG_LOCKED"
  | "LAST_SOURCE_OF_PUBLISHED"
  | "CONFLICT"
  | "AUDIO_FAILED" // TTS provider or audio storage problem (T15a)
  | "COVER_FAILED"; // cover photo storage or database problem (T26)

export interface AdminFailure {
  ok: false;
  code: AdminErrorCode;
  /** Human-readable, Turkish (the admin UI is Turkish). */
  message: string;
  /** Per-field messages for VALIDATION, keyed by form field name. */
  fieldErrors?: Record<string, string>;
}

export type AdminResult<T> = { ok: true; value: T } | AdminFailure;

export function ok<T>(value: T): AdminResult<T> {
  return { ok: true, value };
}

export function fail(code: AdminErrorCode, message: string, fieldErrors?: Record<string, string>): AdminFailure {
  return fieldErrors ? { ok: false, code, message, fieldErrors } : { ok: false, code, message };
}

/** HTTP status for an API response: bad input 400, unknown id 404, every "not allowed in this state" 409. */
export function httpStatusFor(code: AdminErrorCode): number {
  if (code === "VALIDATION") return 400;
  if (code === "NOT_FOUND") return 404;
  return 409;
}
