"use server";

// Server actions for places, their text and their citations (T12). Every action starts with `await requireAdmin()`:
// an action is a public POST endpoint, so it must check the session itself (a test enforces this, see guard-coverage.test.ts).
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  createPlace,
  createSource,
  invalidateAfterAction,
  linkSource,
  parseLinkForm,
  parsePlaceForm,
  parseSourceForm,
  unlinkSource,
  updatePlace,
} from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { adminDb } from "../_lib/db";
import { NO_DATABASE_STATE, failureState, formString, successState, type FormState } from "../_lib/form-state";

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

  // If the text is published this is what makes the change visible on the public site right away.
  invalidateAfterAction([updated.value.slug, updated.value.previousSlug]);
  refresh();
  return successState("Kaydedildi.");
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
