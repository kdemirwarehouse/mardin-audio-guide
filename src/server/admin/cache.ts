// Cache invalidation after admin writes (ADR-013, ADR-017). Public pages are cached by tag; without this a publish or
// unpublish would show up only after the hourly `cacheLife` refresh.
import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { PLACES_TAG, placeTag } from "../places/cache-tags";

/** `places` (lists, sitemap) plus `place:{slug}` for each given slug (detail page, QR route). */
export function tagsForSlugs(slugs: Iterable<string>): string[] {
  return [PLACES_TAG, ...new Set([...slugs].map(placeTag))];
}

/**
 * The sitemap is a prerendered route of its own (`/sitemap.xml`). Its data carries the `places` tag, but the page output is
 * stored separately, and a published or withdrawn place must show there at once (T28). Expiring the path as well makes
 * that explicit instead of depending on how tags reach a metadata route.
 */
export const SITEMAP_PATH = "/sitemap.xml";

/**
 * Inside a Server Action: `updateTag` expires the data at once, so the next visit - including the admin's own
 * redirect - reads fresh data (read-your-own-writes). Only Server Actions may call it.
 */
export function invalidateAfterAction(slugs: Iterable<string>): void {
  for (const tag of tagsForSlugs(slugs)) updateTag(tag);
  revalidatePath(SITEMAP_PATH);
}

/** Inside a Route Handler, where `updateTag` is not allowed: `{ expire: 0 }` also means "no stale copy is served". */
export function invalidateAfterRoute(slugs: Iterable<string>): void {
  for (const tag of tagsForSlugs(slugs)) revalidateTag(tag, { expire: 0 });
  revalidatePath(SITEMAP_PATH);
}
