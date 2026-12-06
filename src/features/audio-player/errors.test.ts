import { describe, expect, it } from "vitest";
import { classifyMediaErrorCode, createAudioError, mapMediaError } from "./errors";

describe("classifyMediaErrorCode", () => {
  it("maps HTMLMediaElement error codes accurately", () => {
    expect(classifyMediaErrorCode(1)).toBe("aborted");
    expect(classifyMediaErrorCode(2)).toBe("network");
    expect(classifyMediaErrorCode(3)).toBe("decode");
    expect(classifyMediaErrorCode(4)).toBe("unsupported");
    expect(classifyMediaErrorCode(null)).toBe("playback");
    expect(classifyMediaErrorCode(99)).toBe("playback");
  });
});

describe("mapMediaError", () => {
  it("returns localized Turkish and English user-facing messages", () => {
    const trNetwork = mapMediaError({ code: 2 }, "tr");
    expect(trNetwork.kind).toBe("network");
    expect(trNetwork.message).toContain("yüklenemedi");

    const enUnsupported = mapMediaError({ code: 4 }, "en");
    expect(enUnsupported.kind).toBe("unsupported");
    expect(enUnsupported.message).toContain("cannot play");

    const fallback = createAudioError("playback", "en");
    expect(fallback.message).toContain("could not be played");
  });
});
