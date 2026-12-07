import { describe, expect, it } from "vitest";
import { parseRange, respondWithRange } from "./range";

/** 1000 bytes where byte i is i % 251, so any slice can be checked exactly. */
const BYTES = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);

function cached(type = "audio/mpeg"): Response {
  return new Response(BYTES, { status: 200, headers: { "Content-Type": type } });
}

async function bytesOf(response: Response): Promise<Uint8Array> {
  return new Uint8Array(await response.arrayBuffer());
}

describe("parseRange", () => {
  it("bytes=a-b", () => {
    expect(parseRange("bytes=0-99", 1000)).toEqual({ kind: "partial", start: 0, end: 99 });
    expect(parseRange("bytes=100-199", 1000)).toEqual({ kind: "partial", start: 100, end: 199 });
    expect(parseRange("bytes=999-999", 1000)).toEqual({ kind: "partial", start: 999, end: 999 });
  });

  it("bytes=a- goes to the end (what <audio> sends first)", () => {
    expect(parseRange("bytes=0-", 1000)).toEqual({ kind: "partial", start: 0, end: 999 });
    expect(parseRange("bytes=500-", 1000)).toEqual({ kind: "partial", start: 500, end: 999 });
  });

  it("bytes=-n is the last n bytes", () => {
    expect(parseRange("bytes=-100", 1000)).toEqual({ kind: "partial", start: 900, end: 999 });
    expect(parseRange("bytes=-1", 1000)).toEqual({ kind: "partial", start: 999, end: 999 });
    expect(parseRange("bytes=-5000", 1000)).toEqual({ kind: "partial", start: 0, end: 999 });
  });

  it("clips an end past the file", () => {
    expect(parseRange("bytes=900-5000", 1000)).toEqual({ kind: "partial", start: 900, end: 999 });
  });

  it("is unsatisfiable outside the file", () => {
    expect(parseRange("bytes=1000-", 1000)).toEqual({ kind: "unsatisfiable" });
    expect(parseRange("bytes=1000-1100", 1000)).toEqual({ kind: "unsatisfiable" });
    expect(parseRange("bytes=-0", 1000)).toEqual({ kind: "unsatisfiable" });
    expect(parseRange("bytes=0-", 0)).toEqual({ kind: "unsatisfiable" });
    expect(parseRange("bytes=-10", 0)).toEqual({ kind: "unsatisfiable" });
  });

  it("ignores what it does not understand (whole file)", () => {
    expect(parseRange(null, 1000)).toEqual({ kind: "full" });
    expect(parseRange("", 1000)).toEqual({ kind: "full" });
    expect(parseRange("items=0-5", 1000)).toEqual({ kind: "full" });
    expect(parseRange("bytes=0-5,10-20", 1000)).toEqual({ kind: "full" });
    expect(parseRange("bytes=20-10", 1000)).toEqual({ kind: "full" });
    expect(parseRange("bytes=-", 1000)).toEqual({ kind: "full" });
    expect(parseRange("bytes=a-b", 1000)).toEqual({ kind: "full" });
  });

  it("tolerates case and spaces", () => {
    expect(parseRange("  Bytes=0-9 ", 1000)).toEqual({ kind: "partial", start: 0, end: 9 });
  });
});

describe("respondWithRange", () => {
  it("answers the first request of <audio> (bytes=0-) with 206 and the whole file", async () => {
    const res = await respondWithRange(cached(), "bytes=0-");
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe("bytes 0-999/1000");
    expect(res.headers.get("Content-Length")).toBe("1000");
    expect(res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(await bytesOf(res)).toEqual(BYTES);
  });

  it("cuts the exact slice from the start, the middle and the end (seeking)", async () => {
    for (const [header, start, end] of [
      ["bytes=0-99", 0, 99],
      ["bytes=400-649", 400, 649],
      ["bytes=900-", 900, 999],
      ["bytes=-50", 950, 999],
    ] as const) {
      const res = await respondWithRange(cached(), header);
      expect(res.status).toBe(206);
      expect(res.headers.get("Content-Range")).toBe(`bytes ${start}-${end}/1000`);
      expect(res.headers.get("Content-Length")).toBe(String(end - start + 1));
      expect(await bytesOf(res)).toEqual(BYTES.slice(start, end + 1));
    }
  });

  it("clips an end past the file and says so in Content-Range", async () => {
    const res = await respondWithRange(cached(), "bytes=990-5000");
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe("bytes 990-999/1000");
    expect(await bytesOf(res)).toEqual(BYTES.slice(990));
  });

  it("answers Safari's probe (bytes=0-1) with two bytes", async () => {
    const res = await respondWithRange(cached(), "bytes=0-1");
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe("bytes 0-1/1000");
    expect(await bytesOf(res)).toEqual(BYTES.slice(0, 2));
  });

  it("answers 416 with the file size for a range past the end", async () => {
    const res = await respondWithRange(cached(), "bytes=5000-");
    expect(res.status).toBe(416);
    expect(res.headers.get("Content-Range")).toBe("bytes */1000");
  });

  it("sends the whole file with 200 and Accept-Ranges when there is no Range", async () => {
    const res = await respondWithRange(cached(), null);
    expect(res.status).toBe(200);
    expect(res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(res.headers.get("Content-Length")).toBe("1000");
    expect(await bytesOf(res)).toEqual(BYTES);
  });

  it("sends the whole file for a range it ignores", async () => {
    const res = await respondWithRange(cached(), "bytes=0-5,10-20");
    expect(res.status).toBe(200);
    expect(await bytesOf(res)).toEqual(BYTES);
  });

  it("keeps the stored content type and defaults to audio/mpeg", async () => {
    expect((await respondWithRange(cached("audio/ogg"), "bytes=0-9")).headers.get("Content-Type")).toBe("audio/ogg");
    const bare = new Response(BYTES);
    expect(bare.headers.get("content-type")).toBeNull();
    expect((await respondWithRange(bare, "bytes=0-9")).headers.get("Content-Type")).toBe("audio/mpeg");
  });

  it("handles an empty file", async () => {
    const res = await respondWithRange(new Response(new Uint8Array(0), { headers: { "Content-Type": "audio/mpeg" } }), "bytes=0-");
    expect(res.status).toBe(416);
    expect(res.headers.get("Content-Range")).toBe("bytes */0");
  });
});
