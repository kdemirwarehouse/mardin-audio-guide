// Cache tags for the places data layer. Admin writes (T12: publish/unpublish/edit) and machine translations (T13: the
// English text is written after the Turkish publish) invalidate `PLACES_TAG` and `placeTag(slug)` via
// src/server/admin/cache.ts, so changes show up immediately instead of after the `cacheLife` window.

export const PLACES_TAG = "places";

export function placeTag(slug: string): string {
  return `place:${slug}`;
}
