"use server";

// Server action of the bulk audio page (T30, ADR-028): voices ONE text (one place and language) per call, so each call
// stays under the 300 s limit and the browser can walk through the list, keep going after a failure and retry.
import { isLocale } from "@/lib/i18n/config";
import { getAudioStorage, getTtsProvider, ttsProviderInfo } from "@/lib/tts";
import { invalidateAfterAction } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { generateAudio } from "@/server/tts";
import { adminDb } from "../_lib/db";

export interface BulkAudioResult {
  ok: boolean;
  /** "generated" | "unchanged" when ok; Turkish, key-free text when not. */
  message: string;
  outcome?: "generated" | "unchanged";
}

export async function generateBulkAudioAction(placeId: string, locale: string, mode: "missing" | "regenerate"): Promise<BulkAudioResult> {
  await requireAdmin();
  const db = adminDb();
  if (!db) return { ok: false, message: "Veritabanı yapılandırılmamış." };
  if (!isLocale(locale) || typeof placeId !== "string" || (mode !== "missing" && mode !== "regenerate")) {
    return { ok: false, message: "Geçersiz istek." };
  }
  const info = ttsProviderInfo();
  if (!info.canGenerate) return { ok: false, message: info.problem ?? "Ses sağlayıcısı ayarlı değil." };

  const result = await generateAudio(db, getTtsProvider(), getAudioStorage(), { placeId, locale }, mode);
  if (!result.ok) return { ok: false, message: result.message };
  if (result.value.outcome === "generated") invalidateAfterAction([result.value.slug]);
  const outcome = result.value.outcome === "generated" ? "generated" : "unchanged";
  return { ok: true, outcome, message: outcome === "generated" ? "Üretildi" : "Zaten var, dokunulmadı" };
}
