// The text-to-speech provider contract (T15a, ADR-019). The rest of the app only knows these types, so adding a real API
// provider later (T15b) means writing one new file and one line in `getTtsProvider` - nothing else changes.

/** One finished audio file, whoever produced it. */
export interface TtsAudio {
  bytes: Uint8Array;
  contentType: "audio/mpeg";
  /** Null when unknown (an uploaded file is not decoded). */
  durationMs: number | null;
  /** Provider + voice, stored on the translation for traceability, e.g. "mock" or "manual-upload:VoxCPM2". Never a key. */
  voice: string;
}

export interface GenerateOptions {
  locale: string;
  /** Caller-side deadline. Providers add their own timeout on top. */
  signal?: AbortSignal;
}

export type TtsProviderKind = "mock" | "openai" | "manual-upload" | "unconfigured";

/** A provider that turns text into audio by itself (the mock, and OpenAI since T15b). */
export interface GeneratingTtsProvider {
  readonly mode: "generate";
  readonly kind: TtsProviderKind;
  /** Stable id, e.g. "mock". Never contains a key. */
  readonly id: string;
  /** Only on "unconfigured": why it cannot generate, in words an admin can act on. Never contains a key. */
  readonly problem?: string;
  generate(text: string, options: GenerateOptions): Promise<TtsAudio>;
}

/** The raw file an admin uploaded (made outside the app, e.g. in Colab). */
export interface UploadedFile {
  name: string;
  /** What the browser claims; the bytes are what we check. */
  type: string;
  size: number;
  bytes: Uint8Array;
}

/** A "provider" where a person makes the audio elsewhere and uploads it: it only validates and wraps the file. */
export interface ManualTtsProvider {
  readonly mode: "manual";
  readonly kind: "manual-upload";
  readonly id: "manual-upload";
  accept(file: UploadedFile, note?: string): TtsAudio;
}

export type TtsProvider = GeneratingTtsProvider | ManualTtsProvider;

export type TtsErrorCode =
  | "NOT_CONFIGURED" // no usable provider / storage here
  | "INVALID_FILE" // not an MP3
  | "TOO_LARGE"
  | "EMPTY_FILE"
  | "DEPRECATED_MODEL"
  | "PROVIDER_ERROR" // the API refused, timed out or could not be reached
  | "BAD_OUTPUT"; // the API answered, but not with the audio we asked for

/** The only error this module throws. Messages are written by us (Turkish, the admin UI language) and key-free. */
export class TtsError extends Error {
  readonly code: TtsErrorCode;
  constructor(code: TtsErrorCode, message: string) {
    super(message);
    this.name = "TtsError";
    this.code = code;
  }
}
