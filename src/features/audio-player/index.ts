export { AudioControls, type AudioControlsProps } from "./AudioControls";
export { AudioErrorBanner, type AudioErrorBannerProps } from "./AudioErrorBanner";
export { CloseIcon, PauseIcon, PlayIcon, RetryIcon } from "./AudioIcons";
export { AudioScrubber, type AudioScrubberProps } from "./AudioScrubber";
export {
  AUDIO_STORAGE_PREFIX,
  DEFAULT_PLAYBACK_SPEED,
  DEFAULT_PLAYBACK_SPEEDS,
  END_COMPLETION_THRESHOLD_SECONDS,
  LARGE_SEEK_STEP_SECONDS,
  POSITION_SAVE_INTERVAL_MS,
  SEEK_STEP_SECONDS,
} from "./constants";
export { getAudioPlayerCopy, type AudioPlayerCopy } from "./copy";
export { classifyMediaErrorCode, createAudioError, mapMediaError } from "./errors";
export { durationMsToSeconds, formatAudioTime, formatPlaybackRate } from "./format";
export {
  resolveAudioKeyboardAction,
  type AudioKeyAction,
  type KeyboardEventLike,
} from "./keyboard";
export {
  bindMediaSession,
  syncMediaSessionState,
  type MediaSessionHandlers,
  type MediaSessionMetadataOptions,
} from "./media-session";
export {
  INITIAL_MINI_PLAYER_STATE,
  miniPlayerReducer,
  shouldShowMiniPlayer,
  type MiniPlayerAction,
  type MiniPlayerState,
  type MiniPlayerVisibilityInput,
} from "./mini-player";
export {
  MiniAudioPlayer,
  MiniAudioPlayerBar,
  type MiniAudioPlayerBarProps,
  type MiniAudioPlayerProps,
} from "./MiniAudioPlayer";
export {
  calculateProgressPercent,
  calculateRelativeSeek,
  clampAudioTime,
  isNearEnd,
} from "./seek";
export { getNextPlaybackSpeed, normalizeSpeeds, resolveInitialSpeed } from "./speed";
export {
  buildAudioStorageKey,
  clearSavedAudioPosition,
  loadSavedAudioPosition,
  saveAudioPosition,
  type StorageLike,
} from "./storage";
export type {
  AudioErrorKind,
  AudioPlayerError,
  AudioPlayerState,
  AudioStorageKeyParts,
  PlaybackStatus,
  SavedAudioPosition,
} from "./types";
export {
  useAudioPlayer,
  type UseAudioPlayerOptions,
  type UseAudioPlayerResult,
} from "./useAudioPlayer";
