// Machine translation workflow (T13, ADR-018): keeps the other locales in step with the PUBLISHED canonical (Turkish) text.
// Called AFTER the Turkish change was committed, so nothing in here can undo or block a Turkish publication:
// it never throws, and every problem ends up as a `failed` outcome plus a TranslationJob row the admin can see and retry.
// Relative imports and a `db` parameter on purpose, like src/server/admin: Vitest can run it against a fake database.
import { ContentOrigin, ContentStatus, TranslationJobStatus } from "../../generated/prisma/enums";
import { locales } from "../../lib/i18n/config";
import { hashCanonicalText, TranslationError, type TranslatableText, type Translator } from "../../lib/translation";
import { ok } from "../admin/result";
import { imageFields, readImageTexts } from "./image-texts";
import { serializable, type Db, type Tx } from "../admin/tx";

export type OutcomeKind =
  | "translated" // new machine translation written and published
  | "reused" // text unchanged since the last translation: no provider call, just published again
  | "unchanged" // already published and up to date
  | "failed" // provider/database problem: the job is FAILED, the Turkish text is untouched
  | "discarded" // the Turkish text changed or was unpublished while we translated: result thrown away
  | "skipped-human"; // the English text was edited by a person: never overwritten (ADR-005)

export interface LocaleOutcome {
  locale: string;
  kind: OutcomeKind;
  /** Short, key-free explanation (Turkish) for `failed` / `discarded`. */
  message?: string;
}

export interface SyncResult {
  /** Null when the place does not exist. */
  slug: string | null;
  /** False when the Turkish text is not published: nothing was (or may be) translated. */
  canonicalPublished: boolean;
  outcomes: LocaleOutcome[];
  /** True when publicly visible content changed, so the caller must invalidate the cache tags. */
  changed: boolean;
}

export interface SyncInput {
  placeId: string;
  admin: { email: string };
  /** Translate again even if the text is unchanged (the "retry" button). */
  force?: boolean;
}

type Client = Db | Tx;

interface Canonical extends TranslatableText {
  status: ContentStatus;
  /** Photos with an alt text in the canonical language, aligned with the alt texts in the text above. */
  imageIds: string[];
}

async function readCanonical(client: Client, placeId: string): Promise<{ slug: string; canonicalLocale: string; text: Canonical | null } | null> {
  const place = await client.place.findUnique({ where: { id: placeId }, select: { slug: true, canonicalLocale: true } });
  if (!place) return null;
  const text = await client.placeTranslation.findUnique({
    where: { placeId_locale: { placeId, locale: place.canonicalLocale } },
    select: { status: true, title: true, summary: true, body: true, period: true },
  });
  if (!text) return { slug: place.slug, canonicalLocale: place.canonicalLocale, text: null };
  const images = await readImageTexts(client, placeId, place.canonicalLocale);
  return { slug: place.slug, canonicalLocale: place.canonicalLocale, text: { ...text, ...imageFields(images.texts), imageIds: images.imageIds } };
}

function errorMessage(error: unknown): string {
  // TranslationError messages are written by us and key-free (src/lib/translation/types.ts). Anything else is not shown.
  return error instanceof TranslationError ? error.message.slice(0, 300) : "Beklenmeyen çeviri hatası.";
}

function logUnexpected(error: unknown): void {
  // Name and code only: never the message or the stack, which could carry connection details.
  const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "";
  console.error(`[translation] unexpected error: ${error instanceof Error ? error.name : "unknown"} ${code}`.trim());
}

/**
 * Brings every non-canonical locale in line with the published canonical text.
 *  - Canonical text not PUBLISHED: does nothing (machine text is only ever made from published text, ADR-005).
 *  - Text unchanged since the last successful run with the same provider: no provider call (ADR-018 §3).
 *  - Otherwise translates, then writes the result in one Serializable transaction that first checks that the
 *    Turkish text is still published and unchanged (ADR-018 §4).
 */
export async function syncMachineTranslations(
  db: Db,
  translator: Translator,
  input: SyncInput,
  now: Date = new Date(),
): Promise<SyncResult> {
  const { placeId } = input;
  let canonical: Awaited<ReturnType<typeof readCanonical>>;
  try {
    canonical = await readCanonical(db, placeId);
  } catch (error) {
    logUnexpected(error);
    return {
      slug: null,
      canonicalPublished: false,
      outcomes: [{ locale: "*", kind: "failed", message: "Çeviri durumu okunamadı (veritabanı hatası)." }],
      changed: false,
    };
  }
  if (!canonical) return { slug: null, canonicalPublished: false, outcomes: [], changed: false };

  const { slug, canonicalLocale, text } = canonical;
  if (!text || text.status !== ContentStatus.PUBLISHED) {
    return { slug, canonicalPublished: false, outcomes: [], changed: false };
  }

  const source: TranslatableText = {
    title: text.title,
    summary: text.summary,
    body: text.body,
    period: text.period,
    // Only present for a place with photo alt texts, so a place without any is translated exactly as before ADR-026.
    ...(text.coverImageAlt ? { coverImageAlt: text.coverImageAlt } : {}),
    ...(text.extraImageAlts?.length ? { extraImageAlts: text.extraImageAlts } : {}),
  };
  const hash = hashCanonicalText(source);

  const outcomes: LocaleOutcome[] = [];
  for (const locale of locales) {
    if (locale === canonicalLocale) continue;
    outcomes.push(
      await syncLocale(db, translator, { ...input, force: input.force ?? false, now, slug, canonicalLocale, source, hash, locale }),
    );
  }
  const changed = outcomes.some((o) => o.kind === "translated" || o.kind === "reused");
  return { slug, canonicalPublished: true, outcomes, changed };
}

interface LocaleContext {
  placeId: string;
  admin: { email: string };
  force: boolean;
  now: Date;
  slug: string;
  canonicalLocale: string;
  source: TranslatableText;
  hash: string;
  locale: string;
}

async function syncLocale(db: Db, translator: Translator, ctx: LocaleContext): Promise<LocaleOutcome> {
  const { placeId, locale, hash, force } = ctx;
  try {
    const existing = await db.placeTranslation.findUnique({
      where: { placeId_locale: { placeId, locale } },
      select: { origin: true, sourceTextHash: true },
    });
    if (existing?.origin === ContentOrigin.HUMAN) return { locale, kind: "skipped-human" };

    const job = await db.translationJob.findUnique({
      where: { placeId_locale: { placeId, locale } },
      select: { status: true, provider: true },
    });
    const reusable =
      !force &&
      existing?.origin === ContentOrigin.MACHINE_TRANSLATED &&
      existing.sourceTextHash === hash &&
      job?.status === TranslationJobStatus.DONE &&
      job.provider === translator.id;
    if (reusable) return await writeResult(db, translator, ctx, null);

    // Record the attempt first, so a crash mid-translation leaves a visible PENDING job instead of nothing.
    await db.translationJob.upsert({
      where: { placeId_locale: { placeId, locale } },
      create: { placeId, locale, status: TranslationJobStatus.PENDING, sourceTextHash: hash, provider: translator.id, attempts: 1, triggeredBy: ctx.admin.email },
      update: { status: TranslationJobStatus.PENDING, sourceTextHash: hash, provider: translator.id, attempts: { increment: 1 }, lastError: null, triggeredBy: ctx.admin.email },
    });

    let translated: TranslatableText;
    try {
      translated = await translator.translate(ctx.source, { from: ctx.canonicalLocale, to: locale });
    } catch (error) {
      return await markFailed(db, ctx, errorMessage(error));
    }
    return await writeResult(db, translator, ctx, translated);
  } catch (error) {
    // Database trouble. Best effort to leave a FAILED job behind; never let it escape (ADR-018 §2).
    logUnexpected(error);
    return markFailed(db, ctx, "Çeviri kaydedilemedi (veritabanı hatası).").catch(() => ({
      locale,
      kind: "failed" as const,
      message: "Çeviri kaydedilemedi (veritabanı hatası).",
    }));
  }
}

/** Only touches the job if it is still OUR pending run (same hash): a newer run must not be overwritten by an older one. */
async function markFailed(db: Db, ctx: LocaleContext, message: string, kind: "failed" | "discarded" = "failed"): Promise<LocaleOutcome> {
  await db.translationJob.updateMany({
    where: { placeId: ctx.placeId, locale: ctx.locale, sourceTextHash: ctx.hash, status: TranslationJobStatus.PENDING },
    data: { status: TranslationJobStatus.FAILED, lastError: message },
  });
  return { locale: ctx.locale, kind, message };
}

const DISCARDED = "Çeviri sürerken Türkçe metin değişti veya yayından kalktı; sonuç atıldı. Yeniden deneyin.";

/**
 * The one place that writes a machine translation. `translated === null` means "reuse the stored text, only publish it again".
 * Runs as a Serializable transaction that re-reads the Turkish text first: if it was unpublished or edited while the
 * provider was working, the result is thrown away, so English is never public while Turkish is not (ADR-005).
 */
async function writeResult(db: Db, translator: Translator, ctx: LocaleContext, translated: TranslatableText | null): Promise<LocaleOutcome> {
  const { placeId, locale, hash, now, admin } = ctx;

  const result = await serializable<OutcomeKind>(db, async (tx) => {
    const canonical = await readCanonical(tx, placeId);
    if (!canonical?.text || canonical.text.status !== ContentStatus.PUBLISHED || hashCanonicalText(canonical.text) !== hash) {
      return ok("discarded");
    }

    const current = await tx.placeTranslation.findUnique({
      where: { placeId_locale: { placeId, locale } },
      select: { id: true, status: true, origin: true },
    });
    if (current?.origin === ContentOrigin.HUMAN) return ok("skipped-human");

    if (translated === null) {
      if (!current) return ok("discarded");
      if (current.status === ContentStatus.PUBLISHED) return ok("unchanged");
      await tx.placeTranslation.update({ where: { id: current.id }, data: { status: ContentStatus.PUBLISHED, publishedAt: now } });
      await tx.contentStatusEvent.createMany({
        data: [{ translationId: current.id, fromStatus: current.status, toStatus: ContentStatus.PUBLISHED, changedBy: admin.email, createdAt: now }],
      });
      return ok("reused");
    }

    // Machine text is published without review, so there is no reviewer: reviewedBy stays empty (ADR-005).
    const data = {
      title: translated.title,
      summary: translated.summary,
      body: translated.body,
      period: translated.period,
      status: ContentStatus.PUBLISHED,
      origin: ContentOrigin.MACHINE_TRANSLATED,
      sourceTextHash: hash,
      publishedAt: now,
      reviewedBy: null,
      reviewedAt: null,
    };
    let translationId: string;
    if (current) {
      await tx.placeTranslation.update({ where: { id: current.id }, data });
      translationId = current.id;
    } else {
      const created = await tx.placeTranslation.create({ data: { placeId, locale, ...data }, select: { id: true } });
      translationId = created.id;
    }
    // The photos' alt texts in this language: replace what is there with the translated ones, photo by photo.
    const translatedAlts = [translated.coverImageAlt ?? null, ...(translated.extraImageAlts ?? [])];
    // Every photo of the place is cleared first, not only the ones that still have a Turkish text: a photo whose Turkish alt
    // text was removed must lose its old English text too.
    const photos = await tx.placeImage.findMany({ where: { placeId }, select: { id: true } });
    await tx.placeImageAlt.deleteMany({ where: { locale, imageId: { in: photos.map((photo) => photo.id) } } });
    for (const [index, imageId] of canonical.text.imageIds.entries()) {
      const alt = translatedAlts[index]?.trim();
      if (alt) await tx.placeImageAlt.create({ data: { imageId, locale, text: alt } });
    }
    const fromStatus = current?.status ?? ContentStatus.DRAFT;
    if (fromStatus !== ContentStatus.PUBLISHED) {
      await tx.contentStatusEvent.createMany({
        data: [{ translationId, fromStatus, toStatus: ContentStatus.PUBLISHED, changedBy: admin.email, createdAt: now }],
      });
    }
    await tx.translationJob.upsert({
      where: { placeId_locale: { placeId, locale } },
      create: { placeId, locale, status: TranslationJobStatus.DONE, sourceTextHash: hash, provider: translator.id, attempts: 1, triggeredBy: admin.email },
      update: { status: TranslationJobStatus.DONE, sourceTextHash: hash, provider: translator.id, lastError: null },
    });
    return ok("translated");
  });

  if (!result.ok) return markFailed(db, ctx, result.message);
  if (result.value === "discarded") return markFailed(db, ctx, DISCARDED, "discarded");
  return { locale, kind: result.value };
}

// The admin UI is Turkish (ADR-007), so language names in its messages are Turkish too. New locales fall back to their code.
const TURKISH_LANGUAGE_NAMES: Record<string, string> = { tr: "Türkçe", en: "İngilizce" };

/** A one-line Turkish summary of a sync for the admin UI / API response. */
export function describeSync(result: SyncResult): { ok: boolean; message: string } {
  if (!result.canonicalPublished || result.outcomes.length === 0) return { ok: true, message: "" };
  const parts: string[] = [];
  let allGood = true;
  for (const outcome of result.outcomes) {
    const name = TURKISH_LANGUAGE_NAMES[outcome.locale] ?? outcome.locale;
    switch (outcome.kind) {
      case "translated":
        parts.push(`${name} çeviri yayında.`);
        break;
      case "reused":
        parts.push(`${name} çeviri yeniden yayında.`);
        break;
      case "unchanged":
        break; // nothing happened: not worth a message
      case "skipped-human":
        parts.push(`${name} metin elle düzenlenmiş; makine çevirisi üzerine yazılmadı.`);
        break;
      case "discarded":
      case "failed":
        allGood = false;
        parts.push(`${name} çeviri başarısız: ${outcome.message ?? "bilinmeyen hata"} Türkçe yayın etkilenmedi; inceleme ekranından yeniden deneyebilirsiniz.`);
        break;
    }
  }
  return { ok: allGood, message: parts.join(" ") };
}
