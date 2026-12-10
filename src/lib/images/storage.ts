// Where cover photos live (ADR-026): the same Blob / local-folder logic as audio, a different folder and extension.
import {
  createBlobStorage,
  createLocalStorage,
  createStorage,
  readLocalFile,
  resolveStorageKind,
  type FileSpec,
  type FileStorage,
  type StorageKind,
} from "@/lib/storage/core";
import { isBlobCoverUrl } from "@/lib/tts/blob-url";
import { ImageError } from "./types";

type Env = Record<string, string | undefined>;

export type CoverStorage = FileStorage;
export type CoverStorageKind = StorageKind;

/** URL prefix of the dev-only route that serves the local folder (src/app/api/cover-local/[file]/route.ts). */
export const LOCAL_COVER_URL_PREFIX = "/api/cover-local/";
export const LOCAL_COVER_DIR = ".local-covers";

const COVER_SPEC: FileSpec = {
  blobFolder: "covers",
  extension: "webp",
  contentType: "image/webp",
  localUrlPrefix: LOCAL_COVER_URL_PREFIX,
  localDir: LOCAL_COVER_DIR,
  ownsBlobUrl: isBlobCoverUrl,
};

const notConfigured = (): Error => new ImageError("NOT_CONFIGURED", "Fotoğraf deposu yapılandırılmamış (BLOB_READ_WRITE_TOKEN eksik).");

export function createLocalCoverStorage(dir?: string): CoverStorage {
  return createLocalStorage(COVER_SPEC, dir);
}

export function createBlobCoverStorage(token: string, api?: Parameters<typeof createBlobStorage>[2]): CoverStorage {
  return createBlobStorage(COVER_SPEC, token, api);
}

export function readLocalCover(file: string, dir?: string): Promise<Buffer | null> {
  return readLocalFile(COVER_SPEC, file, dir);
}

export function getCoverStorage(env: Env = process.env): CoverStorage {
  return createStorage(COVER_SPEC, notConfigured, env);
}

export function coverStorageKind(env: Env = process.env): CoverStorageKind {
  return resolveStorageKind(env);
}
