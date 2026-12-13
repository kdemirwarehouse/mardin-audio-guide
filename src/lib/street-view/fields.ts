// The admin form's text fields <-> a StreetViewPoint (T33, ADR-029). Pure, so the browser form and its tests share it.
// The server never trusts these: `parseStreetViewForm` validates the submitted fields again.
import { parseStreetViewLink } from "./parse";
import type { StreetViewPoint } from "./types";

export interface StreetViewFields {
  panoId: string;
  latitude: string;
  longitude: string;
  heading: string;
  pitch: string;
  fov: string;
}

export const EMPTY_FIELDS: StreetViewFields = { panoId: "", latitude: "", longitude: "", heading: "", pitch: "", fov: "" };

function text(value: number | string | null): string {
  return value === null ? "" : String(value);
}

export function fieldsFromPoint(point: StreetViewPoint): StreetViewFields {
  return {
    panoId: text(point.panoId),
    latitude: text(point.latitude),
    longitude: text(point.longitude),
    heading: text(point.heading),
    pitch: text(point.pitch),
    fov: text(point.fov),
  };
}

/** "" -> null, "37,31" or "37.31" -> number, anything that is not a number -> null (the server reports it on save). */
function numberOrNull(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (trimmed === "") return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}

export function pointFromFields(fields: StreetViewFields): StreetViewPoint {
  const panoId = fields.panoId.trim();
  return {
    panoId: panoId === "" ? null : panoId,
    latitude: numberOrNull(fields.latitude),
    longitude: numberOrNull(fields.longitude),
    heading: numberOrNull(fields.heading),
    pitch: numberOrNull(fields.pitch),
    fov: numberOrNull(fields.fov),
  };
}

export type LinkReading =
  /** Nothing pasted (or only blanks): clear any earlier message. */
  | { kind: "empty" }
  /** A Street View link: all six fields are replaced (a value the link lacks must not keep an older value). */
  | { kind: "filled"; fields: StreetViewFields; point: StreetViewPoint }
  /** Not usable: the fields stay as they are and `message` (Turkish) tells why and what to paste instead. */
  | { kind: "problem"; message: string };

export function readPastedLink(input: string): LinkReading {
  if (input.trim() === "") return { kind: "empty" };
  const result = parseStreetViewLink(input);
  if (!result.ok) return { kind: "problem", message: result.message };
  return { kind: "filled", fields: fieldsFromPoint(result.point), point: result.point };
}
