// The photos of a place: add, edit texts, reorder, remove (T27, ADR-027; replaces the single cover of T26, ADR-026).
// A place has 0-5 photos in `PlaceImage`, position 0 is the cover. Alt text is per photo and per language in
// `PlaceImageAlt`: the Turkish text is written here, the other languages are machine-translated by src/server/translation.
//
// Same order of work as audio and as the old cover (ADR-019, ADR-026): the new file is stored first, then the rows are changed
// in one Serializable transaction, and a file is deleted only after the rows no longer point at it; if the transaction fails the
// new file is deleted again. Relative imports and a `db` parameter on purpose: Vitest runs this against a fake database.
import { cleanAltText, cleanCredit, cleanSourceUrl } from "../../lib/images/fields";
import { processCoverImage } from "../../lib/images/process";
import type { CoverStorage } from "../../lib/images/storage";
import { ImageError, type UploadedImage } from "../../lib/images/types";
import { validateImageUpload } from "../../lib/images/validate";
import { describeError } from "../../lib/tts/redact";
import { fail, ok, type AdminResult } from "../admin/result";
import { serializable, type Db, type Tx } from "../admin/tx";

export const MAX_GALLERY_IMAGES = 5;

export type GalleryOutcome = "added" | "updated" | "moved" | "removed" | "unchanged";

export interface GalleryChange {
  slug: string;
  outcome: GalleryOutcome;
  /** True when the Turkish alt texts (or their order) changed, so the other languages must be translated again. */
  altChanged: boolean;
}

export interface GalleryItem {
  id: string;
  position: number;
  url: string;
  width: number | null;
  height: number | null;
  credit: string;
  sourceUrl: string | null;
  /** Turkish alt text; empty for a photo migrated without one. */
  altTr: string;
}

export interface AddImageInput {
  placeId: string;
  file: UploadedImage;
  altTr: string;
  credit: string;
  sourceUrl: string;
}

export interface UpdateImageInput {
  imageId: string;
  altTr: string;
  credit: string;
  sourceUrl: string;
}

const NO_PLACE = "Yapı bulunamadı.";
const NO_IMAGE = "Fotoğraf bulunamadı; sayfayı yenileyin.";
const NO_TURKISH = "Önce Türkçe metni kaydedin; alt metin Türkçe metnin parçasıdır.";
const FULL = `Bir yapıya en fazla ${MAX_GALLERY_IMAGES} fotoğraf eklenebilir. Önce bir fotoğrafı kaldırın.`;

function logUnexpected(what: string, error: unknown): void {
  // Name + message with URLs, tokens and connection strings masked; never the stack (same rule as audio, ADR-020 §8).
  console.error(`[gallery] ${what}: ${describeError(error)}`);
}

/** Deleting a file is housekeeping: a failure must never turn a finished change into an error. */
async function removeQuietly(storage: CoverStorage, url: string | null): Promise<void> {
  if (!url) return;
  try {
    await storage.remove(url);
  } catch (error) {
    logUnexpected("could not delete a photo file", error);
  }
}

type Client = Db | Tx;

async function orderedImages(client: Client, placeId: string) {
  const images = await client.placeImage.findMany({ where: { placeId } });
  return [...images].sort((a, b) => a.position - b.position);
}

/** The photos of a place for the admin form, cover first. */
export async function getGalleryForAdmin(db: Db, placeId: string): Promise<GalleryItem[]> {
  const place = await db.place.findUnique({ where: { id: placeId }, select: { canonicalLocale: true } });
  if (!place) return [];
  const images = await orderedImages(db, placeId);
  if (images.length === 0) return [];
  const alts = await db.placeImageAlt.findMany({
    where: { locale: place.canonicalLocale, imageId: { in: images.map((image) => image.id) } },
    select: { imageId: true, text: true },
  });
  const altOf = new Map(alts.map((alt) => [alt.imageId, alt.text]));
  return images.map((image, index) => ({
    id: image.id,
    position: index,
    url: image.url,
    width: image.width ?? null,
    height: image.height ?? null,
    credit: image.credit,
    sourceUrl: image.sourceUrl ?? null,
    altTr: altOf.get(image.id) ?? "",
  }));
}

interface Cleaned {
  alt: string;
  credit: string;
  sourceUrl: string | null;
}

/** All three text fields are checked together, so the admin sees every problem at once. */
function cleanFields(input: { altTr: string; credit: string; sourceUrl: string }): AdminResult<Cleaned> {
  const errors: Record<string, string> = {};
  const attempt = <T>(field: string, work: () => T): T | undefined => {
    try {
      return work();
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
      errors[field] = error.message;
      return undefined;
    }
  };
  const alt = attempt("altTr", () => cleanAltText(input.altTr));
  const credit = attempt("credit", () => cleanCredit(input.credit));
  const sourceUrl = attempt("sourceUrl", () => cleanSourceUrl(input.sourceUrl));
  if (alt === undefined || credit === undefined || sourceUrl === undefined) {
    return fail("VALIDATION", Object.values(errors)[0] ?? "Geçersiz değer.", errors);
  }
  return ok({ alt, credit, sourceUrl });
}

/** "Add photo": checks and processes the file, stores it, and appends it after the last photo (at most five). */
export async function addImage(db: Db, storage: CoverStorage, input: AddImageInput): Promise<AdminResult<GalleryChange>> {
  const cleaned = cleanFields(input);
  if (!cleaned.ok) return cleaned;

  let processed: Awaited<ReturnType<typeof processCoverImage>>;
  try {
    validateImageUpload(input.file);
    processed = await processCoverImage(input.file.bytes);
  } catch (error) {
    if (!(error instanceof ImageError)) throw error;
    return fail("VALIDATION", error.message, { file: error.message });
  }

  // A full gallery is refused before the file is stored; the transaction below checks again (two admins at once).
  const before = await db.placeImage.count({ where: { placeId: input.placeId } });
  if (before >= MAX_GALLERY_IMAGES) return fail("VALIDATION", FULL, { file: FULL });

  let url: string;
  try {
    ({ url } = await storage.put(`${input.placeId}-photo`, processed.bytes));
  } catch (error) {
    if (!(error instanceof ImageError)) logUnexpected("storage put failed", error);
    return fail("COVER_FAILED", error instanceof ImageError ? error.message : "Fotoğraf depoya yazılamadı.");
  }

  let saved: AdminResult<GalleryChange>;
  try {
    saved = await serializable<GalleryChange>(db, async (tx) => {
      const place = await tx.place.findUnique({ where: { id: input.placeId }, select: { slug: true, canonicalLocale: true } });
      if (!place) return fail("NOT_FOUND", NO_PLACE);
      const turkish = await tx.placeTranslation.findUnique({
        where: { placeId_locale: { placeId: input.placeId, locale: place.canonicalLocale } },
        select: { id: true },
      });
      if (!turkish) return fail("NOT_FOUND", NO_TURKISH);

      const images = await orderedImages(tx, input.placeId);
      if (images.length >= MAX_GALLERY_IMAGES) return fail("VALIDATION", FULL, { file: FULL });

      const created = await tx.placeImage.create({
        data: {
          placeId: input.placeId,
          position: images.length,
          url,
          width: processed.width,
          height: processed.height,
          credit: cleaned.value.credit,
          sourceUrl: cleaned.value.sourceUrl,
        },
        select: { id: true },
      });
      await tx.placeImageAlt.create({ data: { imageId: created.id, locale: place.canonicalLocale, text: cleaned.value.alt } });
      return ok({ slug: place.slug, outcome: "added", altChanged: true });
    });
  } catch (error) {
    logUnexpected("saving the photo failed", error);
    saved = fail("COVER_FAILED", "Fotoğraf kaydedilemedi (veritabanı hatası).");
  }

  if (!saved.ok) await removeQuietly(storage, url);
  return saved;
}

/** "Save texts": new Turkish alt text, credit and link of an existing photo. The photo file stays. */
export async function updateImage(db: Db, input: UpdateImageInput): Promise<AdminResult<GalleryChange>> {
  const cleaned = cleanFields(input);
  if (!cleaned.ok) return cleaned;

  try {
    return await serializable<GalleryChange>(db, async (tx) => {
      const image = await tx.placeImage.findUnique({ where: { id: input.imageId }, select: { id: true, placeId: true } });
      if (!image) return fail("NOT_FOUND", NO_IMAGE);
      const place = await tx.place.findUnique({ where: { id: image.placeId }, select: { slug: true, canonicalLocale: true } });
      if (!place) return fail("NOT_FOUND", NO_PLACE);

      await tx.placeImage.update({
        where: { id: image.id },
        data: { credit: cleaned.value.credit, sourceUrl: cleaned.value.sourceUrl },
      });
      const key = { imageId_locale: { imageId: image.id, locale: place.canonicalLocale } };
      const previous = await tx.placeImageAlt.findUnique({ where: key, select: { text: true } });
      const previousText = previous?.text ?? null;
      const altChanged = previousText !== cleaned.value.alt;
      if (altChanged) {
        await tx.placeImageAlt.upsert({
          where: key,
          create: { imageId: image.id, locale: place.canonicalLocale, text: cleaned.value.alt },
          update: { text: cleaned.value.alt },
        });
        // An English description of the OLD Turkish text must not stay public while the new translation is pending (or fails):
        // without alt text the page falls back to the building's title.
        await tx.placeImageAlt.deleteMany({ where: { imageId: image.id, locale: { not: place.canonicalLocale } } });
      }
      return ok({ slug: place.slug, outcome: "updated", altChanged });
    });
  } catch (error) {
    logUnexpected("updating the photo failed", error);
    return fail("COVER_FAILED", "Fotoğraf bilgileri kaydedilemedi (veritabanı hatası).");
  }
}

/** "Move up / down": swaps the photo with its neighbour. Moving the first photo up or the last down changes nothing. */
export async function moveImage(db: Db, input: { imageId: string; direction: "up" | "down" }): Promise<AdminResult<GalleryChange>> {
  try {
    return await serializable<GalleryChange>(db, async (tx) => {
      const image = await tx.placeImage.findUnique({ where: { id: input.imageId }, select: { id: true, placeId: true } });
      if (!image) return fail("NOT_FOUND", NO_IMAGE);
      const place = await tx.place.findUnique({ where: { id: image.placeId }, select: { slug: true } });
      if (!place) return fail("NOT_FOUND", NO_PLACE);

      const images = await orderedImages(tx, image.placeId);
      const index = images.findIndex((candidate) => candidate.id === image.id);
      const other = images[input.direction === "up" ? index - 1 : index + 1];
      if (!other) return ok({ slug: place.slug, outcome: "unchanged", altChanged: false });

      // Positions are rewritten for the whole list, so a gap or a duplicate from any earlier problem is repaired too.
      const next = [...images];
      next[index] = other;
      next[input.direction === "up" ? index - 1 : index + 1] = images[index]!;
      for (const [position, item] of next.entries()) {
        if (item.position !== position) await tx.placeImage.update({ where: { id: item.id }, data: { position } });
      }
      // The photos' order is part of what gets translated (the first one is the cover), so the translation must be redone.
      return ok({ slug: place.slug, outcome: "moved", altChanged: true });
    });
  } catch (error) {
    logUnexpected("moving the photo failed", error);
    return fail("COVER_FAILED", "Fotoğraf taşınamadı (veritabanı hatası).");
  }
}

/** "Remove photo": forgets the photo and its alt texts in the rows first, closes the gap in the order, then deletes the file. */
export async function removeImage(db: Db, storage: CoverStorage, imageId: string): Promise<AdminResult<GalleryChange>> {
  let removedUrl: string | null = null;
  let result: AdminResult<GalleryChange>;
  try {
    result = await serializable<GalleryChange>(db, async (tx) => {
      const image = await tx.placeImage.findUnique({ where: { id: imageId }, select: { id: true, placeId: true, url: true } });
      if (!image) return fail("NOT_FOUND", NO_IMAGE);
      const place = await tx.place.findUnique({ where: { id: image.placeId }, select: { slug: true } });
      if (!place) return fail("NOT_FOUND", NO_PLACE);

      await tx.placeImageAlt.deleteMany({ where: { imageId: image.id } });
      await tx.placeImage.delete({ where: { id: image.id } });
      for (const [position, item] of (await orderedImages(tx, image.placeId)).entries()) {
        if (item.position !== position) await tx.placeImage.update({ where: { id: item.id }, data: { position } });
      }
      removedUrl = image.url;
      return ok({ slug: place.slug, outcome: "removed", altChanged: true });
    });
  } catch (error) {
    logUnexpected("removing the photo failed", error);
    return fail("COVER_FAILED", "Fotoğraf kaldırılamadı (veritabanı hatası).");
  }
  if (result.ok) await removeQuietly(storage, removedUrl);
  return result;
}
