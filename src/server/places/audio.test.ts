import { describe, expect, test } from "vitest";
import { hashSpeechText } from "@/lib/tts";
import { toPublicAudio } from "./audio";

const row = {
  title: "Ulu Cami",
  summary: "Eski cami",
  body: "Cami 1176 yılında yapıldı.",
  audioUrl: "https://x.public.blob.vercel-storage.com/tts/a.mp3",
  audioTextHash: null as string | null,
  audioDurationMs: 61_000,
};
const current = { ...row, audioTextHash: hashSpeechText(row) };

describe("toPublicAudio", () => {
  test("current audio is public", () => {
    expect(toPublicAudio(current)).toEqual({ url: row.audioUrl, durationMs: 61_000 });
  });

  test("audio made for older text is hidden from visitors", () => {
    expect(toPublicAudio({ ...current, body: "Cami 1177 yılında yapıldı." })).toBeNull();
    expect(toPublicAudio({ ...current, title: "Ulu Camii" })).toBeNull();
  });

  test("no audio, or audio without a hash, is not public", () => {
    expect(toPublicAudio({ ...current, audioUrl: null })).toBeNull();
    expect(toPublicAudio({ ...current, audioTextHash: null })).toBeNull();
  });
});
