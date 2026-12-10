// Public API of the cover photo pipeline (T26, ADR-026). Import from "@/lib/images" only.
export { cleanAltText, cleanCredit, cleanSourceUrl, ALT_MAX, CREDIT_MAX } from "./fields";
export { MAX_IMAGE_WIDTH, processCoverImage } from "./process";
export { coverStorageKind, getCoverStorage, type CoverStorage, type CoverStorageKind } from "./storage";
export { ImageError, type UploadedImage } from "./types";
export { MAX_IMAGE_BYTES, validateImageUpload } from "./validate";
