// Public DTO types of the places data layer (ROADMAP T3). Pages (T7+) are written against these types,
// never against Prisma models.
//
// DTOs are plain JSON-friendly objects (Decimal -> number, Date -> ISO string) so they can be cached with
// `'use cache'` and passed to client components such as the map.
import type { Locale } from "@/lib/i18n/config";
import type { StreetViewPoint } from "@/lib/street-view/types";

// Single source of truth for these enums is prisma/schema.prisma.
export type { PlaceCategory, SourceType } from "@/generated/prisma/enums";
import type { PlaceCategory, SourceType } from "@/generated/prisma/enums";

export type { Locale };

/** A reference backing a place's content. Shown as the "Sources" list on the place page. */
export interface SourceDTO {
  type: SourceType;
  title: string;
  author: string | null;
  publisher: string | null;
  year: number | null;
  url: string | null;
  /** Page or section, e.g. "pp. 112–118". */
  locator: string | null;
  note: string | null;
}

export interface PlaceLocationDTO {
  latitude: number;
  longitude: number;
}

/** One photo of a place in the language of the page (ADR-027). */
export interface PlaceImageDTO {
  url: string;
  /** Alt text in this language; null while it is not translated yet (the page then uses the building's title). */
  alt: string | null;
  /** Credit line, e.g. "Foto: X, CC BY-SA 4.0". */
  credit: string;
  /** Optional https link to the photo's source or licence page. */
  sourceUrl: string | null;
  width: number | null;
  height: number | null;
}

/**
 * Where the Google Street View iframe of a place looks (T33, ADR-029). Same shape as the admin form: a panorama id and / or a
 * coordinate pair, plus optional heading, pitch and field of view. Only a value that can show something is ever public.
 */
export type PlaceStreetViewDTO = StreetViewPoint;

/** What list pages, cards and map markers need. */
export interface PlaceSummaryDTO {
  slug: string;
  /** The locale this text is in (the requested one; there is no silent fallback). */
  locale: Locale;
  title: string;
  summary: string | null;
  /** Localized period text, e.g. "12. yüzyıl" / "12th century". */
  period: string | null;
  category: PlaceCategory;
  /** URL of the first photo (the cover), or null. Derived from `images` (ADR-027). */
  coverImageUrl: string | null;
  /**
   * The three photo texts are optional only so fixtures written before ADR-026 keep compiling; `toSummary` always sets them.
   * Alt text of the cover photo in this locale. Null (no photo, or not translated yet): show the title instead.
   */
  coverImageAlt?: string | null;
  /** Photo credit line, e.g. "Foto: X, CC BY-SA 4.0". Set whenever `coverImageUrl` is set (ADR-026). */
  coverImageCredit?: string | null;
  /** Optional https link to the photo's source or licence page. */
  coverImageSourceUrl?: string | null;
  /**
   * All photos of the place in order (0 to 5); the first one is the cover and is also given by the three `coverImage*`
   * fields above. Optional only so fixtures written before ADR-027 keep compiling; `toSummary` always sets it.
   */
  images?: PlaceImageDTO[];
  /** Null when the place has no coordinates yet. Pass to `getDirectionsUrl()` in `src/lib/maps.ts`. */
  location: PlaceLocationDTO | null;
  /** True => the UI must show the "Machine-translated" label (AGENTS.md §8). */
  isMachineTranslated: boolean;
  /**
   * The place's Street View point, or null when it has none (T33, ADR-029). Optional only so fixtures written before T33 keep
   * compiling; `toSummary` always sets it. The 3D explore page (T34) can use it as it is. It is not part of the offline
   * fingerprint (`manifestVersion`): Street View is never saved offline, so changing it must not make saved places "out of date".
   */
  streetView?: PlaceStreetViewDTO | null;
}

export interface PlaceAudioDTO {
  url: string;
  durationMs: number | null;
}

/** Everything the place detail page needs. */
export interface PlaceDetailDTO extends PlaceSummaryDTO {
  /** Markdown. */
  body: string;
  builtYearFrom: number | null;
  builtYearTo: number | null;
  /** Null until TTS audio exists for this translation (T15) and while the audio is out of date for the text (ADR-019). */
  audio: PlaceAudioDTO | null;
  /** Always at least one entry: places without sources are never returned. */
  sources: SourceDTO[];
  /** ISO 8601. */
  publishedAt: string;
}

/** One saveable place for "save offline" (T18, ADR-022). Same shape as `ManifestEntry` in `src/lib/offline/config.ts`. */
export interface OfflineManifestEntryDTO {
  slug: string;
  locale: Locale;
  /** Page path, e.g. `/tr/places/mardin-ulu-camii`. */
  path: string;
  title: string;
  /** Fingerprint of everything visible or audible; differs whenever a saved copy is out of date. */
  version: string;
  audio: PlaceAudioDTO | null;
  /** The photos in order, only those that are files of our own Blob store (the only place the service worker may cache them from). */
  imageUrls?: string[];
}

/** Which locales a place is publicly published in (QR route, sitemap). */
export interface PlacePublicationDTO {
  slug: string;
  locales: Locale[];
  /** ISO 8601, latest publish/update among its published translations. */
  lastModified: string;
}
