import { describe, expect, test } from "vitest";
import { describeError, knownSecrets, redactSecrets } from "./redact";

describe("redactSecrets", () => {
  test("masks URLs, including a password inside a connection string", () => {
    const out = redactSecrets("failed: postgres://user:hunter2@ep-cool.neon.tech/db?sslmode=require and https://x.public.blob.vercel-storage.com/a.mp3", []);
    expect(out).toBe("failed: [redacted] and [redacted]");
  });

  test("masks token shapes", () => {
    const out = redactSecrets("Bearer abc.def-123 vercel_blob_rw_AbC123_xyz sk-proj-abcdefgh12345", []);
    expect(out).not.toContain("abc.def");
    expect(out).not.toContain("AbC123");
    expect(out).not.toContain("abcdefgh");
  });

  test("masks an exact known value even when it has no recognisable shape", () => {
    expect(redactSecrets("token mysecret99 was rejected", ["mysecret99"])).toBe("token [redacted] was rejected");
  });

  test("masks host:port and long opaque strings", () => {
    expect(redactSecrets("connect ECONNREFUSED db.example.com:5432", [])).toBe("connect ECONNREFUSED [redacted]");
    expect(redactSecrets(`key ${"a1B2".repeat(10)} bad`, [])).toBe("key [redacted] bad");
  });

  test("keeps a normal message readable, collapses whitespace and shortens", () => {
    expect(redactSecrets("Vercel Blob:  Access denied,\n please provide a valid token", [])).toBe("Vercel Blob: Access denied, please provide a valid token");
    expect(redactSecrets("word ".repeat(200), []).length).toBeLessThanOrEqual(301);
  });
});

describe("knownSecrets", () => {
  test("collects only the set, non-trivial secret env values", () => {
    expect(knownSecrets({ BLOB_READ_WRITE_TOKEN: " tok-123456 ", TTS_API_KEY: "", DATABASE_URL: "x", OTHER: "nope-123456" })).toEqual(["tok-123456"]);
  });
});

describe("describeError", () => {
  test("gives the name and a redacted message, never the stack", () => {
    const error = new Error("denied for https://x.example/a?token=abc");
    error.name = "BlobAccessError";
    expect(describeError(error, [])).toBe("BlobAccessError: denied for [redacted]");
  });

  test("an empty message is just the name; a non-error is 'unknown'", () => {
    expect(describeError(new TypeError(""), [])).toBe("TypeError");
    expect(describeError("boom", [])).toBe("unknown");
  });
});
