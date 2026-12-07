// Byte ranges for cached audio (T18, ADR-022 §5). A browser's <audio> asks for `Range: bytes=...` to start playing and
// to seek. The cache holds the whole file as one `200` response; answering a range request with that `200` breaks seeking
// (and Safari refuses to play at all), so the worker cuts the right slice and answers `206 Partial Content` itself.

export type RangeResult =
  /** No usable range: answer with the whole file. */
  | { kind: "full" }
  /** `start` and `end` are inclusive byte positions, both inside the file. */
  | { kind: "partial"; start: number; end: number }
  /** The range lies outside the file: `416`. */
  | { kind: "unsatisfiable" };

const SINGLE_RANGE = /^bytes=\s*(\d*)\s*-\s*(\d*)\s*$/i;

/**
 * Reads a `Range` header for a file of `size` bytes (RFC 9110 §14).
 * Forms: `bytes=a-b`, `bytes=a-` (to the end), `bytes=-n` (the last n bytes). An `end` past the file is clipped.
 * Anything this does not understand (another unit, several ranges, `a-b` with a > b) is ignored, which HTTP allows: the whole file is sent.
 */
export function parseRange(header: string | null | undefined, size: number): RangeResult {
  if (!header) return { kind: "full" };
  const match = SINGLE_RANGE.exec(header.trim());
  if (!match) return { kind: "full" };

  const [, rawStart = "", rawEnd = ""] = match;
  if (rawStart === "" && rawEnd === "") return { kind: "full" };

  // "-n": the last n bytes.
  if (rawStart === "") {
    const count = Number(rawEnd);
    if (count === 0 || size === 0) return { kind: "unsatisfiable" };
    return { kind: "partial", start: Math.max(size - count, 0), end: size - 1 };
  }

  const start = Number(rawStart);
  if (rawEnd !== "" && Number(rawEnd) < start) return { kind: "full" };
  if (start >= size) return { kind: "unsatisfiable" };

  const end = rawEnd === "" ? size - 1 : Math.min(Number(rawEnd), size - 1);
  return { kind: "partial", start, end };
}

/**
 * Answers a request for a cached file. `full` is the stored `200` response; `rangeHeader` is the request's `Range` (or null).
 * Reads the body once as a Blob (the browser keeps big ones on disk) and slices it, so no second copy is made.
 */
export async function respondWithRange(full: Response, rangeHeader: string | null): Promise<Response> {
  const blob = await full.blob();
  const size = blob.size;
  const contentType = full.headers.get("content-type") ?? "audio/mpeg";
  const range = parseRange(rangeHeader, size);

  if (range.kind === "unsatisfiable") {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" } });
  }

  if (range.kind === "partial") {
    const slice = blob.slice(range.start, range.end + 1, contentType);
    return new Response(slice, {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(slice.size),
        "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
        "Accept-Ranges": "bytes",
      },
    });
  }

  return new Response(blob, {
    status: 200,
    headers: { "Content-Type": contentType, "Content-Length": String(size), "Accept-Ranges": "bytes" },
  });
}
