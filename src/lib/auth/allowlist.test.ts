import { describe, expect, test } from "vitest";
import { isAllowedEmail, normalizeEmail, parseAllowlist, pickAdminEmail } from "./allowlist";

describe("parseAllowlist", () => {
  test("splits on commas and normalizes case and spaces", () => {
    expect(parseAllowlist(" Admin@Example.com , second@example.com ")).toEqual([
      "admin@example.com",
      "second@example.com",
    ]);
  });

  test("drops empty entries", () => {
    expect(parseAllowlist("a@x.com,,  ,b@x.com,")).toEqual(["a@x.com", "b@x.com"]);
  });

  test("also accepts semicolons, spaces and newlines as separators", () => {
    expect(parseAllowlist("a@x.com;b@x.com c@x.com\nd@x.com")).toEqual([
      "a@x.com",
      "b@x.com",
      "c@x.com",
      "d@x.com",
    ]);
  });

  test.each([undefined, null, "", "   ", " , ; "])("%j gives an empty list (nobody is admin)", (raw) => {
    expect(parseAllowlist(raw)).toEqual([]);
  });
});

describe("isAllowedEmail", () => {
  const list = parseAllowlist("admin@example.com, Second@Example.com");

  test("allows a listed email", () => {
    expect(isAllowedEmail("admin@example.com", list)).toBe(true);
  });

  test("rejects an email that is not listed", () => {
    expect(isAllowedEmail("stranger@example.com", list)).toBe(false);
  });

  test("ignores letter case on both sides", () => {
    expect(isAllowedEmail("ADMIN@Example.COM", list)).toBe(true);
    expect(isAllowedEmail("second@example.com", list)).toBe(true);
  });

  test("ignores leading and trailing whitespace on the candidate", () => {
    expect(isAllowedEmail("  admin@example.com \n", list)).toBe(true);
  });

  test("never matches by substring, prefix or suffix", () => {
    expect(isAllowedEmail("evil-admin@example.com", list)).toBe(false);
    expect(isAllowedEmail("admin@example.com.evil.io", list)).toBe(false);
    expect(isAllowedEmail("admin@example.co", list)).toBe(false);
    expect(isAllowedEmail("dmin@example.com", list)).toBe(false);
  });

  test("rejects missing or blank emails", () => {
    expect(isAllowedEmail(null, list)).toBe(false);
    expect(isAllowedEmail(undefined, list)).toBe(false);
    expect(isAllowedEmail("", list)).toBe(false);
    expect(isAllowedEmail("   ", list)).toBe(false);
  });

  test("an empty allowlist rejects everyone, including blank input", () => {
    expect(isAllowedEmail("admin@example.com", [])).toBe(false);
    expect(isAllowedEmail("", [])).toBe(false);
  });
});

describe("pickAdminEmail", () => {
  const list = parseAllowlist("admin@example.com");

  test("returns the normalized verified allowlisted email", () => {
    expect(pickAdminEmail([{ email: "Admin@Example.com", verified: true }], list)).toBe("admin@example.com");
  });

  test("ignores an allowlisted email GitHub has not verified", () => {
    expect(pickAdminEmail([{ email: "admin@example.com", verified: false }], list)).toBeNull();
  });

  test("finds the allowlisted email even when it is not the first or primary one", () => {
    const candidates = [
      { email: "private@users.noreply.github.com", verified: true },
      { email: "admin@example.com", verified: true },
    ];
    expect(pickAdminEmail(candidates, list)).toBe("admin@example.com");
  });

  test("returns null when no email is allowlisted or the list is empty", () => {
    expect(pickAdminEmail([{ email: "other@example.com", verified: true }], list)).toBeNull();
    expect(pickAdminEmail([{ email: "admin@example.com", verified: true }], [])).toBeNull();
    expect(pickAdminEmail([], list)).toBeNull();
  });
});

describe("normalizeEmail", () => {
  test("trims and lowercases", () => {
    expect(normalizeEmail("  A@B.Com ")).toBe("a@b.com");
  });
});
