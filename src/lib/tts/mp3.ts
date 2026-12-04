// Tiny MP3 helpers with no dependency: a generator for a silent file (the mock provider) and a frame-header check
// (the upload validator). MPEG-1 Layer III, 32 kbps, 44.1 kHz, mono: every frame is 104 bytes and lasts 1152/44100 s.

const FRAME_BYTES = 104;
const SAMPLES_PER_FRAME = 1152;
const SAMPLE_RATE = 44_100;

/** A silent MP3 of about `seconds` seconds. A frame of zeros after a valid header decodes as silence. */
export function createSilentMp3(seconds: number): { bytes: Uint8Array; durationMs: number } {
  const frames = Math.max(1, Math.round((seconds * SAMPLE_RATE) / SAMPLES_PER_FRAME));
  const bytes = new Uint8Array(frames * FRAME_BYTES);
  for (let i = 0; i < frames; i++) {
    const at = i * FRAME_BYTES;
    // 0xFFFB: sync + MPEG-1 + Layer III + no CRC. 0x10: 32 kbps, 44.1 kHz, no padding. 0xC0: mono.
    bytes[at] = 0xff;
    bytes[at + 1] = 0xfb;
    bytes[at + 2] = 0x10;
    bytes[at + 3] = 0xc0;
  }
  return { bytes, durationMs: Math.round((frames * SAMPLES_PER_FRAME * 1000) / SAMPLE_RATE) };
}

/**
 * True when the bytes start like an MP3: an ID3v2 tag, or an MPEG audio frame header (11 sync bits, a valid version
 * and Layer III). The browser-reported type is only a claim; this is what makes ".mp3" actually mean MP3.
 */
export function looksLikeMp3(bytes: Uint8Array): boolean {
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true; // "ID3"
  if (bytes.length < 4) return false;
  const syncOk = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  const versionOk = ((bytes[1] >> 3) & 0x03) !== 0x01; // 01 is reserved
  const layer3 = ((bytes[1] >> 1) & 0x03) === 0x01;
  return syncOk && versionOk && layer3;
}
