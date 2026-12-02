// Cache invalidation after admin writes (ADR-013, ADR-017). Public pages are cached by tag; without this a publish or
// unpublish would show up only after the hourly `cacheLife` refresh.
import { revalidateTag, updateTag } from "next/cache";
import { PLACES_TAG, placeTag } from "../places/cache-tags";

/** `places` (lists, sitemap) plus `place:{slug}` for each given slug (detail page, QR route). */
export function tagsForSlugs(slugs: Iterable<string>): string[] {
  return [PLACES_TAG, ...new Set([...slugs].map(placeTag))];
}

/**
 * Inside a Server Action: `updateTag` expires the data at once, so the next visit - including the admin's own
 * redirect - reads fresh data (read-your-own-writes). Only Server Actions may call it.
 */
export function invalidateAfterAction(slugs: Iterable<string>): void {
  for (const tag of tagsForSlugs(slugs)) updateTag(tag);
}

/** Inside a Route Handler, where `updateTag` is not allowed: `{ expire: 0 }` also means "no stale copy is served". */
export function invalidateAfterRoute(slugs: Iterable<string>): void {
  for (const tag of tagsForSlugs(slugs)) revalidateTag(tag, { expire: 0 });
}
