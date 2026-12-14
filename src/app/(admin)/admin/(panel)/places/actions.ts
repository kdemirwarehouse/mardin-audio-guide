"use server";

// Server actions for places, their text and their citations (T12). Every action starts with `await requireAdmin()`:
// an action is a public POST endpoint, so it must check the session itself (a test enforces this, see guard-coverage.test.ts).
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  changeCanonicalStatus,
  createPlace,
  createSource,
  invalidateAfterAction,
  linkSource,
  parseLinkForm,
  parsePlaceForm,
  parseSourceForm,
  parseStatusBody,
  parseStreetViewForm,
  removeStreetView,
  saveStreetView,
  unlinkSource,
  updatePlace,
} from "@/server/admin";
import { getCoverStorage, MAX_IMAGE_BYTES, type UploadedImage } from "@/lib/images";
import { isLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/translation";
import {
  createManualUploadProvider,
  getAudioStorage,
  getTtsProvider,
  MAX_AUDIO_BYTES,
  type UploadedFile,
} from "@/lib/tts";
import { requireAdmin } from "@/server/auth";
import { addImage, importCommonsPhoto, moveImage, removeImage, updateImage, type GalleryChange } from "@/server/gallery";
import { describeSync, syncMachineTranslations } from "@/server/translation";
import { generateAudio, removeAudio, uploadAudio, type AudioChange } from "@/server/tts";
import type { AdminResult } from "@/server/admin";
import { ContentStatus } from "@/generated/prisma/enums";
import { adminDb } from "../_lib/db";
import { NO_DATABASE_STATE, failureState, formString, successState, type FormState } from "../_lib/form-state";
import { STATUS_LABELS } from "../_lib/labels";

export async function createPlaceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const input = parsePlaceForm(formData);
  if (!input.ok) return failureState(input, formData);

  const created = await createPlace(db, input.value);
  if (!created.ok) return failureState(created, formData);

  invalidateAfterAction([created.value.slug]);
  // redirect() ends the action by throwing; keep it last and outside any try/catch.
  redirect(`/admin/places/${created.value.id}`);
}

export async function updatePlaceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const input = parsePlaceForm(formData);
  if (!input.ok) return failureState(input, formData);

  const updated = await updatePlace(db, formString(formData, "placeId"), input.value, admin);
  if (!updated.ok) return failureState(updated, formData);

  // If the Turkish text is published, its English translation is refreshed now (a no-op when the text did not change).
  // The Turkish save is already committed: a translation problem is reported below, it never undoes the save.
  const translation = await syncMachineTranslations(db, getTranslator(), { placeId: updated.value.id, admin });
  const note = describeSync(translation);

  // If the text is published this is what makes the change visible on the public site right away.
  invalidateAfterAction([updated.value.slug, updated.value.previousSlug]);
  refresh();
  return { ok: note.ok, message: note.message ? `Kaydedildi. ${note.message}` : "Kaydedildi." };
}

/** Links an existing source to a place, or edits the page/section and note of an existing link. */
export async function linkSourceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const link = parseLinkForm(formData);
  if (!link.ok) return failureState(link, formData);

  const linked = await linkSource(db, {
    placeId: formString(formData, "placeId"),
    sourceId: formString(formData, "sourceId"),
    ...link.value,
  });
  if (!linked.ok) return failureState(linked, formData);

  invalidateAfterAction([linked.value.slug]);
  refresh();
  return successState("Kaynak bağlantısı kaydedildi.");
}

export async function unlinkSourceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const unlinked = await unlinkSource(db, {
    placeId: formString(formData, "placeId"),
    sourceId: formString(formData, "sourceId"),
  });
  if (!unlinked.ok) return failureState(unlinked);

  invalidateAfterAction([unlinked.value.slug]);
  refresh();
  return successState("Kaynak çözüldü.");
}

/** Creates a new source and links it to the place in one step. */
export async function createAndLinkSourceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const source = parseSourceForm(formData);
  if (!source.ok) return failureState(source, formData);
  const link = parseLinkForm(formData);
  if (!link.ok) return failureState(link, formData);

  const created = await createSource(db, source.value);
  if (!created.ok) return failureState(created, formData);

  const linked = await linkSource(db, {
    placeId: formString(formData, "placeId"),
    sourceId: created.value.id,
    ...link.value,
  });
  if (!linked.ok) return failureState(linked, formData);

  invalidateAfterAction([linked.value.slug]);
  refresh();
  return successState("Kaynak oluşturuldu ve bağlandı.");
}

/**
 * Moves the canonical text to a new status: send to review, publish, unpublish, archive, back to draft.
 * The rules (including "no source, no publication") are enforced by changeCanonicalStatus, not here.
 */
export async function changeStatusAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const target = parseStatusBody({ status: formString(formData, "to") });
  if (!target.ok) return failureState(target);

  const changed = await changeCanonicalStatus(db, {
    placeId: formString(formData, "placeId"),
    to: target.value,
    admin,
  });
  if (!changed.ok) return failureState(changed);

  // Publishing Turkish text creates / refreshes its English translation (ADR-018). The Turkish change is committed
  // already, so a failing translation is reported but cannot undo it. Unpublishing needs nothing here: the status
  // service already took the other locales down.
  const translation =
    changed.value.to === ContentStatus.PUBLISHED
      ? await syncMachineTranslations(db, getTranslator(), { placeId: changed.value.placeId, admin })
      : null;
  const note = translation ? describeSync(translation) : { ok: true, message: "" };

  // Publishing and unpublishing must show on the public site (and the QR route) immediately.
  invalidateAfterAction([changed.value.slug]);
  refresh();
  const base = `Durum değişti: ${STATUS_LABELS[changed.value.from]} → ${STATUS_LABELS[changed.value.to]}.`;
  return { ok: note.ok, message: note.message ? `${base} ${note.message}` : base };
}

/** The "retry translation" button: translates the published Turkish text again, even if it did not change. */
export async function retryTranslationAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const result = await syncMachineTranslations(db, getTranslator(), {
    placeId: formString(formData, "placeId"),
    admin,
    force: true,
  });
  if (result.slug === null) return { ok: false, message: "Yapı bulunamadı." };
  if (!result.canonicalPublished) {
    return { ok: false, message: "Türkçe metin yayında değil; çevrilecek bir şey yok." };
  }

  invalidateAfterAction([result.slug]);
  refresh();
  const note = describeSync(result);
  return { ok: note.ok, message: note.message || "Çeviri güncel." };
}

// ---- Audio (T15a, ADR-019) -------------------------------------------------------------------------------------
// The same three rules as everywhere in this file: requireAdmin() first, the service decides, the cache is invalidated after.

const AUDIO_DONE: Record<AudioChange["outcome"], string> = {
  generated: "Deneme sesi (sessiz) üretildi. Gerçek anlatım için MP3 yükleyin.",
  unchanged: "Ses zaten güncel; yeni bir şey yapılmadı.",
  uploaded: "MP3 yüklendi.",
  removed: "Ses kaldırıldı.",
};

function audioState(result: AdminResult<AudioChange>, formData: FormData): FormState {
  if (!result.ok) return failureState(result, formData);
  invalidateAfterAction([result.value.slug]);
  refresh();
  return successState(AUDIO_DONE[result.value.outcome]);
}

function audioTarget(formData: FormData): { placeId: string; locale: string } | null {
  const locale = formString(formData, "locale");
  return isLocale(locale) ? { placeId: formString(formData, "placeId"), locale } : null;
}

const BAD_LOCALE: FormState = { ok: false, message: "Geçersiz dil." };

/** "Generate sound" with the configured generating provider (the silent mock for now; real providers come in T15b). */
export async function generateAudioAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;
  const target = audioTarget(formData);
  if (!target) return BAD_LOCALE;

  return audioState(await generateAudio(db, getTtsProvider(), getAudioStorage(), target), formData);
}

/** "Upload MP3": the file is made outside the app (e.g. Colab). Type, size and bytes are checked by the service, not by the form. */
export async function uploadAudioAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;
  const target = audioTarget(formData);
  if (!target) return BAD_LOCALE;

  const picked = formData.get("file");
  if (!(picked instanceof File) || picked.size === 0) {
    return { ok: false, message: "Bir MP3 dosyası seçin.", fieldErrors: { file: "Bir MP3 dosyası seçin." } };
  }
  // A file over the limit is never read into memory: the validator rejects it on its size alone.
  const bytes = picked.size > MAX_AUDIO_BYTES ? new Uint8Array() : new Uint8Array(await picked.arrayBuffer());
  const file: UploadedFile = { name: picked.name, type: picked.type, size: picked.size, bytes };

  const result = await uploadAudio(db, createManualUploadProvider(), getAudioStorage(), {
    ...target,
    file,
    expectedTextHash: formString(formData, "textHash"),
    note: formString(formData, "note"),
  });
  return audioState(result, formData);
}

export async function removeAudioAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;
  const target = audioTarget(formData);
  if (!target) return BAD_LOCALE;

  return audioState(await removeAudio(db, getAudioStorage(), target), formData);
}

// ---- Photos (T27, ADR-027; the single cover of T26 became the first photo) ------------------------------------------
// The service checks type, size and bytes, cleans the texts, keeps rows and files consistent and enforces the limit of five;
// this layer only reads the form, asks for the other languages' alt texts to follow, and invalidates the public cache.

const GALLERY_DONE: Record<GalleryChange["outcome"], string> = {
  added: "Fotoğraf eklendi.",
  updated: "Fotoğraf bilgileri kaydedildi.",
  moved: "Sıra değişti.",
  removed: "Fotoğraf kaldırıldı.",
  unchanged: "Sıra zaten böyle.",
};

/** After a change of the Turkish alt texts the other languages must follow (a no-op unless the Turkish text is published). */
async function galleryState(
  db: NonNullable<ReturnType<typeof adminDb>>,
  admin: { email: string },
  placeId: string,
  result: AdminResult<GalleryChange>,
  formData: FormData,
): Promise<FormState> {
  if (!result.ok) return failureState(result, formData);
  const note = result.value.altChanged
    ? describeSync(await syncMachineTranslations(db, getTranslator(), { placeId, admin }))
    : { ok: true, message: "" };
  invalidateAfterAction([result.value.slug]);
  refresh();
  const base = GALLERY_DONE[result.value.outcome];
  return { ok: note.ok, message: note.message ? `${base} ${note.message}` : base };
}

/**
 * "Add photo": either a file (with credit written by the admin) or a Wikimedia Commons file page link (credit and source
 * link are filled from Commons). The Turkish alt text is always written by the admin.
 */
export async function addImageAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const placeId = formString(formData, "placeId");
  const commonsLink = formString(formData, "commonsUrl").trim();
  const picked = formData.get("file");
  const hasFile = picked instanceof File && picked.size > 0;
  if (hasFile && commonsLink) {
    const message = "Dosya yükleyin ya da Commons bağlantısı girin; ikisini birden değil.";
    return failureState({ ok: false, code: "VALIDATION", message, fieldErrors: { file: message, commonsUrl: message } }, formData);
  }
  if (!hasFile && !commonsLink) {
    const message = "Bir fotoğraf dosyası seçin veya bir Commons dosya sayfası bağlantısı yapıştırın.";
    return failureState({ ok: false, code: "VALIDATION", message, fieldErrors: { file: message } }, formData);
  }

  let file: UploadedImage;
  let credit = formString(formData, "credit");
  let sourceUrl = formString(formData, "sourceUrl");
  if (commonsLink) {
    const imported = await importCommonsPhoto(commonsLink);
    if (!imported.ok) return failureState(imported, formData);
    ({ file, credit, sourceUrl } = imported.value);
  } else {
    // A file over the limit is never read into memory: the validator rejects it on its size alone.
    const upload = picked as File;
    const bytes = upload.size > MAX_IMAGE_BYTES ? new Uint8Array() : new Uint8Array(await upload.arrayBuffer());
    file = { name: upload.name, type: upload.type, size: upload.size, bytes };
  }

  const result = await addImage(db, getCoverStorage(), { placeId, file, altTr: formString(formData, "altTr"), credit, sourceUrl });
  return galleryState(db, admin, placeId, result, formData);
}

export async function updateImageAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const result = await updateImage(db, {
    imageId: formString(formData, "imageId"),
    altTr: formString(formData, "altTr"),
    credit: formString(formData, "credit"),
    sourceUrl: formString(formData, "sourceUrl"),
  });
  return galleryState(db, admin, formString(formData, "placeId"), result, formData);
}

export async function moveImageAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const direction = formString(formData, "direction");
  if (direction !== "up" && direction !== "down") return { ok: false, message: "Geçersiz yön." };
  const result = await moveImage(db, { imageId: formString(formData, "imageId"), direction });
  return galleryState(db, admin, formString(formData, "placeId"), result, formData);
}

export async function removeImageAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const result = await removeImage(db, getCoverStorage(), formString(formData, "imageId"));
  return galleryState(db, admin, formString(formData, "placeId"), result, formData);
}

// ---- Street View (T33, ADR-029) ----------------------------------------------------------------------------------------
// The fields are validated here on the server (ranges, pano id alphabet, "id or both coordinates"); the browser's own checks and
// its link reader are a convenience, not a guard. Saving or removing must show on the public page at once: the cache is invalidated.

export async function saveStreetViewAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const point = parseStreetViewForm(formData);
  if (!point.ok) return failureState(point, formData);

  const saved = await saveStreetView(db, formString(formData, "placeId"), point.value);
  if (!saved.ok) return failureState(saved, formData);

  invalidateAfterAction([saved.value.slug]);
  refresh();
  return successState("Sokak görünümü kaydedildi.");
}

export async function removeStreetViewAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const removed = await removeStreetView(db, formString(formData, "placeId"));
  if (!removed.ok) return failureState(removed);

  invalidateAfterAction([removed.value.slug]);
  refresh();
  return successState("Sokak görünümü kaldırıldı.");
}
