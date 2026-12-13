// The optional Google Street View point of a place (T33, ADR-029): save it, or remove it. Two small writes.
// Not text and not history: it does not touch the status, the reviewer stamp, the sources or the translations, and it is
// allowed on a published place (visitors see the button once the cache tag below is invalidated). Relative imports and a `db`
// parameter on purpose: Vitest runs this against a fake database.
import { columnsFromPoint } from "../../lib/street-view/row";
import { EMPTY_STREET_VIEW, type StreetViewPoint } from "../../lib/street-view/types";
import { fail, ok, type AdminResult } from "./result";
import { isRecordNotFound, type Db } from "./tx";

export type StreetViewOutcome = "saved" | "removed";

export interface StreetViewChange {
  slug: string;
  outcome: StreetViewOutcome;
}

const NO_PLACE = "Yapı bulunamadı.";

async function write(db: Db, placeId: string, point: StreetViewPoint, outcome: StreetViewOutcome): Promise<AdminResult<StreetViewChange>> {
  try {
    const place = await db.place.update({ where: { id: placeId }, data: columnsFromPoint(point), select: { slug: true } });
    return ok({ slug: place.slug, outcome });
  } catch (error) {
    if (isRecordNotFound(error)) return fail("NOT_FOUND", NO_PLACE);
    throw error;
  }
}

/** The point must already be validated (`parseStreetViewForm`); the service stores it as it is. */
export function saveStreetView(db: Db, placeId: string, point: StreetViewPoint): Promise<AdminResult<StreetViewChange>> {
  return write(db, placeId, point, "saved");
}

/** All six columns back to empty: the place has no Street View any more. */
export function removeStreetView(db: Db, placeId: string): Promise<AdminResult<StreetViewChange>> {
  return write(db, placeId, EMPTY_STREET_VIEW, "removed");
}
