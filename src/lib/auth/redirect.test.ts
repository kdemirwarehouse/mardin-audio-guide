import { describe, expect, test } from "vitest";
import { safeAdminRedirect } from "./redirect";

describe("safeAdminRedirect", () => {
  test.each(["/admin", "/admin/places", "/admin/places/new?draft=1", "/admin?tab=qr"])("keeps %s", (path) => {
    expect(safeAdminRedirect(path)).toBe(path);
  });

  test.each([
    "https://evil.io",
    "//evil.io",
    "/\\evil.io",
    "/admin//evil.io",
    "/administrator",
    "/tr/places/x",
    "javascript:alert(1)",
    "",
  ])("replaces %j with /admin", (value) => {
    expect(safeAdminRedirect(value)).toBe("/admin");
  });

  test("never returns to the login or forbidden pages", () => {
    expect(safeAdminRedirect("/admin/login")).toBe("/admin");
    expect(safeAdminRedirect("/admin/login?callbackUrl=/admin")).toBe("/admin");
    expect(safeAdminRedirect("/admin/forbidden")).toBe("/admin");
  });

  test("non-string input falls back to /admin", () => {
    expect(safeAdminRedirect(undefined)).toBe("/admin");
    expect(safeAdminRedirect(null)).toBe("/admin");
    expect(safeAdminRedirect(["/admin"])).toBe("/admin");
  });
});
