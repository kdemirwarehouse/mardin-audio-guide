// The one place that knows what our public Vercel Blob URLs look like. The storage code (before deleting a file) and the
// offline service worker (before downloading one) both ask it, so neither can be tricked into touching a foreign URL.
// No imports on purpose: the service worker bundle includes this file.

const BLOB_HOST = /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i;

function parseHttps(url: string): URL | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.username === "" && parsed.password === "" ? parsed : null;
  } catch {
    return null;
  }
}

/** True for `https://<store>.public.blob.vercel-storage.com/...` (any file in our public store). */
export function isBlobPublicUrl(url: string): boolean {
  const parsed = parseHttps(url);
  return parsed !== null && BLOB_HOST.test(parsed.hostname);
}

/** True only for the MP3 files the TTS pipeline writes (`tts/<name>.mp3`, ADR-009) in our public store. */
export function isBlobAudioUrl(url: string): boolean {
  const parsed = parseHttps(url);
  if (parsed === null || !BLOB_HOST.test(parsed.hostname)) return false;
  return /^\/tts\/[^/]+\.mp3$/i.test(parsed.pathname);
}

/** True only for the WebP cover photos the admin uploads (`covers/<name>.webp`, ADR-026) in our public store. */
export function isBlobCoverUrl(url: string): boolean {
  const parsed = parseHttps(url);
  if (parsed === null || !BLOB_HOST.test(parsed.hostname)) return false;
  return /^\/covers\/[^/]+\.webp$/i.test(parsed.pathname);
}
