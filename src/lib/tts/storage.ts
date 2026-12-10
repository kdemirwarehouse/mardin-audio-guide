// Where finished audio files live (T15a, ADR-019): see src/lib/storage/core.ts for the shared implementation.
// This file only says what an audio file looks like (folder, extension, URL prefix) and keeps the audio-specific names.
import {
  createBlobStorage,
  createLocalStorage,
  createStorage,
  createUnconfiguredStorage,
  localFilePattern,
  readLocalFile,
  resolveStorageKind,
  type FileSpec,
  type FileStorage,
  type StorageKind,
} from "@/lib/storage/core";
import { isBlobPublicUrl } from "./blob-url";
import { TtsError } from "./types";

type Env = Record<string, string | undefined>;

export type AudioStorageKind = StorageKind;
export type AudioStorage = FileStorage;

/** URL prefix of the dev-only route that serves the local folder (src/app/api/tts-local/[file]/route.ts). */
export const LOCAL_AUDIO_URL_PREFIX = "/api/tts-local/";
export const LOCAL_AUDIO_DIR = ".local-audio";

const AUDIO_SPEC: FileSpec = {
  blobFolder: "tts",
  extension: "mp3",
  contentType: "audio/mpeg",
  localUrlPrefix: LOCAL_AUDIO_URL_PREFIX,
  localDir: LOCAL_AUDIO_DIR,
  ownsBlobUrl: isBlobPublicUrl,
};

export const LOCAL_FILE_PATTERN = localFilePattern(AUDIO_SPEC);

const notConfigured = (): Error => new TtsError("NOT_CONFIGURED", "Ses deposu yapılandırılmamış (BLOB_READ_WRITE_TOKEN eksik).");

export function createLocalAudioStorage(dir?: string): AudioStorage {
  return createLocalStorage(AUDIO_SPEC, dir);
}

/** Reads a local file for the dev route; null for a bad name or a missing file. */
export function readLocalAudio(file: string, dir?: string): Promise<Buffer | null> {
  return readLocalFile(AUDIO_SPEC, file, dir);
}

export function createBlobAudioStorage(token: string, api?: Parameters<typeof createBlobStorage>[2]): AudioStorage {
  return createBlobStorage(AUDIO_SPEC, token, api);
}

export function createUnconfiguredAudioStorage(): AudioStorage {
  return createUnconfiguredStorage(notConfigured);
}

export function getAudioStorage(env: Env = process.env): AudioStorage {
  return createStorage(AUDIO_SPEC, notConfigured, env);
}

export function audioStorageKind(env: Env = process.env): AudioStorageKind {
  return resolveStorageKind(env);
}
