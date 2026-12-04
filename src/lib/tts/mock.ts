// Key-less provider for local development and previews (T15a, ADR-019): returns about one second of silence, so the
// whole pipeline (storage, database, admin preview, player) can be exercised without any API key or cost.
import { createSilentMp3 } from "./mp3";
import type { GeneratingTtsProvider } from "./types";

export function createMockTtsProvider(): GeneratingTtsProvider {
  return {
    mode: "generate",
    kind: "mock",
    id: "mock",
    async generate() {
      const { bytes, durationMs } = createSilentMp3(1);
      return { bytes, contentType: "audio/mpeg", durationMs, voice: "mock" };
    },
  };
}
