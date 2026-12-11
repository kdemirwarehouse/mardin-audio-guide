import { describe, expect, test, vi } from "vitest";
import { BULK_UNREACHABLE, runBulk, type BulkRunResult, type BulkRunStatus } from "./bulk-run";

const items = ["a", "b", "c"].map((key) => ({ key }));

function collect() {
  const log: Array<[string, BulkRunStatus, string]> = [];
  return { log, onUpdate: (key: string, status: BulkRunStatus, message: string) => log.push([key, status, message]) };
}
const final = (log: Array<[string, BulkRunStatus, string]>, key: string) => log.filter(([k]) => k === key).at(-1)!;

describe("runBulk", () => {
  test("goes one item at a time, in order", async () => {
    let running = 0;
    let peak = 0;
    const order: string[] = [];
    await runBulk(items, async (item) => {
      running += 1;
      peak = Math.max(peak, running);
      order.push(item.key);
      await Promise.resolve();
      running -= 1;
      return { ok: true, outcome: "generated", message: "Üretildi" };
    }, collect());
    expect(order).toEqual(["a", "b", "c"]);
    expect(peak).toBe(1);
  });

  test("a refusal on one item does not stop the others, and is reported for that item", async () => {
    const c = collect();
    const summary = await runBulk(items, async (item): Promise<BulkRunResult> =>
      item.key === "b" ? { ok: false, message: "Sağlayıcı reddetti" } : { ok: true, outcome: "generated", message: "ok" }, c);
    expect(summary).toEqual({ generated: 2, unchanged: 0, failed: ["b"] });
    expect(final(c.log, "a")[1]).toBe("generated");
    expect(final(c.log, "b")).toEqual(["b", "failed", "Sağlayıcı reddetti"]);
    expect(final(c.log, "c")[1]).toBe("generated");
  });

  test("a thrown error (network drop) also only fails its own item, with a key-free message", async () => {
    const c = collect();
    const summary = await runBulk(items, async (item) => {
      if (item.key === "a") throw new Error("fetch failed sk-secret-123");
      return { ok: true, outcome: "unchanged", message: "var" };
    }, c);
    expect(summary).toEqual({ generated: 0, unchanged: 2, failed: ["a"] });
    expect(final(c.log, "a")).toEqual(["a", "failed", BULK_UNREACHABLE]);
    expect(JSON.stringify(c.log)).not.toContain("sk-secret");
  });

  test("a second run of only the failed items can succeed (retry)", async () => {
    const generate = vi.fn<(item: { key: string }) => Promise<BulkRunResult>>();
    generate.mockResolvedValueOnce({ ok: false, message: "x" }).mockResolvedValue({ ok: true, outcome: "generated", message: "ok" });
    const first = await runBulk([items[0]!], generate, collect());
    const retry = await runBulk(items.filter((item) => first.failed.includes(item.key)), generate, collect());
    expect(retry).toEqual({ generated: 1, unchanged: 0, failed: [] });
  });

  test("stop ends the run before the next item", async () => {
    let stop = false;
    const summary = await runBulk(items, async () => {
      stop = true;
      return { ok: true, outcome: "generated", message: "ok" };
    }, { ...collect(), shouldStop: () => stop });
    expect(summary.generated).toBe(1);
  });
});
