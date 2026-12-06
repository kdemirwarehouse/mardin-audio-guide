import type { Locale } from "@/lib/i18n/config";

export type PlaybackStatus = "idle" | "loading" | "playing" | "paused" | "ended" | "error";

export type AudioErrorKind = "network" | "decode" | "unsupported" | "aborted" | "playback";

export interface AudioPlayerError {
  kind: AudioErrorKind;
  message: string;
}

export interface SavedAudioPosition {
  /** Saved position in seconds. */
  time: number;
  /** Timestamp in milliseconds when the position was stored. */
  updatedAt: number;
}

export interface AudioStorageKeyParts {
  placeSlug: string;
  locale: Locale;
}

export interface AudioPlayerState {
  status: PlaybackStatus;
  isPlaying: boolean;
  isLoading: boolean;
  isSeeking: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  error: AudioPlayerError | null;
  liveAnnouncement: string;
}
