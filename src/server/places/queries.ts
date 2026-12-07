"use cache";

// Read-only places data layer (ROADMAP T3). Returns PUBLISHED content only (AGENTS.md §8).
//
// Everything here is cached (`'use cache'`) so pages can be prerendered and served statically; the cache is
// invalidated on demand through the tags in ./cache-tags.ts (T12) and refreshes at least hourly as a fallback.
// A "use cache" module may only export async functions — shared helpers live in ./internal.ts.
import { cacheLife, cacheTag } from "next/cache";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { ContentStatus } from "@/generated/prisma/enums";
import { PLACES_TAG, placeTag } from "./cache-tags";
import {
  getDbOrNull,
  isPubliclyVisible,
  placeTranslationInclude,
  publishedWhere,
  toDetail,
  toSummary,
} from "./internal";
import { toManifestEntry } from "./manifest";
import type { OfflineManifestEntryDTO, PlaceDetailDTO, PlacePublicationDTO, PlaceSummaryDTO } from "./types";

/** All published places in `locale`, sorted by title. Unknown locale or no database => `[]`. */
export async function getPublishedPlaces(locale: string): Promise<PlaceSummaryDTO[]> {
  cacheLife("hours");
  cacheTag(PLACES_TAG);

  if (!isLocale(locale)) return [];
  const db = getDbOrNull();
  if (!db) return [];

  const rows = await db.placeTranslation.findMany({
    where: publishedWhere(locale),
    include: placeTranslationInclude,
    orderBy: { title: "asc" },
  });

  return rows.filter(isPubliclyVisible).map((row) => toSummary(row, locale));
}

/**
 * One published place in `locale`, or `null` (=> the page should call `notFound()`).
 * There is deliberately no silent language fallback: a missing translation is a 404, not text in another language.
 */
export async function getPlaceBySlug(slug: string, locale: string): Promise<PlaceDetailDTO | null> {
  cacheLife("hours");
  cacheTag(PLACES_TAG, placeTag(slug));

  if (!isLocale(locale)) return null;
  const db = getDbOrNull();
  if (!db) return null;

  const row = await db.placeTranslation.findFirst({
    where: { ...publishedWhere(locale), place: { slug, sources: { some: {} } } },
    include: placeTranslationInclude,
  });

  if (!row || !isPubliclyVisible(row)) return null;
  return toDetail(row, locale);
}

/**
 * Locales in which a place is publicly visible, e.g. `["tr", "en"]`. Unknown or unpublished slug => `[]`.
 * Used by the QR route (/p/{slug}) to choose a language the place really exists in.
 */
export async function getPublishedLocales(slug: string): Promise<Locale[]> {
  cacheLife("hours");
  cacheTag(PLACES_TAG, placeTag(slug));

  const db = getDbOrNull();
  if (!db) return [];

  const rows = await db.placeTranslation.findMany({
    where: { status: ContentStatus.PUBLISHED, place: { slug, sources: { some: {} } } },
    include: placeTranslationInclude,
  });

  return rows
    .filter(isPubliclyVisible)
    .map((row) => row.locale)
    .filter(isLocale);
}

/**
 * Every publicly visible place in every locale, for "save offline" (T18). The list is empty when there is no database;
 * the device treats an empty manifest as "unknown", never as "delete everything" (`planRefresh`).
 */
export async function getOfflineManifest(): Promise<OfflineManifestEntryDTO[]> {
  cacheLife("hours");
  cacheTag(PLACES_TAG);

  const db = getDbOrNull();
  if (!db) return [];

  const rows = await db.placeTranslation.findMany({
    where: { status: ContentStatus.PUBLISHED, place: { sources: { some: {} } } },
    include: placeTranslationInclude,
    orderBy: [{ locale: "asc" }, { title: "asc" }],
  });

  return rows
    .filter((row) => isPubliclyVisible(row) && isLocale(row.locale))
    .map((row) => toManifestEntry(toDetail(row, row.locale as Locale)));
}

/** Every publicly visible place with the locales it is published in. Feeds the sitemap. No database => `[]`. */
export async function getPublishedPlaceIndex(): Promise<PlacePublicationDTO[]> {
  cacheLife("hours");
  cacheTag(PLACES_TAG);

  const db = getDbOrNull();
  if (!db) return [];

  const rows = await db.placeTranslation.findMany({
    where: { status: ContentStatus.PUBLISHED, place: { sources: { some: {} } } },
    include: placeTranslationInclude,
    orderBy: { place: { slug: "asc" } },
  });

  const bySlug = new Map<string, PlacePublicationDTO>();
  for (const row of rows) {
    if (!isPubliclyVisible(row) || !isLocale(row.locale)) continue;
    const modified = (row.publishedAt ?? row.updatedAt).toISOString();
    const entry = bySlug.get(row.place.slug);
    if (!entry) {
      bySlug.set(row.place.slug, { slug: row.place.slug, locales: [row.locale], lastModified: modified });
    } else {
      entry.locales.push(row.locale);
      if (modified > entry.lastModified) entry.lastModified = modified;
    }
  }
  return [...bySlug.values()];
}
