import type { ContentStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "../_lib/labels";

const STATUS_TONE: Record<ContentStatus, string> = {
  DRAFT: "border-zinc-500/60",
  IN_REVIEW: "border-amber-600/70 bg-amber-500/10",
  PUBLISHED: "border-green-700/70 bg-green-600/10",
  ARCHIVED: "border-zinc-500/60 opacity-70",
};

/** Status as a text label (never colour alone). */
export function StatusBadge({ status }: { status: ContentStatus | null }) {
  if (!status) return <span className="text-xs opacity-60">metin yok</span>;
  return (
    <span className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${STATUS_TONE[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function NoDatabase() {
  return (
    <p role="alert" className="rounded border border-amber-600/50 px-4 py-3 text-sm">
      Veritabanı yapılandırılmamış: <code>DATABASE_URL</code> ortam değişkeni eksik.
    </p>
  );
}

export function PageLoading() {
  return <p className="opacity-60">Yükleniyor…</p>;
}

export const linkClass = "underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";
