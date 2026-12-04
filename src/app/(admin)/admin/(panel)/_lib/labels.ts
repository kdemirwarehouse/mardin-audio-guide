// Turkish labels for the admin UI (the admin is not localized, ADR-007). One place, so screens never show raw enum names.
import { ContentStatus, PlaceCategory, SourceType } from "@/generated/prisma/enums";
import type { ContentOrigin, TranslationJobStatus } from "@/generated/prisma/enums";

export const STATUS_LABELS: Record<ContentStatus, string> = {
  DRAFT: "Taslak",
  IN_REVIEW: "İncelemede",
  PUBLISHED: "Yayında",
  ARCHIVED: "Arşivde",
};

export const STATUS_ORDER: readonly ContentStatus[] = [
  ContentStatus.DRAFT,
  ContentStatus.IN_REVIEW,
  ContentStatus.PUBLISHED,
  ContentStatus.ARCHIVED,
];

export const ORIGIN_LABELS: Record<ContentOrigin, string> = {
  HUMAN: "Elle yazıldı",
  AI_RESEARCHED: "Yapay zekâ taslağı (doğrulanmalı)",
  MACHINE_TRANSLATED: "Makine çevirisi",
};

export const JOB_STATUS_LABELS: Record<TranslationJobStatus, string> = {
  PENDING: "Sürüyor / yarım kaldı",
  DONE: "Tamamlandı",
  FAILED: "Hata",
};

export const AUDIO_LOCALE_TITLES: Record<string, string> = { tr: "Türkçe (tr)", en: "İngilizce (en)" };

export function formatDuration(ms: number | null): string | null {
  if (ms === null) return null;
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  MOSQUE: "Cami",
  CHURCH: "Kilise",
  MONASTERY: "Manastır",
  MADRASA: "Medrese",
  MANSION: "Konak",
  CARAVANSERAI: "Han",
  BATH: "Hamam",
  FORTIFICATION: "Kale / sur",
  MUSEUM: "Müze",
  OTHER: "Diğer",
};

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  BOOK: "Kitap",
  ARTICLE: "Makale",
  WEBSITE: "Web sitesi",
  OFFICIAL_RECORD: "Resmî kayıt",
  INSCRIPTION: "Kitabe",
  INTERVIEW: "Görüşme",
  OTHER: "Diğer",
};

export const CATEGORY_OPTIONS = Object.values(PlaceCategory).map((value) => ({ value, label: CATEGORY_LABELS[value] }));
export const SOURCE_TYPE_OPTIONS = Object.values(SourceType).map((value) => ({
  value,
  label: SOURCE_TYPE_LABELS[value],
}));

const dateTime = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });

/** ISO string -> "2 Ara 2026 13:00" (Mardin time), or "—" for null. */
export function formatDateTime(iso: string | null): string {
  return iso ? dateTime.format(new Date(iso)) : "—";
}

export function isContentStatus(value: unknown): value is ContentStatus {
  return typeof value === "string" && (Object.values(ContentStatus) as string[]).includes(value);
}
