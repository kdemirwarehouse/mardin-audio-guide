"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n/config";
import {
  DEFAULT_PLAYBACK_SPEEDS,
  END_COMPLETION_THRESHOLD_SECONDS,
  POSITION_SAVE_INTERVAL_MS,
} from "./constants";
import { getAudioPlayerCopy } from "./copy";
import { createAudioError, mapMediaError } from "./errors";
import { bindMediaSession, syncMediaSessionState } from "./media-session";
import { calculateRelativeSeek, clampAudioTime, isNearEnd } from "./seek";
import { getNextPlaybackSpeed, normalizeSpeeds, resolveInitialSpeed } from "./speed";
import { clearSavedAudioPosition, loadSavedAudioPosition, saveAudioPosition } from "./storage";
import type { AudioPlayerError, PlaybackStatus } from "./types";

export interface UseAudioPlayerOptions {
  /** Ref attached to the rendered `<audio>` element when `audioUrl` is provided. */
  audioRef: React.RefObject<HTMLAudioElement | null>;
  /** Real audio URL from DTO. When omitted, operates in visual-only preview mode (styleguide). */
  audioUrl?: string;
  /** Place slug used together with locale to persist playback position per place + language. */
  placeSlug?: string;
  locale: Locale;
  title: string;
  /** Preview-only initial playing flag (ignored whenever `audioUrl` is provided — never autoplays). */
  initialPlaying?: boolean;
  /** Preview-only initial elapsed seconds (ignored whenever `audioUrl` is provided). */
  initialElapsedSeconds?: number;
  /** Fallback duration in seconds before audio metadata loads (from DTO durationMs). */
  durationHintSeconds?: number;
  speeds?: readonly number[];
  /** Invoked whenever playback starts (used to activate / re-enable the mini player). */
  onPlaybackStart?: () => void;
}

export interface UseAudioPlayerResult {
  isRealAudio: boolean;
  status: PlaybackStatus;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  error: AudioPlayerError | null;
  liveAnnouncement: string;
  togglePlay: () => void;
  play: () => void;
  pause: (announcement?: string) => void;
  startScrub: () => void;
  scrubTo: (seconds: number) => void;
  endScrub: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  cycleSpeed: () => void;
  retry: () => void;
}

const subscribeNoop = () => () => {};
const getServerSavedPosition = () => null;

export function useAudioPlayer({
  audioRef,
  audioUrl,
  placeSlug,
  locale,
  title,
  initialPlaying = false,
  initialElapsedSeconds = 0,
  durationHintSeconds = 0,
  speeds = DEFAULT_PLAYBACK_SPEEDS,
  onPlaybackStart,
}: UseAudioPlayerOptions): UseAudioPlayerResult {
  const normalizedUrl = audioUrl?.trim() || "";
  const isRealAudio = normalizedUrl.length > 0;
  const speedList = useMemo(() => normalizeSpeeds(speeds), [speeds]);
  const copy = useMemo(() => getAudioPlayerCopy(locale), [locale]);
  const safeHintDuration =
    Number.isFinite(durationHintSeconds) && durationHintSeconds > 0 ? durationHintSeconds : 0;

  // Read saved position via useSyncExternalStore so SSR stays 0 (no hydration mismatch)
  // and client immediately sees the saved position before media metadata arrives.
  const getSavedPositionSnapshot = useCallback(() => {
    if (!isRealAudio || !placeSlug) {
      return null;
    }
    return loadSavedAudioPosition({ placeSlug, locale });
  }, [isRealAudio, placeSlug, locale]);

  const initialSavedPosition = useSyncExternalStore(
    subscribeNoop,
    getSavedPositionSnapshot,
    getServerSavedPosition,
  );

  const restoredInitialTime = useMemo(() => {
    if (!isRealAudio) {
      return clampAudioTime(initialElapsedSeconds, safeHintDuration);
    }
    if (
      initialSavedPosition !== null &&
      (safeHintDuration <= 0 ||
        !isNearEnd(initialSavedPosition, safeHintDuration, END_COMPLETION_THRESHOLD_SECONDS))
    ) {
      return clampAudioTime(initialSavedPosition, safeHintDuration);
    }
    return 0;
  }, [isRealAudio, initialElapsedSeconds, initialSavedPosition, safeHintDuration]);

  const trackKey = `${normalizedUrl}|${placeSlug ?? ""}|${locale}`;
  const [activeTrackKey, setActiveTrackKey] = useState(trackKey);
  const [status, setStatus] = useState<PlaybackStatus>(() =>
    !isRealAudio && initialPlaying ? "playing" : "idle",
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(() => (!isRealAudio ? initialPlaying : false));
  const [isLoading, setIsLoading] = useState(false);
  const [timeState, setTimeState] = useState<number | null>(() =>
    isRealAudio ? null : clampAudioTime(initialElapsedSeconds, safeHintDuration),
  );
  const [loadedDuration, setLoadedDuration] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(() =>
    resolveInitialSpeed(undefined, speedList),
  );
  const [error, setError] = useState<AudioPlayerError | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  // Reset state synchronously during render when the track/place/locale changes.
  if (activeTrackKey !== trackKey) {
    setActiveTrackKey(trackKey);
    setStatus(!isRealAudio && initialPlaying ? "playing" : "idle");
    setIsPlaying(!isRealAudio ? initialPlaying : false);
    setIsLoading(false);
    setTimeState(isRealAudio ? null : clampAudioTime(initialElapsedSeconds, safeHintDuration));
    setLoadedDuration(null);
    setError(null);
  }

  const currentTime = timeState ?? restoredInitialTime;
  const duration = loadedDuration ?? safeHintDuration;

  const audioRefStable = audioRef;
  const isSeekingRef = useRef(false);
  const pendingRestoreTimeRef = useRef<number | null>(null);
  const prevTrackKeyRef = useRef(trackKey);
  const lastSavedAtRef = useRef(0);
  const currentTimeRef = useRef(currentTime);
  const durationRef = useRef(duration);
  const playbackRateRef = useRef(playbackRate);
  const onPlaybackStartRef = useRef(onPlaybackStart);
  const pendingPauseAnnouncementRef = useRef<string | null>(null);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    onPlaybackStartRef.current = onPlaybackStart;
  }, [onPlaybackStart]);

  // Only pause/reset playback when the actual track/place/locale changes, never on mid-playback saves.
  useEffect(() => {
    if (!isRealAudio) {
      pendingRestoreTimeRef.current = null;
      return;
    }

    if (prevTrackKeyRef.current !== trackKey) {
      prevTrackKeyRef.current = trackKey;
      const audio = audioRefStable.current;
      if (audio) {
        audio.pause();
      }
      pendingRestoreTimeRef.current = restoredInitialTime > 0 ? restoredInitialTime : null;
      return;
    }

    if (timeState === null && restoredInitialTime > 0 && pendingRestoreTimeRef.current === null) {
      pendingRestoreTimeRef.current = restoredInitialTime;
    }
  }, [audioRefStable, isRealAudio, trackKey, restoredInitialTime, timeState]);

  const persistPosition = useCallback(
    (timeSeconds: number, force = false) => {
      if (!isRealAudio || !placeSlug) {
        return;
      }
      const now = Date.now();
      if (!force && now - lastSavedAtRef.current < POSITION_SAVE_INTERVAL_MS) {
        return;
      }
      lastSavedAtRef.current = now;
      saveAudioPosition({ placeSlug, locale }, timeSeconds, durationRef.current);
    },
    [isRealAudio, placeSlug, locale],
  );

  // Persist position on pagehide or unmount.
  useEffect(() => {
    if (!isRealAudio || !placeSlug) {
      return;
    }

    const handlePageHide = () => {
      saveAudioPosition({ placeSlug, locale }, currentTimeRef.current, durationRef.current);
    };

    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      saveAudioPosition({ placeSlug, locale }, currentTimeRef.current, durationRef.current);
    };
  }, [isRealAudio, placeSlug, locale]);

  const applyPendingRestore = useCallback(
    (audio: HTMLAudioElement) => {
      const pending = pendingRestoreTimeRef.current;
      if (pending === null) {
        return;
      }
      const realDuration =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : durationRef.current;

      if (realDuration > 0 && isNearEnd(pending, realDuration, END_COMPLETION_THRESHOLD_SECONDS)) {
        pendingRestoreTimeRef.current = null;
        try {
          audio.currentTime = 0;
        } catch {
          // Ignore seek before metadata is ready.
        }
        currentTimeRef.current = 0;
        setTimeState(0);
        if (placeSlug) {
          clearSavedAudioPosition({ placeSlug, locale });
        }
        return;
      }

      const target = clampAudioTime(pending, realDuration);
      try {
        audio.currentTime = target;
        pendingRestoreTimeRef.current = null;
        currentTimeRef.current = target;
        setTimeState(target);
      } catch {
        // Keep pending restore until media becomes seekable.
      }
    },
    [placeSlug, locale],
  );

  // Wire native HTMLAudioElement events.
  useEffect(() => {
    if (!isRealAudio) {
      return;
    }
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const syncDuration = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        durationRef.current = audio.duration;
        setLoadedDuration(audio.duration);
      }
    };

    const handleLoadedMetadata = () => {
      syncDuration();
      audio.playbackRate = playbackRateRef.current;
      applyPendingRestore(audio);
    };

    const handleCanPlay = () => {
      syncDuration();
      audio.playbackRate = playbackRateRef.current;
      applyPendingRestore(audio);
      setIsLoading(false);
    };

    const handleDurationChange = () => {
      syncDuration();
    };

    const handleTimeUpdate = () => {
      if (isSeekingRef.current) {
        return;
      }
      const nextTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      currentTimeRef.current = nextTime;
      setTimeState(nextTime);
      persistPosition(nextTime, false);
    };

    const handlePlay = () => {
      audio.playbackRate = playbackRateRef.current;
      pendingPauseAnnouncementRef.current = null;
      setError(null);
      setIsPlaying(true);
      setStatus("playing");
      setLiveAnnouncement(copy.playingAnnouncement);
      onPlaybackStartRef.current?.();
      syncMediaSessionState({
        isPlaying: true,
        duration: durationRef.current,
        position: currentTimeRef.current,
        playbackRate: playbackRateRef.current,
      });
    };

    const handlePlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
      setStatus("playing");
    };

    const handleWaiting = () => {
      setIsLoading(true);
      setStatus("loading");
    };

    const handlePause = () => {
      setIsPlaying(false);
      setIsLoading(false);
      setStatus((prev) => (prev === "ended" || prev === "error" ? prev : "paused"));
      const customAnnouncement = pendingPauseAnnouncementRef.current;
      pendingPauseAnnouncementRef.current = null;
      if (!audio.ended && !audio.error) {
        setLiveAnnouncement(customAnnouncement ?? copy.pausedAnnouncement);
      }
      const stoppedAt = Number.isFinite(audio.currentTime)
        ? audio.currentTime
        : currentTimeRef.current;
      persistPosition(stoppedAt, true);
      syncMediaSessionState({
        isPlaying: false,
        duration: durationRef.current,
        position: stoppedAt,
        playbackRate: playbackRateRef.current,
      });
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setIsLoading(false);
      setStatus("ended");
      const finalTime = durationRef.current > 0 ? durationRef.current : currentTimeRef.current;
      currentTimeRef.current = finalTime;
      setTimeState(finalTime);
      if (placeSlug) {
        clearSavedAudioPosition({ placeSlug, locale });
      }
      syncMediaSessionState({
        isPlaying: false,
        duration: durationRef.current,
        position: finalTime,
        playbackRate: playbackRateRef.current,
      });
    };

    const handleError = () => {
      setIsPlaying(false);
      setIsLoading(false);
      setStatus("error");
      setError(mapMediaError(audio.error, locale));
    };

    let cancelled = false;

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("durationchange", handleDurationChange);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("playing", handlePlaying);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    if (audio.readyState >= 1) {
      queueMicrotask(() => {
        if (!cancelled) {
          handleLoadedMetadata();
        }
      });
    }

    return () => {
      cancelled = true;
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("durationchange", handleDurationChange);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("playing", handlePlaying);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, [
    audioRef,
    isRealAudio,
    normalizedUrl,
    locale,
    placeSlug,
    copy.playingAnnouncement,
    copy.pausedAnnouncement,
    applyPendingRestore,
    persistPosition,
  ]);

  const play = useCallback(() => {
    if (!isRealAudio) {
      setIsPlaying(true);
      setStatus("playing");
      setLiveAnnouncement(copy.playingAnnouncement);
      onPlaybackStartRef.current?.();
      return;
    }

    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    setError(null);

    const activeDuration =
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : durationRef.current;

    if (
      status === "ended" ||
      (activeDuration > 0 && isNearEnd(currentTimeRef.current, activeDuration, 0.5))
    ) {
      pendingRestoreTimeRef.current = null;
      currentTimeRef.current = 0;
      setTimeState(0);
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek error before readyState >= 1.
      }
    } else if (audio.readyState >= 1 && pendingRestoreTimeRef.current !== null) {
      applyPendingRestore(audio);
    }

    audio.playbackRate = playbackRateRef.current;

    try {
      const playResult = audio.play();
      if (playResult && typeof playResult.catch === "function") {
        playResult.catch((err: unknown) => {
          const name =
            err && typeof err === "object" && "name" in err
              ? String((err as { name?: unknown }).name)
              : "";
          if (name === "AbortError") {
            return;
          }
          setIsPlaying(false);
          setIsLoading(false);
          setStatus("error");
          setError(
            audio.error ? mapMediaError(audio.error, locale) : createAudioError("playback", locale),
          );
        });
      }
    } catch {
      setIsPlaying(false);
      setIsLoading(false);
      setStatus("error");
      setError(createAudioError("playback", locale));
    }
  }, [audioRef, isRealAudio, status, locale, copy.playingAnnouncement, applyPendingRestore]);

  const pause = useCallback(
    (announcement?: string) => {
      if (!isRealAudio) {
        setIsPlaying(false);
        setStatus("paused");
        setLiveAnnouncement(announcement ?? copy.pausedAnnouncement);
        return;
      }
      const audio = audioRef.current;
      if (!audio) {
        if (announcement) {
          setLiveAnnouncement(announcement);
        }
        return;
      }
      if (audio.paused) {
        if (announcement) {
          setLiveAnnouncement(announcement);
        }
        return;
      }
      pendingPauseAnnouncementRef.current = announcement ?? null;
      audio.pause();
    },
    [audioRef, isRealAudio, copy.pausedAnnouncement],
  );

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  const seekTo = useCallback(
    (seconds: number) => {
      const target = clampAudioTime(seconds, durationRef.current);
      currentTimeRef.current = target;
      setTimeState(target);

      if (!isRealAudio) {
        return;
      }

      const audio = audioRef.current;
      if (audio) {
        if (audio.readyState >= 1) {
          try {
            audio.currentTime = target;
            pendingRestoreTimeRef.current = null;
          } catch {
            pendingRestoreTimeRef.current = target;
          }
        } else {
          pendingRestoreTimeRef.current = target;
        }
      }

      persistPosition(target, true);
      syncMediaSessionState({
        isPlaying,
        duration: durationRef.current,
        position: target,
        playbackRate: playbackRateRef.current,
      });
    },
    [audioRef, isRealAudio, isPlaying, persistPosition],
  );

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const destination = calculateRelativeSeek(
        currentTimeRef.current,
        deltaSeconds,
        durationRef.current,
      );
      seekTo(destination);
    },
    [seekTo],
  );

  const startScrub = useCallback(() => {
    isSeekingRef.current = true;
  }, []);

  const scrubTo = useCallback(
    (seconds: number) => {
      const target = clampAudioTime(seconds, durationRef.current);
      currentTimeRef.current = target;
      setTimeState(target);

      if (!isRealAudio) {
        return;
      }

      if (!isSeekingRef.current) {
        seekTo(target);
      }
    },
    [isRealAudio, seekTo],
  );

  const endScrub = useCallback(
    (seconds: number) => {
      isSeekingRef.current = false;
      seekTo(seconds);
    },
    [seekTo],
  );

  const cycleSpeed = useCallback(() => {
    const nextRate = getNextPlaybackSpeed(playbackRateRef.current, speedList);
    playbackRateRef.current = nextRate;
    setPlaybackRate(nextRate);
    setLiveAnnouncement(copy.speedChangedAnnouncement(nextRate));

    if (isRealAudio && audioRef.current) {
      audioRef.current.playbackRate = nextRate;
      syncMediaSessionState({
        isPlaying,
        duration: durationRef.current,
        position: currentTimeRef.current,
        playbackRate: nextRate,
      });
    }
  }, [audioRef, isRealAudio, isPlaying, speedList, copy]);

  const retry = useCallback(() => {
    if (!isRealAudio) {
      setError(null);
      setStatus("idle");
      return;
    }
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    setError(null);
    setIsLoading(true);
    setStatus("loading");
    audio.load();
    play();
  }, [audioRef, isRealAudio, play]);

  // Register Media Session controls when real audio is active.
  useEffect(() => {
    if (!isRealAudio) {
      return;
    }
    return bindMediaSession(
      { title, artist: copy.mediaArtist },
      {
        onPlay: play,
        onPause: pause,
        onSeekBackward: (offset) => seekBy(-offset),
        onSeekForward: (offset) => seekBy(offset),
        onSeekTo: seekTo,
      },
    );
  }, [isRealAudio, title, copy.mediaArtist, play, pause, seekBy, seekTo]);

  return {
    isRealAudio,
    status,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    playbackRate,
    error,
    liveAnnouncement,
    togglePlay,
    play,
    pause,
    startScrub,
    scrubTo,
    endScrub,
    seekTo,
    seekBy,
    cycleSpeed,
    retry,
  };
}
