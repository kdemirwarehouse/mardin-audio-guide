"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { runBulk, type BulkRunStatus } from "@/lib/tts/bulk-run";
import { estimateTtsCostUsd } from "@/lib/tts/pricing";
import type { BulkAudioItem } from "@/server/tts/bulk";
import { generateBulkAudioAction } from "./actions";

interface Props {
  mode: "missing" | "regenerate";
  items: BulkAudioItem[];
  canGenerate: boolean;
  /** The mock provider: nothing is charged. */
  free: boolean;
  usdPer1000Chars: number | null;
}

interface Row {
  status: BulkRunStatus;
  message: string;
}

const LANGUAGE: Record<string, string> = { tr: "Türkçe", en: "İngilizce" };
const STATUS_TEXT: Record<BulkRunStatus, string> = {
  waiting: "Sırada",
  running: "Üretiliyor…",
  generated: "Üretildi",
  unchanged: "Dokunulmadı",
  failed: "Hata",
};

const keyOf = (item: BulkAudioItem) => `${item.placeId}:${item.locale}`;
const number = new Intl.NumberFormat("tr-TR");

/** Lists the texts, shows the estimate, asks for confirmation, then walks through them one request at a time. */
export function BulkAudioRunner({ mode, items, canGenerate, free, usdPer1000Chars }: Props) {
  const router = useRouter();
  const regenerate = mode === "regenerate";
  const [selected, setSelected] = useState<Set<string>>(() => new Set(regenerate ? [] : items.map(keyOf)));
  const [confirmed, setConfirmed] = useState(false);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  const chosen = useMemo(() => items.filter((item) => selected.has(keyOf(item))), [items, selected]);
  const characters = chosen.reduce((sum, item) => sum + item.characters, 0);
  const cost = estimateTtsCostUsd(characters, { usdPer1000Chars }, free);
  const failedKeys = Object.entries(rows)
    .filter(([, row]) => row.status === "failed")
    .map(([key]) => key);

  if (items.length === 0) {
    return (
      <p className="mt-2 text-sm opacity-70">
        {regenerate ? "Henüz sesi olan yayınlanmış metin yok." : "Yayındaki tüm metinlerin sesi var."}
      </p>
    );
  }

  function toggle(key: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
    setConfirmed(false);
  }

  async function start(list: BulkAudioItem[]) {
    setRunning(true);
    stop.current = false;
    await runBulk(
      list.map((item) => ({ ...item, key: keyOf(item) })),
      (item) => generateBulkAudioAction(item.placeId, item.locale, mode),
      {
        onUpdate: (key, status, message) => setRows((current) => ({ ...current, [key]: { status, message } })),
        shouldStop: () => stop.current,
      },
    );
    setRunning(false);
    setConfirmed(false);
    router.refresh();
  }

  const costText =
    cost === null
      ? "Fiyat ayarlı değil (TTS_PRICE_PER_1K_CHARS_USD): tahmin gösterilemiyor, yalnızca karakter sayısı var."
      : free
        ? "Deneme sağlayıcısı: ücret yok."
        : `Tahmini maliyet ≈ $${cost.toFixed(2)} (${number.format(characters)} karakter × $${usdPer1000Chars} / 1000 karakter). Gerçek tutar sağlayıcının faturasına göredir.`;

  return (
    <div className="mt-3 space-y-4">
      <ul className="divide-y rounded border text-sm">
        {items.map((item) => {
          const key = keyOf(item);
          const row = rows[key];
          return (
            <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <input type="checkbox" checked={selected.has(key)} disabled={running} onChange={() => toggle(key)} />
                <span className="truncate">
                  <strong>{item.title}</strong> · {LANGUAGE[item.locale] ?? item.locale}
                </span>
              </label>
              <span className="opacity-70">{number.format(item.characters)} karakter</span>
              {item.isStale && <span className="rounded border border-amber-600/70 px-1.5 text-xs">güncel değil</span>}
              {item.isMock && <span className="rounded border px-1.5 text-xs">deneme sesi</span>}
              {row && (
                <span role={row.status === "failed" ? "alert" : "status"} className={row.status === "failed" ? "text-red-700 dark:text-red-400" : ""}>
                  {STATUS_TEXT[row.status]}
                  {row.message && row.status === "failed" ? `: ${row.message}` : ""}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="space-y-2 rounded border px-4 py-3 text-sm">
        <p>
          <strong>{chosen.length}</strong> metin seçili, toplam <strong>{number.format(characters)}</strong> karakter.
        </p>
        <p>{costText}</p>
        {regenerate && <p>Mevcut ses dosyaları silinip yenisiyle değiştirilir.</p>}
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={confirmed} disabled={running || !canGenerate} onChange={(event) => setConfirmed(event.target.checked)} />
          <span>
            {regenerate
              ? "Seçilen seslerin yeniden üretileceğini ve maliyetini onaylıyorum."
              : "Eksik seslerin üretileceğini ve maliyetini onaylıyorum."}
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="rounded-md border px-4 py-2 font-medium disabled:opacity-50"
            disabled={!canGenerate || !confirmed || running || chosen.length === 0}
            onClick={() => start(chosen)}
          >
            {running ? "Üretiliyor…" : regenerate ? "Seçilenleri yeniden üret" : "Eksik sesleri üret"}
          </button>
          {running && (
            <button type="button" className="rounded-md border px-4 py-2" onClick={() => (stop.current = true)}>
              Durdur (mevcut istekten sonra)
            </button>
          )}
          {!running && failedKeys.length > 0 && (
            <button
              type="button"
              className="rounded-md border px-4 py-2"
              disabled={!canGenerate}
              onClick={() => start(items.filter((item) => failedKeys.includes(keyOf(item))))}
            >
              Hatalıları tekrar dene ({failedKeys.length})
            </button>
          )}
        </div>
        {!canGenerate && <p className="opacity-80">Sağlayıcı ayarlı olmadığı için üretim kapalı.</p>}
      </div>
    </div>
  );
}
