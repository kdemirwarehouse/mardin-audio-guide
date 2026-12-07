import { describe, expect, it } from "vitest";
import { isBlobAudioUrl, isBlobPublicUrl } from "./blob-url";

const AUDIO = "https://kvz2nrbjgppdgnv6.public.blob.vercel-storage.com/tts/place-tr-AbC123.mp3";

describe("isBlobPublicUrl", () => {
  it("accepts a file in our public store", () => {
    expect(isBlobPublicUrl(AUDIO)).toBe(true);
    expect(isBlobPublicUrl("https://abc123.public.blob.vercel-storage.com/images/a.png")).toBe(true);
  });

  it("rejects other hosts, schemes and tricks", () => {
    expect(isBlobPublicUrl("http://abc.public.blob.vercel-storage.com/tts/a.mp3")).toBe(false);
    expect(isBlobPublicUrl("https://evil.example/abc.public.blob.vercel-storage.com/tts/a.mp3")).toBe(false);
    expect(isBlobPublicUrl("https://abc.public.blob.vercel-storage.com.evil.example/tts/a.mp3")).toBe(false);
    expect(isBlobPublicUrl("https://abc.public.blob.vercel-storage.com@evil.example/tts/a.mp3")).toBe(false);
    expect(isBlobPublicUrl("https://user:pw@abc.public.blob.vercel-storage.com/tts/a.mp3")).toBe(false);
    expect(isBlobPublicUrl("/api/tts-local/a.mp3")).toBe(false);
    expect(isBlobPublicUrl("")).toBe(false);
  });
});

describe("isBlobAudioUrl", () => {
  it("accepts the MP3 files the TTS pipeline writes", () => {
    expect(isBlobAudioUrl(AUDIO)).toBe(true);
    expect(isBlobAudioUrl(`${AUDIO}?download=1`)).toBe(true);
  });

  it("rejects other paths and other file types in the same store", () => {
    expect(isBlobAudioUrl("https://abc.public.blob.vercel-storage.com/images/a.mp3")).toBe(false);
    expect(isBlobAudioUrl("https://abc.public.blob.vercel-storage.com/tts/a.png")).toBe(false);
    expect(isBlobAudioUrl("https://abc.public.blob.vercel-storage.com/tts/sub/a.mp3")).toBe(false);
  });

  it("rejects foreign hosts", () => {
    expect(isBlobAudioUrl("https://evil.example/tts/a.mp3")).toBe(false);
    expect(isBlobAudioUrl("/api/tts-local/a.mp3")).toBe(false);
  });
});
