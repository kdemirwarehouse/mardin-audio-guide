import { describe, expect, it } from "vitest";
import { isBlobAudioUrl, isBlobCoverUrl, isBlobPublicUrl } from "./blob-url";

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

describe("isBlobCoverUrl", () => {
  const COVER = "https://abc.public.blob.vercel-storage.com/covers/ulu-cami-AbC123.webp";

  it("accepts a WebP in covers/ of our store", () => {
    expect(isBlobCoverUrl(COVER)).toBe(true);
    expect(isBlobCoverUrl(`${COVER}?v=2`)).toBe(true);
  });

  it("rejects audio, other folders, other types, subfolders and foreign hosts", () => {
    expect(isBlobCoverUrl("https://abc.public.blob.vercel-storage.com/tts/a.mp3")).toBe(false);
    expect(isBlobCoverUrl("https://abc.public.blob.vercel-storage.com/covers/a.png")).toBe(false);
    expect(isBlobCoverUrl("https://abc.public.blob.vercel-storage.com/covers/sub/a.webp")).toBe(false);
    expect(isBlobCoverUrl("https://evil.example/covers/a.webp")).toBe(false);
    expect(isBlobCoverUrl("/api/cover-local/a.webp")).toBe(false);
  });
});
