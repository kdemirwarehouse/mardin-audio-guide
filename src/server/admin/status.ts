// Status changes of canonical text, including publish / unpublish (ADR-005, ADR-017).
// THIS is the publish guard: the admin UI and the /api/admin route both call it, and nothing else writes `status`.
import { ContentStatus } from "../../generated/prisma/enums";
import { checkTransition } from "./transitions";
import { fail, ok, type AdminResult } from "./result";
import { serializable, type Db } from "./tx";

export interface StatusChange {
  placeId: string;
  slug: string;
  translationId: string;
  from: ContentStatus;
  to: ContentStatus;
}

export async function changeCanonicalStatus(
  db: Db,
  input: { placeId: string; to: ContentStatus; admin: { email: string } },
  now: Date = new Date(),
): Promise<AdminResult<StatusChange>> {
  const { placeId, to, admin } = input;

  return serializable(db, async (tx) => {
    const place = await tx.place.findUnique({ where: { id: placeId }, select: { slug: true, canonicalLocale: true } });
    if (!place) return fail("NOT_FOUND", "Yapı bulunamadı.");

    const translation = await tx.placeTranslation.findUnique({
      where: { placeId_locale: { placeId, locale: place.canonicalLocale } },
      select: { id: true, status: true, title: true, body: true },
    });
    if (!translation) return fail("NOT_FOUND", "Bu yapının ana dildeki metni yok.");

    // Counted in the same transaction as the update below, so it cannot change between the check and the write.
    const sourceCount = await tx.placeSource.count({ where: { placeId } });

    const problem = checkTransition({
      from: translation.status,
      to,
      sourceCount,
      title: translation.title,
      body: translation.body,
    });
    if (problem) return problem;

    const from = translation.status;
    await tx.placeTranslation.update({
      where: { id: translation.id },
      data:
        to === ContentStatus.PUBLISHED
          ? { status: to, publishedAt: now, reviewedBy: admin.email, reviewedAt: now }
          : { status: to },
    });
    const events = [
      { translationId: translation.id, fromStatus: from, toStatus: to, changedBy: admin.email, createdAt: now },
    ];

    // Unpublishing the canonical text takes its machine translations down too (ADR-005).
    if (from === ContentStatus.PUBLISHED) {
      const others = await tx.placeTranslation.findMany({
        where: { placeId, id: { not: translation.id }, status: ContentStatus.PUBLISHED },
        select: { id: true },
      });
      if (others.length > 0) {
        await tx.placeTranslation.updateMany({ where: { id: { in: others.map((o) => o.id) } }, data: { status: to } });
        for (const other of others) {
          events.push({ translationId: other.id, fromStatus: from, toStatus: to, changedBy: admin.email, createdAt: now });
        }
      }
    }

    await tx.contentStatusEvent.createMany({ data: events });
    return ok({ placeId, slug: place.slug, translationId: translation.id, from, to });
  });
}
