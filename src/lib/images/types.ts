// Errors of the cover-photo pipeline. Messages are Turkish and written for the admin; they never contain file contents.
export type ImageErrorCode = "TOO_LARGE" | "EMPTY_FILE" | "INVALID_FILE" | "INVALID_FIELD" | "NOT_CONFIGURED" | "COMMONS";

export class ImageError extends Error {
  readonly code: ImageErrorCode;
  constructor(code: ImageErrorCode, message: string) {
    super(message);
    this.name = "ImageError";
    this.code = code;
  }
}

/** The uploaded file as the validator sees it (a browser `File` read into memory). */
export interface UploadedImage {
  name: string;
  type: string;
  size: number;
  bytes: Uint8Array;
}
