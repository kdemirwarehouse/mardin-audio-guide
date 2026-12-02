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
  unlinkSource,
  updatePlace,
} from "@/server/admin";
import { getTranslator } from "@/lib/translation";
import { requireAdmin } from "@/server/auth";
import { describeSync, syncMachineTranslations } from "@/server/translation";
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
