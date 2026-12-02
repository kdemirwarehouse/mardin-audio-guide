"use server";

// Server actions for sources (T12). Every action starts with `await requireAdmin()` (see guard-coverage.test.ts).
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createSource, invalidateAfterAction, parseSourceForm, updateSource } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { adminDb } from "../_lib/db";
import { NO_DATABASE_STATE, failureState, formString, successState, type FormState } from "../_lib/form-state";

export async function createSourceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const input = parseSourceForm(formData);
  if (!input.ok) return failureState(input, formData);

  const created = await createSource(db, input.value);
  if (!created.ok) return failureState(created, formData);

  // redirect() ends the action by throwing; keep it last and outside any try/catch.
  redirect(`/admin/sources/${created.value.id}`);
}

export async function updateSourceAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return NO_DATABASE_STATE;

  const input = parseSourceForm(formData);
  if (!input.ok) return failureState(input, formData);

  const updated = await updateSource(db, formString(formData, "sourceId"), input.value);
  if (!updated.ok) return failureState(updated, formData);

  // The public "Sources" list of every place that cites this source has changed.
  invalidateAfterAction(updated.value.slugs);
  refresh();
  return successState("Kaydedildi.");
}
