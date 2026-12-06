import { SEEK_STEP_SECONDS } from "./constants";

export interface MediaSessionMetadataOptions {
  title: string;
  artist: string;
  album?: string;
}

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onSeekBackward: (offsetSeconds: number) => void;
  onSeekForward: (offsetSeconds: number) => void;
  onSeekTo: (timeSeconds: number) => void;
}

function getMediaSession(): MediaSession | null {
  try {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return null;
    }
    return navigator.mediaSession ?? null;
  } catch {
    return null;
  }
}

/**
 * Registers lock-screen / OS media controls when the Media Session API is available.
 * Returns a cleanup callback that detaches handlers safely.
 */
export function bindMediaSession(
  metadata: MediaSessionMetadataOptions,
  handlers: MediaSessionHandlers,
): () => void {
  const session = getMediaSession();
  if (!session) {
    return () => {};
  }

  try {
    if (typeof MediaMetadata !== "undefined") {
      session.metadata = new MediaMetadata({
        title: metadata.title,
        artist: metadata.artist,
        album: metadata.album ?? "",
      });
    }
  } catch {
    // Ignore environments where MediaMetadata construction is restricted.
  }

  const register = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // Action not supported by this browser.
    }
  };

  register("play", () => handlers.onPlay());
  register("pause", () => handlers.onPause());
  register("seekbackward", (details) => {
    const offset =
      typeof details?.seekOffset === "number" && details.seekOffset > 0
        ? details.seekOffset
        : SEEK_STEP_SECONDS;
    handlers.onSeekBackward(offset);
  });
  register("seekforward", (details) => {
    const offset =
      typeof details?.seekOffset === "number" && details.seekOffset > 0
        ? details.seekOffset
        : SEEK_STEP_SECONDS;
    handlers.onSeekForward(offset);
  });
  register("seekto", (details) => {
    if (typeof details?.seekTime === "number" && Number.isFinite(details.seekTime)) {
      handlers.onSeekTo(details.seekTime);
    }
  });

  return () => {
    register("play", null);
    register("pause", null);
    register("seekbackward", null);
    register("seekforward", null);
    register("seekto", null);
  };
}

/**
 * Updates Media Session playback state and position safely.
 */
export function syncMediaSessionState(options: {
  isPlaying: boolean;
  duration: number;
  position: number;
  playbackRate: number;
}): void {
  const session = getMediaSession();
  if (!session) {
    return;
  }

  try {
    session.playbackState = options.isPlaying ? "playing" : "paused";
  } catch {
    // Ignore unsupported playbackState assignment.
  }

  if (
    typeof session.setPositionState === "function" &&
    Number.isFinite(options.duration) &&
    options.duration > 0
  ) {
    try {
      session.setPositionState({
        duration: options.duration,
        playbackRate: options.playbackRate > 0 ? options.playbackRate : 1,
        position: Math.min(Math.max(0, options.position), options.duration),
      });
    } catch {
      // Ignore transient duration/position mismatches.
    }
  }
}
