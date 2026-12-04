// Which audio a visitor may hear (T15a, ADR-019). Audio is only public while it matches the text on the page:
// if the text was corrected after the audio was made, the old recording could still read out the claim that was
// removed (AGENTS.md §8), so it is hidden until the admin replaces it.
import { hashSpeechText } from "@/lib/tts";
import type { PlaceAudioDTO } from "./types";

export interface AudioSourceRow {
  title: string;
  summary: string | null;
  body: string;
  audioUrl: string | null;
  audioTextHash: string | null;
  audioDurationMs: number | null;
}

export function toPublicAudio(row: AudioSourceRow): PlaceAudioDTO | null {
  if (!row.audioUrl || row.audioTextHash === null) return null;
  if (row.audioTextHash !== hashSpeechText(row)) return null;
  return { url: row.audioUrl, durationMs: row.audioDurationMs };
}
