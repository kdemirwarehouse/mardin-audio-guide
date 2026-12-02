// The status rules for canonical text (ADR-005, ADR-017). Pure functions: no database, no Next.js.
// Relative imports on purpose, so Vitest can load this without a path-alias config.
import { ContentStatus } from "../../generated/prisma/enums";
import { fail, type AdminFailure } from "./result";

/**
 * Allowed moves. There is deliberately no DRAFT -> PUBLISHED: text must pass through IN_REVIEW, the screen where
 * the draft and its sources are shown side by side, so "verified" always means a person looked at both.
 */
const NEXT: Record<ContentStatus, readonly ContentStatus[]> = {
  DRAFT: [ContentStatus.IN_REVIEW],
  IN_REVIEW: [ContentStatus.DRAFT, ContentStatus.PUBLISHED],
  PUBLISHED: [ContentStatus.DRAFT, ContentStatus.ARCHIVED],
  ARCHIVED: [ContentStatus.DRAFT],
};

export function allowedTargets(from: ContentStatus): readonly ContentStatus[] {
  return NEXT[from];
}

export interface TransitionInput {
  from: ContentStatus;
  to: ContentStatus;
  /** Number of PlaceSource rows of the place, counted inside the same transaction as the update. */
  sourceCount: number;
  title: string;
  body: string;
}

/** `null` = the move is allowed. Otherwise the reason. This is where "no source, no publication" (AGENTS.md §8) lives. */
export function checkTransition({ from, to, sourceCount, title, body }: TransitionInput): AdminFailure | null {
  if (!NEXT[from].includes(to)) {
    return fail("INVALID_TRANSITION", `Durum ${from} → ${to} olarak değiştirilemez.`);
  }
  if (to === ContentStatus.PUBLISHED) {
    if (sourceCount < 1) {
      return fail("NO_SOURCES", "Kaynağı olmayan yapı yayınlanamaz: önce en az bir kaynak bağlayın.");
    }
    if (title.trim().length === 0 || body.trim().length === 0) {
      return fail("INCOMPLETE_TEXT", "Başlığı veya hikâyesi boş olan metin yayınlanamaz.");
    }
  }
  return null;
}
