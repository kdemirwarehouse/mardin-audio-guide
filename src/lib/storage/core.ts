// Where uploaded files live (ADR-019 for audio, ADR-026 for cover photos): Vercel Blob when BLOB_READ_WRITE_TOKEN is set,
// a git-ignored local folder for development otherwise. The database only stores the URL these return.
// One implementation, parameterised by a `FileSpec` (folder, extension, URL prefix), so audio and photos cannot drift apart.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";

type Env = Record<string, string | undefined>;

export type StorageKind = "blob" | "local" | "unconfigured";

export interface FileStorage {
  readonly kind: StorageKind;
  /** Stores the bytes and returns the URL that goes into the database. */
  put(key: string, bytes: Uint8Array): Promise<{ url: string }>;
  /** Deletes a file this storage made. A URL that belongs to another storage (or is unknown) is ignored, never an error. */
  remove(url: string): Promise<void>;
}

/** Everything that differs between file families (audio, cover photos). */
export interface FileSpec {
  /** Folder inside the Blob store, e.g. "tts". */
  blobFolder: string;
  /** File extension without the dot, e.g. "mp3". */
  extension: string;
  contentType: string;
  /** URL prefix of the dev-only route that serves the local folder, e.g. "/api/tts-local/". */
  localUrlPrefix: string;
  /** Folder (relative to the project root) used when Blob is not configured. */
  localDir: string;
  /** Blob URLs this family may delete. Anything else is ignored. */
  ownsBlobUrl(url: string): boolean;
}

/** Only names we generate ourselves are ever read or deleted: no path separators, no dots but the extension. */
export function localFilePattern(spec: FileSpec): RegExp {
  return new RegExp(`^[a-z0-9-]+\\.${spec.extension}$`);
}

export function safeKey(key: string, fallback = "file"): string {
  return key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || fallback;
}

function defaultDir(spec: FileSpec): string {
  // Development only: the folder (`.local-audio/`, `.local-covers/`) never exists on Vercel, where Blob is used. A path built from
  // `process.cwd()` and a variable makes the file tracer follow the whole project into the function bundle ("Dynamic filesystem
  // access causes tracing of the whole project"), so the join is marked `turbopackIgnore` and nothing is traced from it.
  return path.join(/*turbopackIgnore: true*/ process.cwd(), spec.localDir);
}

// The local folder is development-only and its path is dynamic, so its fs calls are excluded from Next's file tracing
// (`turbopackIgnore`): otherwise the build would bundle the whole project into the server output.
export function createLocalStorage(spec: FileSpec, dir: string = defaultDir(spec)): FileStorage {
  const pattern = localFilePattern(spec);
  return {
    kind: "local",
    async put(key, bytes) {
      // A random part makes every upload a new URL, so a browser never shows an old file after a replacement.
      const file = `${safeKey(key)}-${randomUUID().slice(0, 8)}.${spec.extension}`;
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(/*turbopackIgnore: true*/ dir, file), bytes);
      return { url: `${spec.localUrlPrefix}${file}` };
    },
    async remove(url) {
      if (!url.startsWith(spec.localUrlPrefix)) return;
      const file = url.slice(spec.localUrlPrefix.length);
      if (!pattern.test(file)) return;
      await unlink(path.join(/*turbopackIgnore: true*/ dir, file)).catch((error: unknown) => {
        if ((error as { code?: string }).code !== "ENOENT") throw error;
      });
    },
  };
}

/** Reads a local file for the dev route; null for a bad name or a missing file. */
export async function readLocalFile(spec: FileSpec, file: string, dir: string = defaultDir(spec)): Promise<Buffer | null> {
  if (!localFilePattern(spec).test(file)) return null;
  return readFile(path.join(/*turbopackIgnore: true*/ dir, file)).catch(() => null);
}

interface BlobApi {
  put: typeof put;
  del: typeof del;
}

export function createBlobStorage(spec: FileSpec, token: string, api: BlobApi = { put, del }): FileStorage {
  return {
    kind: "blob",
    async put(key, bytes) {
      // addRandomSuffix: the CDN caches a URL for a long time, so a replaced file must get a new URL.
      const result = await api.put(`${spec.blobFolder}/${safeKey(key)}.${spec.extension}`, Buffer.from(bytes), {
        access: "public",
        addRandomSuffix: true,
        contentType: spec.contentType,
        token,
      });
      return { url: result.url };
    },
    async remove(url) {
      // Only our own store's URLs of this family; never forward a local or foreign URL to the delete API.
      if (!spec.ownsBlobUrl(url)) return;
      await api.del(url, { token });
    },
  };
}

/** Storage nobody can write to: on Vercel the file system is not persistent, so a missing token must be loud. */
export function createUnconfiguredStorage(fail: () => Error): FileStorage {
  return {
    kind: "unconfigured",
    put: async () => {
      throw fail();
    },
    remove: async () => {},
  };
}

/**
 *  - BLOB_READ_WRITE_TOKEN set      -> blob
 *  - no token, running on Vercel    -> unconfigured (writing to the function's disk would silently lose the file)
 *  - no token, anywhere else        -> local
 */
export function resolveStorageKind(env: Env = process.env): StorageKind {
  const token = env.BLOB_READ_WRITE_TOKEN?.trim();
  return token ? "blob" : env.VERCEL ? "unconfigured" : "local";
}

export function createStorage(spec: FileSpec, fail: () => Error, env: Env = process.env): FileStorage {
  const kind = resolveStorageKind(env);
  if (kind === "blob") return createBlobStorage(spec, env.BLOB_READ_WRITE_TOKEN!.trim());
  if (kind === "unconfigured") return createUnconfiguredStorage(fail);
  return createLocalStorage(spec);
}
