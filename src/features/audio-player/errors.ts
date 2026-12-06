import type { Locale } from "@/lib/i18n/config";
import { getAudioPlayerCopy } from "./copy";
import type { AudioErrorKind, AudioPlayerError } from "./types";

/**
 * Standard HTMLMediaElement MediaError numeric codes.
 */
const MEDIA_ERR_ABORTED = 1;
const MEDIA_ERR_NETWORK = 2;
const MEDIA_ERR_DECODE = 3;
const MEDIA_ERR_SRC_NOT_SUPPORTED = 4;

/**
 * Classifies an HTMLMediaElement MediaError code into a stable error kind.
 */
export function classifyMediaErrorCode(code: number | null | undefined): AudioErrorKind {
  switch (code) {
    case MEDIA_ERR_ABORTED:
      return "aborted";
    case MEDIA_ERR_NETWORK:
      return "network";
    case MEDIA_ERR_DECODE:
      return "decode";
    case MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "unsupported";
    default:
      return "playback";
  }
}

/**
 * Maps a classified error kind to a calm, localized user-facing message.
 */
export function createAudioError(kind: AudioErrorKind, locale: Locale): AudioPlayerError {
  const copy = getAudioPlayerCopy(locale);

  switch (kind) {
    case "network":
      return { kind, message: copy.errorNetwork };
    case "decode":
      return { kind, message: copy.errorDecode };
    case "unsupported":
      return { kind, message: copy.errorUnsupported };
    case "aborted":
    case "playback":
    default:
      return { kind, message: copy.errorPlayback };
  }
}

/**
 * Maps an `HTMLAudioElement.error` object (if present) into a localized `AudioPlayerError`.
 */
export function mapMediaError(
  mediaError: { code?: number } | null | undefined,
  locale: Locale,
): AudioPlayerError {
  const kind = classifyMediaErrorCode(mediaError?.code);
  return createAudioError(kind, locale);
}
