// The QR CLI runs outside Next's request context and reads the database on every invocation.
// Its tsconfig maps Next's cache annotations here so the shared places queries run unchanged.
export function cacheLife(): void {
  // Next manages cache lifetimes only in the app.
}

export function cacheTag(): void {
  // Standalone queries do not have cache entries to tag.
}
