// Sources and their links to places (Source + PlaceSource, ADR-004) for the admin (T12, ADR-017).
// Sources are never deleted here: other places may cite them, and the foreign key is `Restrict`.
import { ContentStatus, type SourceType } from "../../generated/prisma/enums";
import { fail, ok, type AdminResult } from "./result";
import { serializable, type Db } from "./tx";
import type { LinkInput, SourceInput } from "./validation";

export interface AdminSourceListItem {
  id: string;
  type: SourceType;
  title: string;
  author: string | null;
  year: number | null;
  url: string | null;
  placeCount: number;
}

export interface AdminSourceDetail {
  id: string;
  type: SourceType;
  title: string;
  author: string | null;
  publisher: string | null;
  year: number | null;
  url: string | null;
  /** "YYYY-MM-DD" for a date input, or null. */
  accessedAt: string | null;
  notes: string | null;
  /** Places that cite this source. */
  places: { placeId: string; slug: string; title: string | null; locator: string | null; note: string | null }[];
}

export async function listSources(db: Db): Promise<AdminSourceListItem[]> {
  const sources = await db.source.findMany({
    include: { _count: { select: { places: true } } },
    orderBy: { title: "asc" },
  });
  return sources.map((s) => ({
    id: s.id,
    type: s.type,
    title: s.title,
    author: s.author,
    year: s.year,
    url: s.url,
    placeCount: s._count.places,
  }));
}

export async function getSourceForAdmin(db: Db, id: string): Promise<AdminSourceDetail | null> {
  const source = await db.source.findUnique({
    where: { id },
    include: {
      places: {
        include: { place: { select: { id: true, slug: true, canonicalLocale: true, translations: { select: { locale: true, title: true } } } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!source) return null;
  return {
    id: source.id,
    type: source.type,
    title: source.title,
    author: source.author,
    publisher: source.publisher,
    year: source.year,
    url: source.url,
    accessedAt: source.accessedAt ? source.accessedAt.toISOString().slice(0, 10) : null,
    notes: source.notes,
    places: source.places.map((link) => ({
      placeId: link.place.id,
      slug: link.place.slug,
      title: link.place.translations.find((t) => t.locale === link.place.canonicalLocale)?.title ?? null,
      locator: link.locator,
      note: link.note,
    })),
  };
}

export async function createSource(db: Db, input: SourceInput): Promise<AdminResult<{ id: string }>> {
  const source = await db.source.create({ data: input, select: { id: true } });
  return ok(source);
}

/** Saves a source. Returns the slugs of the places that cite it, because their public "Sources" list changes. */
export async function updateSource(
  db: Db,
  id: string,
  input: SourceInput,
): Promise<AdminResult<{ id: string; slugs: string[] }>> {
  if (!(await db.source.findUnique({ where: { id }, select: { id: true } }))) {
    return fail("NOT_FOUND", "Kaynak bulunamadı.");
  }
  await db.source.update({ where: { id }, data: input });
  const links = await db.placeSource.findMany({ where: { sourceId: id }, select: { place: { select: { slug: true } } } });
  return ok({ id, slugs: links.map((link) => link.place.slug) });
}

/** Links a source to a place, or updates the page/section and note of an existing link. */
export async function linkSource(
  db: Db,
  input: { placeId: string; sourceId: string } & LinkInput,
): Promise<AdminResult<{ slug: string }>> {
  const { placeId, sourceId, locator, note } = input;
  const place = await db.place.findUnique({ where: { id: placeId }, select: { slug: true } });
  if (!place) return fail("NOT_FOUND", "Yapı bulunamadı.");
  if (!(await db.source.findUnique({ where: { id: sourceId }, select: { id: true } }))) {
    return fail("NOT_FOUND", "Kaynak bulunamadı.");
  }
  await db.placeSource.upsert({
    where: { placeId_sourceId: { placeId, sourceId } },
    create: { placeId, sourceId, locator, note },
    update: { locator, note },
  });
  return ok({ slug: place.slug });
}

/**
 * Removes the link between a place and a source (the source itself stays).
 * A PUBLISHED place must keep at least one source, otherwise unlinking would quietly undo the publish guard
 * (the public data layer would hide the place, but the admin would still show it as published).
 */
export async function unlinkSource(
  db: Db,
  input: { placeId: string; sourceId: string },
): Promise<AdminResult<{ slug: string }>> {
  const { placeId, sourceId } = input;
  return serializable(db, async (tx) => {
    const place = await tx.place.findUnique({ where: { id: placeId }, select: { slug: true, canonicalLocale: true } });
    if (!place) return fail("NOT_FOUND", "Yapı bulunamadı.");

    const link = await tx.placeSource.findUnique({ where: { placeId_sourceId: { placeId, sourceId } } });
    if (!link) return fail("NOT_FOUND", "Bu kaynak zaten bu yapıya bağlı değil.");

    const translation = await tx.placeTranslation.findUnique({
      where: { placeId_locale: { placeId, locale: place.canonicalLocale } },
      select: { status: true },
    });
    if (translation?.status === ContentStatus.PUBLISHED) {
      const remaining = await tx.placeSource.count({ where: { placeId } });
      if (remaining <= 1) {
        return fail(
          "LAST_SOURCE_OF_PUBLISHED",
          "Yayında olan bir yapının son kaynağı çözülemez. Önce yayından kaldırın ya da başka bir kaynak bağlayın.",
        );
      }
    }

    await tx.placeSource.delete({ where: { placeId_sourceId: { placeId, sourceId } } });
    return ok({ slug: place.slug });
  });
}
