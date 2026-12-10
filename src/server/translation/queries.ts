// Read side of the translation workflow, for the admin screens (T13, ADR-018). Plain DTOs, safe for client components.
import { ContentStatus, TranslationJobStatus } from "../../generated/prisma/enums";
import type { ContentOrigin, TranslationJobStatus as JobStatus } from "../../generated/prisma/enums";
import { locales } from "../../lib/i18n/config";
import { hashCanonicalText } from "../../lib/translation";
import type { Db } from "../admin/tx";
import { imageFields, readImageTexts } from "./image-texts";

export interface AdminTranslationView {
  locale: string;
  /** Null until a translation was ever written for this locale. */
  translation: {
    id: string;
    title: string;
    summary: string | null;
    body: string;
    period: string | null;
    status: ContentStatus;
    origin: ContentOrigin;
    /** ISO 8601 */
    publishedAt: string | null;
    updatedAt: string;
    /** True when the Turkish text changed after this translation was made (its hash no longer matches). */
    isStale: boolean;
  } | null;
  /** Last translation attempt; null if none ran yet. */
  job: {
    status: JobStatus;
    provider: string;
    attempts: number;
    lastError: string | null;
    /** ISO 8601 */
    updatedAt: string;
  } | null;
}

/** One entry per non-canonical locale of a place, newest data. */
export async function getTranslationsForAdmin(db: Db, placeId: string): Promise<AdminTranslationView[]> {
  const place = await db.place.findUnique({
    where: { id: placeId },
    include: { translations: true, translationJobs: true },
  });
  if (!place) return [];

  const canonical = place.translations.find((t) => t.locale === place.canonicalLocale);
  const images = await readImageTexts(db, placeId, place.canonicalLocale);
  const canonicalHash = canonical ? hashCanonicalText({ ...canonical, ...imageFields(images.texts) }) : null;

  return locales
    .filter((locale) => locale !== place.canonicalLocale)
    .map((locale): AdminTranslationView => {
      const row = place.translations.find((t) => t.locale === locale);
      const job = place.translationJobs.find((j) => j.locale === locale);
      return {
        locale,
        translation: row
          ? {
              id: row.id,
              title: row.title,
              summary: row.summary,
              body: row.body,
              period: row.period,
              status: row.status,
              origin: row.origin,
              publishedAt: row.publishedAt?.toISOString() ?? null,
              updatedAt: row.updatedAt.toISOString(),
              isStale: canonicalHash !== null && row.sourceTextHash !== canonicalHash,
            }
          : null,
        job: job
          ? {
              status: job.status,
              provider: job.provider,
              attempts: job.attempts,
              lastError: job.lastError,
              updatedAt: job.updatedAt.toISOString(),
            }
          : null,
      };
    });
}

/**
 * Number of places whose last translation failed AND whose Turkish text is published (only those are actionable:
 * a failed job of an unpublished place has nothing to retry).
 */
export async function countFailedTranslations(db: Db): Promise<number> {
  const jobs = await db.translationJob.findMany({
    where: { status: TranslationJobStatus.FAILED },
    select: {
      placeId: true,
      place: { select: { canonicalLocale: true, translations: { where: { status: ContentStatus.PUBLISHED }, select: { locale: true } } } },
    },
  });
  const places = new Set(
    jobs.filter((job) => job.place.translations.some((t) => t.locale === job.place.canonicalLocale)).map((job) => job.placeId),
  );
  return places.size;
}
