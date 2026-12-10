import { describe, expect, test, vi } from "vitest";
import { importCommonsPhoto } from "./commons";

describe("importCommonsPhoto", () => {
  test("a refusal becomes a VALIDATION result with the reason on the Commons field", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const result = await importCommonsPhoto("https://evil.example/wiki/File:A.jpg", fetchImpl);
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { commonsUrl: expect.stringContaining("commons.wikimedia.org") } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("an unexpected failure shows a plain message, not the internals", async () => {
    const boom = vi.fn(async () => {
      throw new TypeError("secret detail");
    }) as unknown as typeof fetch;
    const result = await importCommonsPhoto("https://commons.wikimedia.org/wiki/File:A.jpg", boom);
    expect(JSON.stringify(result)).not.toContain("secret detail");
    expect(result.ok).toBe(false);
  });
});
