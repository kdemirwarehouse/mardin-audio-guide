"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Locale } from "@/lib/i18n/config";
import {
  AudioControls,
  AudioErrorBanner,
  AudioScrubber,
  DEFAULT_PLAYBACK_SPEEDS,
  INITIAL_MINI_PLAYER_STATE,
  MiniAudioPlayer,
  getAudioPlayerCopy,
  miniPlayerReducer,
  resolveAudioKeyboardAction,
  shouldShowMiniPlayer,
  useAudioPlayer,
} from "@/features/audio-player";

export interface AudioPlayerProps {
  title: string;
  subtitle?: string;
  locale: Locale;
  /** Audio file URL from DTO (`place.audio.url`). Omit only for static styleguide previews. */
  audioUrl?: string;
  /** Place slug used with `locale` to remember playback position across visits. */
  placeSlug?: string;
  /** Compact place-detail presentation: omits repeated H3 heading and displays a right-aligned meta label. */
  compact?: boolean;
  /** Optional right-aligned label in compact header (defaults to "Sesli anlatım" / "Audio guide"). */
  statusMeta?: string;
  /** Enables the floating bottom mini player when playback has started and the inline player scrolls out of view. */
  enableMiniPlayer?: boolean;
  /** Preview-only initial playing state (ignored when `audioUrl` is provided — never autoplays). */
  initialPlaying?: boolean;
  /** Preview-only initial elapsed seconds (ignored when `audioUrl` is provided). */
  initialElapsedSeconds?: number;
  /** Fallback total duration in seconds before audio metadata loads (e.g. from DTO `durationMs`). */
  durationSeconds?: number;
  /** Playback speeds cycled on click (default: 1x -> 1.25x -> 1.5x -> 0.75x). */
  speeds?: readonly number[];
  className?: string;
}

/**
 * Accessible HTML5 audio player component (ROADMAP T16, T35).
 * Supports play/pause, scrubbing, playback speed cycling, per-place/locale position memory,
 * full keyboard control, Media Session integration, calm error recovery, and an optional
 * floating bottom mini player that shares this single `<audio>` element and playback state.
 */
export function AudioPlayer({
  title,
  subtitle,
  locale,
  audioUrl,
  placeSlug,
  compact = false,
  statusMeta,
  enableMiniPlayer = false,
  initialPlaying = false,
  initialElapsedSeconds = 0,
  durationSeconds = 0,
  speeds = DEFAULT_PLAYBACK_SPEEDS,
  className = "",
}: AudioPlayerProps) {
  const copy = getAudioPlayerCopy(locale);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const inlineSectionRef = useRef<HTMLElement | null>(null);
  const playButtonRef = useRef<HTMLButtonElement | null>(null);

  const trackKey = `${audioUrl?.trim() ?? ""}|${placeSlug ?? ""}|${locale}`;
  const [activeTrackKey, setActiveTrackKey] = useState(trackKey);
  const [miniState, setMiniState] = useState(INITIAL_MINI_PLAYER_STATE);

  if (activeTrackKey !== trackKey) {
    setActiveTrackKey(trackKey);
    setMiniState(INITIAL_MINI_PLAYER_STATE);
  }

  const handlePlaybackStart = useCallback(() => {
    setMiniState((prev) => miniPlayerReducer(prev, { type: "playback-started" }));
  }, []);

  const player = useAudioPlayer({
    audioRef,
    audioUrl,
    placeSlug,
    locale,
    title,
    initialPlaying,
    initialElapsedSeconds,
    durationHintSeconds: durationSeconds,
    speeds,
    onPlaybackStart: enableMiniPlayer ? handlePlaybackStart : undefined,
  });

  useEffect(() => {
    if (!enableMiniPlayer) {
      return;
    }
    const target = inlineSectionRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setMiniState((prev) =>
          miniPlayerReducer(prev, {
            type: "inline-visibility-changed",
            visible: entry.isIntersecting,
          }),
        );
      },
      { threshold: 0 },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [enableMiniPlayer]);

  const pauseAudio = player.pause;
  const handleDismissMiniPlayer = useCallback(() => {
    pauseAudio(copy.miniDismissedAnnouncement);
    setMiniState((prev) => miniPlayerReducer(prev, { type: "dismiss" }));

    if (typeof document !== "undefined") {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.closest("[data-mini-audio-player]")) {
        document.getElementById("main-content")?.focus({ preventScroll: true });
      }
    }
  }, [pauseAudio, copy.miniDismissedAnnouncement]);

  const handleExpandFromMiniPlayer = useCallback(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    inlineSectionRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "center",
    });

    playButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const action = resolveAudioKeyboardAction({
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      target: event.target,
    });

    if (!action) {
      return;
    }

    event.preventDefault();

    switch (action.type) {
      case "toggle-play":
        player.togglePlay();
        break;
      case "seek-relative":
        player.seekBy(action.deltaSeconds);
        break;
      case "seek-start":
        player.seekTo(0);
        break;
      case "seek-end":
        player.seekTo(player.duration);
        break;
    }
  };

  const overline = player.error
    ? copy.errorOverline
    : player.isLoading && player.isPlaying
      ? copy.loadingOverline
      : player.isPlaying
        ? copy.playingOverline
        : copy.pausedOverline;

  const showMiniPlayer = enableMiniPlayer && shouldShowMiniPlayer(miniState);

  return (
    <>
      <section
        ref={inlineSectionRef}
        aria-label={copy.regionLabel(title)}
        data-audio-state={player.status}
        onKeyDown={handleKeyDown}
        className={[
          "rounded-[8px] border border-border/70 bg-surface",
          compact ? "px-4 py-4 sm:p-5" : "p-6",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {player.isRealAudio && (
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="metadata"
            playsInline
            aria-label={copy.regionLabel(title)}
          />
        )}

        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {player.liveAnnouncement}
        </p>

        <div className="flex items-baseline justify-between gap-3">
          <p className="text-caption font-medium uppercase tracking-[0.08em] text-ink-muted">
            {overline}
          </p>
          {compact && (
            <span className="shrink-0 text-caption text-ink-muted">
              {statusMeta ?? copy.defaultMeta}
            </span>
          )}
        </div>

        {!compact && <h3 className="text-display-h3 mt-2 text-ink">{title}</h3>}

        {!compact && subtitle && (
          <p className="mt-1 text-sm leading-5 text-ink-muted">{subtitle}</p>
        )}

        <AudioScrubber
          currentTime={player.currentTime}
          duration={player.duration}
          label={copy.scrubberLabel}
          valueText={copy.scrubberValueText(player.currentTime, player.duration)}
          disabled={Boolean(player.error)}
          compact={compact}
          onStartScrub={player.startScrub}
          onScrub={player.scrubTo}
          onEndScrub={player.endScrub}
        />

        <AudioControls
          isPlaying={player.isPlaying}
          isLoading={player.isLoading}
          playbackRate={player.playbackRate}
          playVerb={copy.playVerb}
          pauseVerb={copy.pauseVerb}
          speedButtonLabel={copy.speedButtonLabel(player.playbackRate)}
          compact={compact}
          playButtonRef={playButtonRef}
          onTogglePlay={player.togglePlay}
          onCycleSpeed={player.cycleSpeed}
        />

        {player.error && (
          <AudioErrorBanner
            message={player.error.message}
            retryLabel={copy.retryVerb}
            onRetry={player.retry}
          />
        )}
      </section>

      {enableMiniPlayer && (
        <MiniAudioPlayer
          title={title}
          locale={locale}
          visible={showMiniPlayer}
          isPlaying={player.isPlaying}
          isLoading={player.isLoading}
          currentTime={player.currentTime}
          duration={player.duration}
          onTogglePlay={player.togglePlay}
          onDismiss={handleDismissMiniPlayer}
          onExpand={handleExpandFromMiniPlayer}
        />
      )}
    </>
  );
}
