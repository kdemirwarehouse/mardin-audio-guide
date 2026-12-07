"use client";

import { useRef, type KeyboardEvent } from "react";
import type { Locale } from "@/lib/i18n/config";
import {
  AudioControls,
  AudioErrorBanner,
  AudioScrubber,
  DEFAULT_PLAYBACK_SPEEDS,
  getAudioPlayerCopy,
  resolveAudioKeyboardAction,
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
 * Accessible HTML5 audio player component (ROADMAP T16).
 * Supports play/pause, scrubbing, playback speed cycling, per-place/locale position memory,
 * full keyboard control, Media Session integration, and resilient error recovery.
 */
export function AudioPlayer({
  title,
  subtitle,
  locale,
  audioUrl,
  placeSlug,
  compact = false,
  statusMeta,
  initialPlaying = false,
  initialElapsedSeconds = 0,
  durationSeconds = 0,
  speeds = DEFAULT_PLAYBACK_SPEEDS,
  className = "",
}: AudioPlayerProps) {
  const copy = getAudioPlayerCopy(locale);
  const audioRef = useRef<HTMLAudioElement | null>(null);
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
  });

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

  return (
    <section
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

      {!compact && subtitle && <p className="mt-1 text-sm leading-5 text-ink-muted">{subtitle}</p>}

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
  );
}
