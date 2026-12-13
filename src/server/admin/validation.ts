// Input validation for admin forms and the status API (ADR-017). Server-side: the browser's own checks are not trusted.
// Messages are Turkish because the admin UI is Turkish. Relative imports on purpose (no Vitest alias config).
import { z } from "zod";
import { ContentStatus, PlaceCategory, SourceType } from "../../generated/prisma/enums";
import { PANO_ID_PATTERN, STREET_VIEW_LIMITS, type StreetViewPoint } from "../../lib/street-view/types";
import { fail, ok, type AdminResult } from "./result";

// Same pattern as the QR route (src/app/p/[slug]/route.ts) and the importer: a slug that passes here is a valid /p/{slug}.
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ---------- helpers ----------

/** Text field from a form: always a string ("" when absent or a file). */
function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** "" -> null, "37,31" or "37.31" -> number, anything else -> NaN (which the schema rejects with a clear message). */
function numberField(formData: FormData, key: string): number | null {
  const raw = field(formData, key).trim().replace(",", ".");
  return raw === "" ? null : Number(raw);
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `En fazla ${max} karakter olabilir.`)
    .transform((value) => (value === "" ? null : value));

const optionalNumber = (label: string, min: number, max: number, integer = false) => {
  const base = z.number({ error: `${label}: geçerli bir sayı girin.` });
  return (integer ? base.int(`${label}: tam sayı olmalı.`) : base)
    .min(min, `${label}: en az ${min} olabilir.`)
    .max(max, `${label}: en fazla ${max} olabilir.`)
    .nullable();
};

/** Textarea text: Windows line endings become "\n" (stable hashes later, ADR-009), outer blank space is dropped. */
const requiredBlock = (label: string, max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    .refine((value) => value.length > 0, `${label} boş olamaz.`)
    .refine((value) => value.length <= max, `${label} en fazla ${max} karakter olabilir.`);

/** Runs a schema and turns the first problem of each field into a `fieldErrors` entry. */
export function validate<S extends z.ZodType>(schema: S, raw: unknown): AdminResult<z.output<S>> {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return ok(parsed.data);
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return fail("VALIDATION", "Formda düzeltilmesi gereken alanlar var.", fieldErrors);
}

// ---------- place + canonical (Turkish) text ----------

export const placeSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Slug boş olamaz.")
      .max(80, "Slug en fazla 80 karakter olabilir.")
      .regex(SLUG_PATTERN, "Slug yalnızca küçük harf, rakam ve tire içerebilir (örn. ulu-cami)."),
    category: z.enum(PlaceCategory, { error: "Geçerli bir kategori seçin." }),
    latitude: optionalNumber("Enlem", -90, 90),
    longitude: optionalNumber("Boylam", -180, 180),
    builtYearFrom: optionalNumber("Yapım yılı (başlangıç)", -3000, 2100, true),
    builtYearTo: optionalNumber("Yapım yılı (bitiş)", -3000, 2100, true),
    title: z.string().trim().min(1, "Başlık boş olamaz.").max(200, "Başlık en fazla 200 karakter olabilir."),
    summary: optionalText(600),
    body: requiredBlock("Hikâye", 50_000),
    period: optionalText(120),
  })
  .superRefine((value, ctx) => {
    if ((value.latitude === null) !== (value.longitude === null)) {
      ctx.addIssue({ code: "custom", path: ["longitude"], message: "Enlem ve boylam birlikte girilmeli." });
    }
    if (value.builtYearFrom !== null && value.builtYearTo !== null && value.builtYearFrom > value.builtYearTo) {
      ctx.addIssue({
        code: "custom",
        path: ["builtYearTo"],
        message: "Bitiş yılı başlangıç yılından önce olamaz.",
      });
    }
  });

export type PlaceInput = z.output<typeof placeSchema>;

export function parsePlaceForm(formData: FormData): AdminResult<PlaceInput> {
  return validate(placeSchema, {
    slug: field(formData, "slug"),
    category: field(formData, "category"),
    latitude: numberField(formData, "latitude"),
    longitude: numberField(formData, "longitude"),
    builtYearFrom: numberField(formData, "builtYearFrom"),
    builtYearTo: numberField(formData, "builtYearTo"),
    title: field(formData, "title"),
    summary: field(formData, "summary"),
    body: field(formData, "body"),
    period: field(formData, "period"),
  });
}

// ---------- Street View point (T33, ADR-029) ----------

const NEEDS_POSITION = "Panorama kimliği ya da enlem ile boylam birlikte girilmeli.";
const EMPTY_POINT = "Street View bilgisi boş. Kaldırmak için \"Kaldır\" düğmesini kullanın.";

export const streetViewSchema = z
  .object({
    panoId: z
      .string()
      .trim()
      .refine((value) => value === "" || PANO_ID_PATTERN.test(value), "Panorama kimliği yalnızca harf, rakam, - ve _ içerebilir (10-200 karakter).")
      .transform((value) => (value === "" ? null : value)),
    latitude: optionalNumber("Enlem", STREET_VIEW_LIMITS.latitude.min, STREET_VIEW_LIMITS.latitude.max),
    longitude: optionalNumber("Boylam", STREET_VIEW_LIMITS.longitude.min, STREET_VIEW_LIMITS.longitude.max),
    heading: optionalNumber("Yön", STREET_VIEW_LIMITS.heading.min, STREET_VIEW_LIMITS.heading.max),
    pitch: optionalNumber("Eğim", STREET_VIEW_LIMITS.pitch.min, STREET_VIEW_LIMITS.pitch.max),
    fov: optionalNumber("Görüş açısı", STREET_VIEW_LIMITS.fov.min, STREET_VIEW_LIMITS.fov.max),
  })
  .superRefine((value, ctx) => {
    if ((value.latitude === null) !== (value.longitude === null)) {
      ctx.addIssue({ code: "custom", path: ["longitude"], message: "Enlem ve boylam birlikte girilmeli." });
      return;
    }
    const hasPosition = value.panoId !== null || value.latitude !== null;
    const hasAngle = value.heading !== null || value.pitch !== null || value.fov !== null;
    if (!hasPosition && !hasAngle) ctx.addIssue({ code: "custom", path: ["panoId"], message: EMPTY_POINT });
    else if (!hasPosition) ctx.addIssue({ code: "custom", path: ["panoId"], message: NEEDS_POSITION });
  });

export function parseStreetViewForm(formData: FormData): AdminResult<StreetViewPoint> {
  return validate(streetViewSchema, {
    panoId: field(formData, "panoId"),
    latitude: numberField(formData, "latitude"),
    longitude: numberField(formData, "longitude"),
    heading: numberField(formData, "heading"),
    pitch: numberField(formData, "pitch"),
    fov: numberField(formData, "fov"),
  });
}

// ---------- sources and citations ----------

export const sourceSchema = z.object({
  type: z.enum(SourceType, { error: "Geçerli bir kaynak türü seçin." }),
  title: z.string().trim().min(1, "Başlık boş olamaz.").max(300, "Başlık en fazla 300 karakter olabilir."),
  author: optionalText(200),
  publisher: optionalText(200),
  year: optionalNumber("Yıl", 0, 2100, true),
  url: z
    .string()
    .trim()
    .max(2000, "Bağlantı en fazla 2000 karakter olabilir.")
    .refine((value) => value === "" || isHttpUrl(value), "Bağlantı http:// veya https:// ile başlamalı.")
    .transform((value) => (value === "" ? null : value)),
  accessedAt: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))),
      "Erişim tarihi GG.AA.YYYY biçiminde geçerli bir tarih olmalı.",
    )
    .transform((value) => (value === "" ? null : new Date(`${value}T00:00:00Z`))),
  notes: optionalText(2000),
});

export type SourceInput = z.output<typeof sourceSchema>;

export function parseSourceForm(formData: FormData): AdminResult<SourceInput> {
  return validate(sourceSchema, {
    type: field(formData, "type"),
    title: field(formData, "title"),
    author: field(formData, "author"),
    publisher: field(formData, "publisher"),
    year: numberField(formData, "year"),
    url: field(formData, "url"),
    accessedAt: field(formData, "accessedAt"),
    notes: field(formData, "notes"),
  });
}

/** The page/section and note of one citation (PlaceSource). */
export const linkSchema = z.object({
  locator: optionalText(200),
  note: optionalText(1000),
});

export type LinkInput = z.output<typeof linkSchema>;

export function parseLinkForm(formData: FormData): AdminResult<LinkInput> {
  return validate(linkSchema, { locator: field(formData, "locator"), note: field(formData, "note") });
}

// ---------- status API ----------

export const statusBodySchema = z.object({
  status: z.enum(ContentStatus, { error: "status DRAFT, IN_REVIEW, PUBLISHED veya ARCHIVED olmalı." }),
});

export function parseStatusBody(body: unknown): AdminResult<ContentStatus> {
  const result = validate(statusBodySchema, body);
  return result.ok ? ok(result.value.status) : result;
}
