// Audio for a translation: generate (mock now, API providers in T15b), upload a MP3 made elsewhere, or remove it
// (T15a, ADR-019). One row = one audio file, kept in `PlaceTranslation.audio*`.
//
// "Current" means audioTextHash equals the hash of the text that is READ today (src/lib/tts/script.ts). So when the
// Turkish text changes, its audio is stale at once; English becomes stale when its re-translation changes its text.
// Relative imports and a `db` parameter on purpose, like src/server/admin: Vitest runs this against a fake database.
import { ContentStatus } from "../../generated/prisma/enums";
import { buildSpeechScript, hashSpeechText, TtsError } from "../../lib/tts";
import { describeError } from "../../lib/tts/redact";
import type { AudioStorage } from "../../lib/tts/storage";
import type { GeneratingTtsProvider, ManualTtsProvider, UploadedFile, TtsAudio } from "../../lib/tts/types";
import { fail, ok, type AdminResult } from "../admin/result";
import { serializable, type Db, type Tx } from "../admin/tx";

export type AudioOutcome = "generated" | "unchanged" | "uploaded" | "removed";

export interface AudioChange {
  slug: string;
  outcome: AudioOutcome;
}

interface Target {
  placeId: string;
  locale: string;
}

type Client = Db | Tx;

interface Row {
  id: string;
  status: ContentStatus;
  title: string;
  summary: string | null;
  body: string;
  audioUrl: string | null;
  audioTextHash: string | null;
}

async function readRow(client: Client, { placeId, locale }: Target): Promise<{ slug: string; row: Row } | null> {
  const place = await client.place.findUnique({ where: { id: placeId }, select: { slug: true } });
  if (!place) return null;
  const row = await client.placeTranslation.findUnique({
    where: { placeId_locale: { placeId, locale } },
    select: { id: true, status: true, title: true, summary: true, body: true, audioUrl: true, audioTextHash: true },
  });
  return row ? { slug: place.slug, row } : null;
}

const NOT_FOUND = "Bu dilde metin bulunamadı.";
const CHANGED = "Metin siz sayfayı açtıktan sonra değişti; ses kaydedilmedi. Sayfayı yenileyip tekrar deneyin.";

function messageOf(error: unknown): string {
  // TtsError messages are written by us and key-free. Anything else is not shown.
  return error instanceof TtsError ? error.message : "Beklenmeyen ses hatası.";
}

function logUnexpected(what: string, error: unknown): void {
  // Name + message, with URLs, tokens and connection strings masked (ADR-020 §8). Never the stack. Name alone ("Error")
  // made a broken BLOB_READ_WRITE_TOKEN hard to find.
  console.error(`[tts] ${what}: ${describeError(error)}`);
}

/** Deleting a file is housekeeping: a failure must never turn a finished change into an error. */
async function removeQuietly(storage: AudioStorage, url: string | null): Promise<void> {
  if (!url) return;
  try {
    await storage.remove(url);
  } catch (error) {
    logUnexpected("could not delete an audio file", error);
  }
}

/**
 * The one place that stores audio. Order matters: the file is uploaded first, then the row is updated in a Serializable
 * transaction that re-reads the text. If the text changed meanwhile (`expectedHash` no longer matches) nothing is
 * saved and the new file is deleted; the old file is deleted only after the row points at the new one.
 */
async function storeAudio(db: Db, storage: AudioStorage, target: Target, audio: TtsAudio, expectedHash: string, requireNoAudio = false): Promise<AdminResult<string>> {
  let url: string;
  try {
    ({ url } = await storage.put(`${target.placeId}-${target.locale}`, audio.bytes));
  } catch (error) {
    if (!(error instanceof TtsError)) logUnexpected("storage put failed", error);
    return fail("AUDIO_FAILED", error instanceof TtsError ? error.message : "Ses dosyası depoya yazılamadı.");
  }

  let previousUrl: string | null = null;
  let saved: AdminResult<string>;
  try {
    saved = await serializable<string>(db, async (tx) => {
      const current = await readRow(tx, target);
      if (!current) return fail("NOT_FOUND", NOT_FOUND);
      if (hashSpeechText(current.row) !== expectedHash) return fail("CONFLICT", CHANGED);
      // Bulk "missing" mode: someone else voiced it while we were generating; never replace their file.
      if (requireNoAudio && current.row.audioUrl) return fail("CONFLICT", "Bu dil için ses bu arada başka biri tarafından eklendi; yenisi kaydedilmedi.");
      previousUrl = current.row.audioUrl;
      await tx.placeTranslation.update({
        where: { id: current.row.id },
        data: { audioUrl: url, audioTextHash: expectedHash, audioDurationMs: audio.durationMs, audioVoice: audio.voice },
      });
      return ok(current.slug);
    });
  } catch (error) {
    logUnexpected("saving audio failed", error);
    saved = fail("AUDIO_FAILED", "Ses kaydedilemedi (veritabanı hatası).");
  }

  if (!saved.ok) {
    await removeQuietly(storage, url);
    return saved;
  }
  if (previousUrl !== url) await removeQuietly(storage, previousUrl);
  return saved;
}

/**
 * How `generateAudio` treats audio that is already there (T30, ADR-028):
 *  - "auto" (default, the single-place button): generate when there is none or it is out of date; current audio is kept.
 *  - "missing": the bulk page. Only a PUBLISHED translation WITHOUT any audio is voiced; existing audio (even out of date)
 *    is never touched, so a bulk run can not overwrite or double-pay anything.
 *  - "regenerate": the bulk page's separate, confirmed action. Voices a PUBLISHED translation again even if its audio is
 *    current (the old file is deleted after the new one is saved); with no audio yet it is refused.
 */
export type GenerateMode = "auto" | "missing" | "regenerate";

/**
 * "Generate audio" with a generating provider. In the default mode, if the stored audio is already current for the text,
 * the provider is NOT called: audio is made once per text (ADR-009), so unchanged text costs nothing.
 */
export async function generateAudio(
  db: Db,
  provider: GeneratingTtsProvider,
  storage: AudioStorage,
  target: Target,
  mode: GenerateMode = "auto",
): Promise<AdminResult<AudioChange>> {
  const found = await readRow(db, target);
  if (!found) return fail("NOT_FOUND", NOT_FOUND);
  const hash = hashSpeechText(found.row);
  if (mode !== "auto" && found.row.status !== ContentStatus.PUBLISHED) {
    return fail("INVALID_TRANSITION", "Yalnızca yayındaki metinler için toplu ses üretilir.");
  }
  if (mode === "missing" && found.row.audioUrl) return ok({ slug: found.slug, outcome: "unchanged" });
  if (mode === "regenerate" && !found.row.audioUrl) return fail("NOT_FOUND", "Bu dilde yeniden üretilecek bir ses yok.");
  if (mode === "auto" && found.row.audioUrl && found.row.audioTextHash === hash) {
    return ok({ slug: found.slug, outcome: "unchanged" });
  }

  let audio: TtsAudio;
  try {
    audio = await provider.generate(buildSpeechScript(found.row), { locale: target.locale });
  } catch (error) {
    if (!(error instanceof TtsError)) logUnexpected("provider failed", error);
    return fail("AUDIO_FAILED", messageOf(error));
  }

  const stored = await storeAudio(db, storage, target, audio, hash, mode === "missing");
  return stored.ok ? ok({ slug: stored.value, outcome: "generated" }) : stored;
}

export interface UploadInput extends Target {
  file: UploadedFile;
  /** The text hash the admin saw when the page was opened: the upload is only saved for THAT text. */
  expectedTextHash: string;
  /** Optional note about how it was made, e.g. "VoxCPM2". */
  note?: string;
}

/** "Upload MP3": checks type, size and bytes (manual-upload provider), then stores it for the text the admin was looking at. */
export async function uploadAudio(
  db: Db,
  provider: ManualTtsProvider,
  storage: AudioStorage,
  input: UploadInput,
): Promise<AdminResult<AudioChange>> {
  let audio: TtsAudio;
  try {
    audio = provider.accept(input.file, input.note);
  } catch (error) {
    const message = messageOf(error);
    return fail("VALIDATION", message, { file: message });
  }

  const found = await readRow(db, input);
  if (!found) return fail("NOT_FOUND", NOT_FOUND);
  if (hashSpeechText(found.row) !== input.expectedTextHash) return fail("CONFLICT", CHANGED);

  const stored = await storeAudio(db, storage, input, audio, input.expectedTextHash);
  return stored.ok ? ok({ slug: stored.value, outcome: "uploaded" }) : stored;
}

/** "Remove audio": forgets the file in the row first, then deletes it from storage. */
export async function removeAudio(db: Db, storage: AudioStorage, target: Target): Promise<AdminResult<AudioChange>> {
  let previousUrl: string | null = null;
  let slug = "";
  let result: AdminResult<AudioChange>;
  try {
    result = await serializable<AudioChange>(db, async (tx) => {
      const current = await readRow(tx, target);
      if (!current) return fail("NOT_FOUND", NOT_FOUND);
      slug = current.slug;
      previousUrl = current.row.audioUrl;
      if (!previousUrl) return ok({ slug, outcome: "unchanged" });
      await tx.placeTranslation.update({
        where: { id: current.row.id },
        data: { audioUrl: null, audioTextHash: null, audioDurationMs: null, audioVoice: null },
      });
      return ok({ slug, outcome: "removed" });
    });
  } catch (error) {
    logUnexpected("removing audio failed", error);
    return fail("AUDIO_FAILED", "Ses kaldırılamadı (veritabanı hatası).");
  }
  if (result.ok && result.value.outcome === "removed") await removeQuietly(storage, previousUrl);
  return result;
}
