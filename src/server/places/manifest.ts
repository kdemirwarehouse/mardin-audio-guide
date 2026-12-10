// Offline manifest entries (T18, ADR-022): what a device needs to know to save a place and to notice that it changed.
// Pure functions on the public DTO, so everything listed here is already cleared for visitors (AGENTS.md §8).
import { createHash } from "node:crypto";
import { isBlobCoverUrl } from "../../lib/tts/blob-url";
import type { OfflineManifestEntryDTO, PlaceDetailDTO } from "./types";

/**
 * A short fingerprint of everything a visitor can see or hear for this place. It changes when the text, the sources,
 * the cover, the machine-translation label or the audio change, so a saved copy is re-downloaded exactly then.
 * It is NOT `updatedAt`: that column also moves for edits nobody sees, and sources live in another table.
 */
export function manifestVersion(place: PlaceDetailDTO): string {
  return createHash("sha256").update(JSON.stringify(place)).digest("hex").slice(0, 16);
}

export function toManifestEntry(place: PlaceDetailDTO): OfflineManifestEntryDTO {
  return {
    slug: place.slug,
    locale: place.locale,
    path: `/${place.locale}/places/${place.slug}`,
    title: place.title,
    version: manifestVersion(place),
    audio: place.audio ? { url: place.audio.url, durationMs: place.audio.durationMs } : null,
    coverImageUrl: place.coverImageUrl && isBlobCoverUrl(place.coverImageUrl) ? place.coverImageUrl : null,
  };
}
