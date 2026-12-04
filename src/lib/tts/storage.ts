// Where finished audio files live (T15a, ADR-019): Vercel Blob when BLOB_READ_WRITE_TOKEN is set, a git-ignored local
// folder for development otherwise. The database only stores the URL these return.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";
import { TtsError } from "./types";

type Env = Record<string, string | undefined>;

export type AudioStorageKind = "blob" | "local" | "unconfigured";

export interface AudioStorage {
  readonly kind: AudioStorageKind;
  /** Stores the bytes and returns the URL that goes into `PlaceTranslation.audioUrl`. */
  put(key: string, bytes: Uint8Array): Promise<{ url: string }>;
  /** Deletes a file this storage made. A URL that belongs to another storage (or is unknown) is ignored, never an error. */
  remove(url: string): Promise<void>;
}

/** URL prefix of the dev-only route that serves the local folder (src/app/api/tts-local/[file]/route.ts). */
export const LOCAL_AUDIO_URL_PREFIX = "/api/tts-local/";
export const LOCAL_AUDIO_DIR = ".local-audio";
/** Only names we generate ourselves are ever read or deleted: no path separators, no dots but the extension. */
export const LOCAL_FILE_PATTERN = /^[a-z0-9-]+\.mp3$/;

function safeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "audio";
}

// The local folder is development-only and its path is dynamic, so its fs calls are excluded from Next's file tracing
// (`turbopackIgnore`): otherwise the build would bundle the whole project into the server output.
export function createLocalAudioStorage(dir: string = path.join(process.cwd(), LOCAL_AUDIO_DIR)): AudioStorage {
  return {
    kind: "local",
    async put(key, bytes) {
      // A random part makes every upload a new URL, so a browser never shows an old recording after a replacement.
      const file = `${safeKey(key)}-${randomUUID().slice(0, 8)}.mp3`;
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(/*turbopackIgnore: true*/ dir, file), bytes);
      return { url: `${LOCAL_AUDIO_URL_PREFIX}${file}` };
    },
    async remove(url) {
      if (!url.startsWith(LOCAL_AUDIO_URL_PREFIX)) return;
      const file = url.slice(LOCAL_AUDIO_URL_PREFIX.length);
      if (!LOCAL_FILE_PATTERN.test(file)) return;
      await unlink(path.join(/*turbopackIgnore: true*/ dir, file)).catch((error: unknown) => {
        if ((error as { code?: string }).code !== "ENOENT") throw error;
      });
    },
  };
}

/** Reads a local file for the dev route; null for a bad name or a missing file. */
export async function readLocalAudio(file: string, dir: string = path.join(process.cwd(), LOCAL_AUDIO_DIR)): Promise<Buffer | null> {
  if (!LOCAL_FILE_PATTERN.test(file)) return null;
  return readFile(path.join(/*turbopackIgnore: true*/ dir, file)).catch(() => null);
}

interface BlobApi {
  put: typeof put;
  del: typeof del;
}

export function createBlobAudioStorage(token: string, api: BlobApi = { put, del }): AudioStorage {
  return {
    kind: "blob",
    async put(key, bytes) {
      // addRandomSuffix: the CDN caches a URL for a long time, so a new recording must get a new URL.
      const result = await api.put(`tts/${safeKey(key)}.mp3`, Buffer.from(bytes), {
        access: "public",
        addRandomSuffix: true,
        contentType: "audio/mpeg",
        token,
      });
      return { url: result.url };
    },
    async remove(url) {
      // Only our own store's public URLs; never forward a local or foreign URL to the delete API.
      if (!/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(url)) return;
      await api.del(url, { token });
    },
  };
}

/** Storage nobody can write to: on Vercel the file system is not persistent, so a missing token must be loud. */
export function createUnconfiguredAudioStorage(): AudioStorage {
  const fail = async (): Promise<never> => {
    throw new TtsError("NOT_CONFIGURED", "Ses deposu yapılandırılmamış (BLOB_READ_WRITE_TOKEN eksik).");
  };
  return { kind: "unconfigured", put: fail, remove: async () => {} };
}

/**
 *  - BLOB_READ_WRITE_TOKEN set      -> Vercel Blob
 *  - no token, running on Vercel    -> unconfigured (writing to the function's disk would silently lose the file)
 *  - no token, anywhere else        -> the local .local-audio/ folder
 */
export function getAudioStorage(env: Env = process.env): AudioStorage {
  const token = env.BLOB_READ_WRITE_TOKEN?.trim();
  if (token) return createBlobAudioStorage(token);
  if (env.VERCEL) return createUnconfiguredAudioStorage();
  return createLocalAudioStorage();
}

export function audioStorageKind(env: Env = process.env): AudioStorageKind {
  const token = env.BLOB_READ_WRITE_TOKEN?.trim();
  return token ? "blob" : env.VERCEL ? "unconfigured" : "local";
}
