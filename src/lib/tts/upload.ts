// The "manual upload" provider (T15a, ADR-019): the admin makes the MP3 outside the app (e.g. with VoxCPM2 in Colab)
// and uploads it. Nothing is generated here; we only make sure the file really is a small MP3.
import { looksLikeMp3 } from "./mp3";
import { TtsError, type ManualTtsProvider, type TtsAudio, type UploadedFile } from "./types";

/**
 * 4 MB. Vercel Functions reject request bodies above 4.5 MB, and the form carries a little more than the file.
 * (About 4 minutes at 128 kbps; a longer story needs a lower bitrate or a direct-to-Blob upload later.)
 */
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

const ACCEPTED_TYPES = new Set(["audio/mpeg", "audio/mp3", "audio/x-mpeg", "audio/mpeg3"]);
const NOTE_MAX = 80;

/** Throws a TtsError with a Turkish message the admin can act on. Checks size, claimed type / extension, then the bytes. */
export function validateMp3Upload(file: UploadedFile): void {
  if (file.size <= 0 || file.bytes.length === 0) throw new TtsError("EMPTY_FILE", "Dosya boş.");
  if (file.size > MAX_AUDIO_BYTES || file.bytes.length > MAX_AUDIO_BYTES) {
    throw new TtsError("TOO_LARGE", "Dosya çok büyük: en fazla 4 MB yüklenebilir. Daha düşük bit hızıyla yeniden dışa aktarın.");
  }
  const type = file.type.trim().toLowerCase();
  const typeOk = ACCEPTED_TYPES.has(type) || (type === "" && /\.mp3$/i.test(file.name));
  if (!typeOk) throw new TtsError("INVALID_FILE", "Yalnızca MP3 (audio/mpeg) dosyası yüklenebilir.");
  if (!looksLikeMp3(file.bytes)) throw new TtsError("INVALID_FILE", "Dosya geçerli bir MP3 gibi görünmüyor.");
}

/** Keeps the note short and single-line; it ends up in `audioVoice` and on screen. */
export function cleanVoiceNote(note: string | undefined): string {
  return (note ?? "").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
}

export function createManualUploadProvider(): ManualTtsProvider {
  return {
    mode: "manual",
    kind: "manual-upload",
    id: "manual-upload",
    accept(file, note): TtsAudio {
      validateMp3Upload(file);
      const cleaned = cleanVoiceNote(note);
      return {
        bytes: file.bytes,
        contentType: "audio/mpeg",
        durationMs: null,
        voice: cleaned ? `manual-upload:${cleaned}` : "manual-upload",
      };
    },
  };
}
