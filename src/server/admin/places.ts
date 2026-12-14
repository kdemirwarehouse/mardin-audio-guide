// Reading and writing places and their canonical (Turkish) text for the admin (T12, ADR-017).
// Status is NOT written here (only status.ts does that) - with one exception: a new place starts as DRAFT.
import { ContentOrigin, ContentStatus, type PlaceCategory, type SourceType } from "../../generated/prisma/enums";
import { pointFromColumns } from "../../lib/street-view/row";
import type { StreetViewPoint } from "../../lib/street-view/types";
import { fail, ok, type AdminResult } from "./result";
import { isUniqueViolation, serializable, type Db } from "./tx";
import type { PlaceInput } from "./validation";

/** The language the admin writes in and humans verify (ADR-005). Matches `Place.canonicalLocale`'s default. */
export const CANONICAL_LOCALE = "tr";

// ---------- DTOs: plain values only, safe to hand to client components ----------

export interface AdminPlaceListItem {
  id: string;
  slug: string;
  category: PlaceCategory;
  /** Canonical title; null when the place has no canonical text yet. */
  title: string | null;
  status: ContentStatus | null;
  origin: ContentOrigin | null;
  sourceCount: number;
  /** True when the last machine translation of this place failed (T13): the admin should retry it. */
  translationFailed: boolean;
  /** ISO 8601 */
  updatedAt: string;
}

export interface AdminLinkedSource {
  sourceId: string;
  locator: string | null;
  note: string | null;
  source: {
    id: string;
    type: SourceType;
    title: string;
    author: string | null;
    publisher: string | null;
    year: number | null;
    url: string | null;
    notes: string | null;
  };
}

export interface AdminStatusEvent {
  id: string;
  fromStatus: ContentStatus;
  toStatus: ContentStatus;
  changedBy: string;
  /** ISO 8601 */
  createdAt: string;
}

export interface AdminPlaceDetail {
  id: string;
  slug: string;
  category: PlaceCategory;
  latitude: number | null;
  longitude: number | null;
  builtYearFrom: number | null;
  builtYearTo: number | null;
  canonicalLocale: string;
  /** The Street View point (T33); all six values null when the place has none. */
  streetView: StreetViewPoint;
  /** Null only if the canonical text row is missing (the importer and createPlace always make one). */
  translation: {
    id: string;
    title: string;
    summary: string | null;
    body: string;
    period: string | null;
    status: ContentStatus;
    origin: ContentOrigin;
    publishedAt: string | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
    updatedAt: string;
  } | null;
  sources: AdminLinkedSource[];
  /** Newest first. */
  events: AdminStatusEvent[];
}

// ---------- reads ----------

/** Every place, including the DRAFTs the importer created. Newest change first. A few dozen rows: filtered in code. */
export async function listPlaces(db: Db, filter: { status?: ContentStatus } = {}): Promise<AdminPlaceListItem[]> {
  const places = await db.place.findMany({
    include: {
      translations: { select: { locale: true, title: true, status: true, origin: true } },
      _count: { select: { sources: true } },
      translationJobs: { where: { status: "FAILED" }, select: { id: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const items = places.map((place): AdminPlaceListItem => {
    const canonical = place.translations.find((t) => t.locale === place.canonicalLocale) ?? null;
    return {
      id: place.id,
      slug: place.slug,
      category: place.category,
      title: canonical?.title ?? null,
      status: canonical?.status ?? null,
      origin: canonical?.origin ?? null,
      sourceCount: place._count.sources,
      // Only meaningful while the Turkish text is published: otherwise there is nothing to retry.
      translationFailed: canonical?.status === ContentStatus.PUBLISHED && place.translationJobs.length > 0,
      updatedAt: place.updatedAt.toISOString(),
    };
  });
  return filter.status ? items.filter((item) => item.status === filter.status) : items;
}

export async function getPlaceForAdmin(db: Db, id: string): Promise<AdminPlaceDetail | null> {
  const place = await db.place.findUnique({
    where: { id },
    include: {
      translations: { include: { statusEvents: { orderBy: { createdAt: "desc" } } } },
      sources: { include: { source: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!place) return null;

  const canonical = place.translations.find((t) => t.locale === place.canonicalLocale) ?? null;
  return {
    id: place.id,
    slug: place.slug,
    category: place.category,
    latitude: place.latitude === null ? null : Number(place.latitude),
    longitude: place.longitude === null ? null : Number(place.longitude),
    builtYearFrom: place.builtYearFrom,
    builtYearTo: place.builtYearTo,
    canonicalLocale: place.canonicalLocale,
    streetView: pointFromColumns(place),
    translation: canonical && {
      id: canonical.id,
      title: canonical.title,
      summary: canonical.summary,
      body: canonical.body,
      period: canonical.period,
      status: canonical.status,
      origin: canonical.origin,
      publishedAt: canonical.publishedAt?.toISOString() ?? null,
      reviewedBy: canonical.reviewedBy,
      reviewedAt: canonical.reviewedAt?.toISOString() ?? null,
      updatedAt: canonical.updatedAt.toISOString(),
    },
    sources: place.sources.map((link) => ({
      sourceId: link.sourceId,
      locator: link.locator,
      note: link.note,
      source: {
        id: link.source.id,
        type: link.source.type,
        title: link.source.title,
        author: link.source.author,
        publisher: link.source.publisher,
        year: link.source.year,
        url: link.source.url,
        notes: link.source.notes,
      },
    })),
    events: (canonical?.statusEvents ?? []).map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      changedBy: event.changedBy,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

// ---------- writes ----------

const SLUG_TAKEN = "Bu slug başka bir yapıda kullanılıyor.";

/** Creates a place with its canonical text as a DRAFT written by a human. It is never published from here. */
export async function createPlace(db: Db, input: PlaceInput): Promise<AdminResult<{ id: string; slug: string }>> {
  const { slug, category, latitude, longitude, builtYearFrom, builtYearTo, title, summary, body, period } = input;
  try {
    const place = await db.place.create({
      data: {
        slug,
        category,
        latitude,
        longitude,
        builtYearFrom,
        builtYearTo,
        canonicalLocale: CANONICAL_LOCALE,
        translations: {
          create: {
            locale: CANONICAL_LOCALE,
            title,
            summary,
            body,
            period,
            status: ContentStatus.DRAFT,
            origin: ContentOrigin.HUMAN,
          },
        },
      },
      select: { id: true, slug: true },
    });
    return ok(place);
  } catch (error) {
    if (isUniqueViolation(error)) return fail("SLUG_TAKEN", SLUG_TAKEN, { slug: SLUG_TAKEN });
    throw error;
  }
}

export interface PlaceUpdate {
  id: string;
  slug: string;
  /** The slug before this update, so the caller can invalidate its cache tag too. */
  previousSlug: string;
}

/**
 * Saves place data and canonical text.
 *  - The slug can change only until the first publication: printed QR codes point at /p/{slug} (ADR-008).
 *  - Editing PUBLISHED text keeps it published and re-stamps reviewedBy / reviewedAt with the person who saved it
 *    (owner decision, ADR-017): a typo fix must not take a building off the site, and the stamp stays truthful.
 *  - Status is never touched here.
 */
export async function updatePlace(
  db: Db,
  id: string,
  input: PlaceInput,
  admin: { email: string },
  now: Date = new Date(),
): Promise<AdminResult<PlaceUpdate>> {
  const { slug, category, latitude, longitude, builtYearFrom, builtYearTo, title, summary, body, period } = input;

  try {
    return await serializable(db, async (tx) => {
      const place = await tx.place.findUnique({ where: { id }, select: { slug: true, canonicalLocale: true } });
      if (!place) return fail("NOT_FOUND", "Yapı bulunamadı.");

      if (slug !== place.slug) {
        const publishedBefore = await tx.placeTranslation.count({
          where: { placeId: id, OR: [{ publishedAt: { not: null } }, { status: ContentStatus.PUBLISHED }] },
        });
        if (publishedBefore > 0) {
          const message = "Yayınlanmış bir yapının slug'ı değiştirilemez (basılı QR kodları bozulur).";
          return fail("SLUG_LOCKED", message, { slug: message });
        }
        if (await tx.place.findUnique({ where: { slug }, select: { id: true } })) {
          return fail("SLUG_TAKEN", SLUG_TAKEN, { slug: SLUG_TAKEN });
        }
      }

      await tx.place.update({
        where: { id },
        data: { slug, category, latitude, longitude, builtYearFrom, builtYearTo },
      });

      const text = { title, summary, body, period };
      const existing = await tx.placeTranslation.findUnique({
        where: { placeId_locale: { placeId: id, locale: place.canonicalLocale } },
        select: { id: true, status: true },
      });
      if (!existing) {
        await tx.placeTranslation.create({
          data: {
            placeId: id,
            locale: place.canonicalLocale,
            ...text,
            status: ContentStatus.DRAFT,
            origin: ContentOrigin.HUMAN,
          },
        });
      } else {
        await tx.placeTranslation.update({
          where: { id: existing.id },
          data:
            existing.status === ContentStatus.PUBLISHED
              ? { ...text, reviewedBy: admin.email, reviewedAt: now }
              : text,
        });
      }
      return ok({ id, slug, previousSlug: place.slug });
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("SLUG_TAKEN", SLUG_TAKEN, { slug: SLUG_TAKEN });
    throw error;
  }
}
