// The loop behind the bulk audio page (T30, ADR-028), kept free of React so it can be tested: one item at a time, in order,
// and whatever happens to one item (a refusal, a thrown error) never stops the others.
export interface BulkRunItem {
  key: string;
}

export type BulkRunStatus = "waiting" | "running" | "generated" | "unchanged" | "failed";

export interface BulkRunResult {
  ok: boolean;
  outcome?: "generated" | "unchanged";
  message: string;
}

export interface BulkRunCallbacks {
  /** Called when an item is queued, starts and ends. */
  onUpdate(key: string, status: BulkRunStatus, message: string): void;
  /** Return true to stop before the next item (the admin pressed "stop"). */
  shouldStop?: () => boolean;
}

/** Generic wording for a call that threw (network drop, 300 s limit); the real reason is in the server log, never here. */
export const BULK_UNREACHABLE = "İstek tamamlanamadı (bağlantı veya süre sınırı). Tekrar deneyebilirsiniz.";

export async function runBulk<T extends BulkRunItem>(
  items: readonly T[],
  generate: (item: T) => Promise<BulkRunResult>,
  { onUpdate, shouldStop }: BulkRunCallbacks,
): Promise<{ generated: number; unchanged: number; failed: string[] }> {
  const summary = { generated: 0, unchanged: 0, failed: [] as string[] };
  for (const item of items) onUpdate(item.key, "waiting", "");
  for (const item of items) {
    if (shouldStop?.()) break;
    onUpdate(item.key, "running", "");
    try {
      const result = await generate(item);
      if (!result.ok) {
        summary.failed.push(item.key);
        onUpdate(item.key, "failed", result.message);
      } else if (result.outcome === "generated") {
        summary.generated += 1;
        onUpdate(item.key, "generated", result.message);
      } else {
        summary.unchanged += 1;
        onUpdate(item.key, "unchanged", result.message);
      }
    } catch {
      summary.failed.push(item.key);
      onUpdate(item.key, "failed", BULK_UNREACHABLE);
    }
  }
  return summary;
}
