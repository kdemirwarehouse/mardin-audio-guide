import { describe, expect, test } from "vitest";
import { checkAdmin } from "./check";

const ALLOWLIST = "admin@example.com, Second@Example.com";

describe("checkAdmin", () => {
  test("no session -> unauthenticated", () => {
    expect(checkAdmin(null, ALLOWLIST)).toEqual({ status: "unauthenticated" });
    expect(checkAdmin(undefined, ALLOWLIST)).toEqual({ status: "unauthenticated" });
  });

  test("session without an email -> unauthenticated", () => {
    expect(checkAdmin({ user: {} }, ALLOWLIST)).toEqual({ status: "unauthenticated" });
    expect(checkAdmin({ user: { email: null } }, ALLOWLIST)).toEqual({ status: "unauthenticated" });
    expect(checkAdmin({ user: { email: "  " } }, ALLOWLIST)).toEqual({ status: "unauthenticated" });
  });

  test("signed in but not on the allowlist -> forbidden", () => {
    expect(checkAdmin({ user: { email: "stranger@example.com" } }, ALLOWLIST)).toEqual({ status: "forbidden" });
  });

  test("allowlisted email -> ok, with normalized email and name", () => {
    expect(checkAdmin({ user: { email: "Admin@Example.com", name: "Ada" } }, ALLOWLIST)).toEqual({
      status: "ok",
      admin: { email: "admin@example.com", name: "Ada" },
    });
  });

  test("name is optional", () => {
    expect(checkAdmin({ user: { email: "admin@example.com" } }, ALLOWLIST)).toEqual({
      status: "ok",
      admin: { email: "admin@example.com", name: null },
    });
  });

  test("an email removed from the allowlist loses access even with a still-valid session", () => {
    const session = { user: { email: "admin@example.com" } };
    expect(checkAdmin(session, ALLOWLIST).status).toBe("ok");
    expect(checkAdmin(session, "second@example.com").status).toBe("forbidden");
  });

  test("missing or empty ADMIN_EMAILS -> nobody is admin (fail closed)", () => {
    const session = { user: { email: "admin@example.com" } };
    expect(checkAdmin(session, undefined)).toEqual({ status: "forbidden" });
    expect(checkAdmin(session, "")).toEqual({ status: "forbidden" });
    expect(checkAdmin(session, " , ")).toEqual({ status: "forbidden" });
  });
});
