// Cover photo of a place: upload / replace, edit the texts, remove (T26, ADR-026). The photo lives in `Place`
// (url, credit, source link); its alt text lives per language in `PlaceTranslation.coverImageAlt` - the Turkish one is
// written here, the others are machine-translated by src/server/translation like every other text.
//
// Same order of work as audio (src/server/tts/audio.ts): the new file is stored first, then the rows are updated in one
// Serializable transaction, and the OLD file is deleted only after the rows point at the new one. A failure at any
// point leaves the database and the storage consistent (the new file is deleted again).
// Relative imports and a `db` parameter on purpose, like src/server/admin: Vitest runs this against a fake database.
import { cleanAltText, cleanCredit, cleanSourceUrl } from "../../lib/images/fields";
import { processCoverImage } from "../../lib/images/process";
import type { CoverStorage } from "../../lib/images/storage";
import { ImageError, type UploadedImage } from "../../lib/images/types";
import { validateImageUpload } from "../../lib/images/validate";
import { describeError } from "../../lib/tts/redact";
import { fail, ok, type AdminResult } from "../admin/result";
import { serializable, type Db } from "../admin/tx";

export interface CoverInput {
  placeId: string;
  /** A new photo, or null to keep the current one and only change the texts. */
  file: UploadedImage | null;
  altTr: string;
  credit: string;
  sourceUrl: string;
}

export type CoverOutcome = "uploaded" | "updated" | "removed" | "unchanged";

export interface CoverChange {
  slug: string;
  outcome: CoverOutcome;
  /** True when the Turkish alt text changed, so the other languages must be translated again. */
  altChanged: boolean;
}

export interface AdminCover {
  url: string;
  credit: string;
  sourceUrl: string | null;
  altTr: string;
}

const NO_PLACE = "Yapı bulunamadı.";
const NO_TURKISH = "Önce Türkçe metni kaydedin; alt metin Türkçe metnin parçasıdır.";
const NEEDS_FILE = "Bir fotoğraf seçin.";

function logUnexpected(what: string, error: unknown): void {
  // Name + message with URLs, tokens and connection strings masked; never the stack (same rule as audio, ADR-020 §8).
  console.error(`[cover] ${what}: ${describeError(error)}`);
}

/** Deleting a file is housekeeping: a failure must never turn a finished change into an error. */
async function removeQuietly(storage: CoverStorage, url: string | null): Promise<void> {
  if (!url) return;
  try {
    await storage.remove(url);
  } catch (error) {
    logUnexpected("could not delete a cover file", error);
  }
}

/** The cover of a place for the admin form, or null when it has none (or the place does not exist). */
export async function getCoverForAdmin(db: Db, placeId: string): Promise<AdminCover | null> {
  const place = await db.place.findUnique({
    where: { id: placeId },
    select: { canonicalLocale: true, coverImageUrl: true, coverImageCredit: true, coverImageSourceUrl: true },
  });
  if (!place?.coverImageUrl) return null;
  const turkish = await db.placeTranslation.findUnique({
    where: { placeId_locale: { placeId, locale: place.canonicalLocale } },
    select: { coverImageAlt: true },
  });
  return {
    url: place.coverImageUrl,
    credit: place.coverImageCredit ?? "",
    sourceUrl: place.coverImageSourceUrl ?? null,
    altTr: turkish?.coverImageAlt ?? "",
  };
}

interface Cleaned {
  alt: string;
  credit: string;
  sourceUrl: string | null;
}

/** All three text fields are checked together, so the admin sees every problem at once. */
function cleanFields(input: CoverInput): AdminResult<Cleaned> {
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

/**
 * "Save cover": with a file it uploads or replaces the photo; without one it only edits alt text, credit and link of the
 * current photo. Alt text and credit are always required.
 */
export async function saveCover(db: Db, storage: CoverStorage, input: CoverInput): Promise<AdminResult<CoverChange>> {
  const cleaned = cleanFields(input);
  if (!cleaned.ok) return cleaned;

  let processed: Uint8Array | null = null;
  if (input.file) {
    try {
      validateImageUpload(input.file);
      processed = (await processCoverImage(input.file.bytes)).bytes;
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
      return fail("VALIDATION", error.message, { file: error.message });
    }
  }

  let url: string | null = null;
  if (processed) {
    try {
      ({ url } = await storage.put(`${input.placeId}-cover`, processed));
    } catch (error) {
      if (!(error instanceof ImageError)) logUnexpected("storage put failed", error);
      return fail("COVER_FAILED", error instanceof ImageError ? error.message : "Fotoğraf depoya yazılamadı.");
    }
  }

  let previousUrl: string | null = null;
  let saved: AdminResult<CoverChange>;
  try {
    saved = await serializable<CoverChange>(db, async (tx) => {
      const place = await tx.place.findUnique({
        where: { id: input.placeId },
        select: { slug: true, canonicalLocale: true, coverImageUrl: true },
      });
      if (!place) return fail("NOT_FOUND", NO_PLACE);
      const turkish = await tx.placeTranslation.findUnique({
        where: { placeId_locale: { placeId: input.placeId, locale: place.canonicalLocale } },
        select: { id: true, coverImageAlt: true },
      });
      if (!turkish) return fail("NOT_FOUND", NO_TURKISH);
      if (!url && !place.coverImageUrl) return fail("VALIDATION", NEEDS_FILE, { file: NEEDS_FILE });

      previousUrl = place.coverImageUrl ?? null;
      const previousAlt = turkish.coverImageAlt ?? null;
      await tx.place.update({
        where: { id: input.placeId },
        data: {
          ...(url ? { coverImageUrl: url } : {}),
          coverImageCredit: cleaned.value.credit,
          coverImageSourceUrl: cleaned.value.sourceUrl,
        },
      });
      await tx.placeTranslation.update({ where: { id: turkish.id }, data: { coverImageAlt: cleaned.value.alt } });

      const altChanged = previousAlt !== cleaned.value.alt;
      if (altChanged) {
        // An English alt text that describes the OLD Turkish text must not stay public while the new translation is
        // pending (or fails): without alt text the page falls back to the building's title.
        await tx.placeTranslation.updateMany({
          where: { placeId: input.placeId, locale: { not: place.canonicalLocale } },
          data: { coverImageAlt: null },
        });
      }
      return ok({ slug: place.slug, outcome: url ? "uploaded" : "updated", altChanged });
    });
  } catch (error) {
    logUnexpected("saving the cover failed", error);
    saved = fail("COVER_FAILED", "Fotoğraf kaydedilemedi (veritabanı hatası).");
  }

  if (!saved.ok) {
    await removeQuietly(storage, url);
    return saved;
  }
  if (url && previousUrl !== url) await removeQuietly(storage, previousUrl);
  return saved;
}

/** "Remove cover": forgets the photo, its credit and every alt text in the rows first, then deletes the file. */
export async function removeCover(db: Db, storage: CoverStorage, placeId: string): Promise<AdminResult<CoverChange>> {
  let previousUrl: string | null = null;
  let result: AdminResult<CoverChange>;
  try {
    result = await serializable<CoverChange>(db, async (tx) => {
      const place = await tx.place.findUnique({ where: { id: placeId }, select: { slug: true, coverImageUrl: true } });
      if (!place) return fail("NOT_FOUND", NO_PLACE);
      previousUrl = place.coverImageUrl ?? null;
      if (!previousUrl) return ok({ slug: place.slug, outcome: "unchanged", altChanged: false });
      await tx.place.update({
        where: { id: placeId },
        data: { coverImageUrl: null, coverImageCredit: null, coverImageSourceUrl: null },
      });
      await tx.placeTranslation.updateMany({ where: { placeId }, data: { coverImageAlt: null } });
      return ok({ slug: place.slug, outcome: "removed", altChanged: true });
    });
  } catch (error) {
    logUnexpected("removing the cover failed", error);
    return fail("COVER_FAILED", "Fotoğraf kaldırılamadı (veritabanı hatası).");
  }
  if (result.ok && result.value.outcome === "removed") await removeQuietly(storage, previousUrl);
  return result;
}
