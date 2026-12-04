"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";

export interface AudioPlayerProps {
  title: string;
  subtitle?: string;
  locale: Locale;
  /** Compact place-detail presentation: omits repeated H3 heading and displays a right-aligned meta label. */
  compact?: boolean;
  /** Optional right-aligned label in compact header (defaults to "Sesli anlatım" / "Audio guide"). */
  statusMeta?: string;
  /** Initial visual state for T4/T7 preview (real audio playback arrives in T16). */
  initialPlaying?: boolean;
  /** Elapsed time in seconds (visual preview). */
  initialElapsedSeconds?: number;
  /** Total duration in seconds (visual preview). */
  durationSeconds?: number;
  /** Playback speeds cycled on click. */
  speeds?: readonly number[];
  className?: string;
}

const DEFAULT_SPEEDS = [1, 1.25, 1.5, 0.75] as const;

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.25 2.75L13 8L4.25 13.25V2.75Z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3.5" y="2.75" width="3" height="10.5" rx="0.75" fill="currentColor" />
      <rect x="9.5" y="2.75" width="3" height="10.5" rx="0.75" fill="currentColor" />
    </svg>
  );
}

/**
 * Visual-only AudioPlayer component (ROADMAP T4).
 * Real HTMLAudioElement / Media Session playback logic is implemented in ROADMAP T16.
 */
export function AudioPlayer({
  title,
  subtitle,
  locale,
  compact = false,
  statusMeta,
  initialPlaying = false,
  initialElapsedSeconds = 84,
  durationSeconds = 240,
  speeds = DEFAULT_SPEEDS,
  className = "",
}: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(initialPlaying);
  const [elapsed, setElapsed] = useState(
    Math.min(Math.max(0, initialElapsedSeconds), Math.max(1, durationSeconds)),
  );
  const [speedIndex, setSpeedIndex] = useState(0);

  const safeDuration = Math.max(1, durationSeconds);
  const progressPercent = Math.min(100, Math.max(0, (elapsed / safeDuration) * 100));
  const currentSpeed = speeds[speedIndex] ?? 1;

  const copy =
    locale === "tr"
      ? {
          playingOverline: "ŞİMDİ ÇALIYOR",
          pausedOverline: "DİNLEMEYE DEVAM ET",
          defaultMeta: "Sesli anlatım",
          playVerb: "Oynat",
          pauseVerb: "Duraklat",
          scrubberLabel: "Sesli anlatım konumu",
          speedLabel: `Oynatma hızı: ${currentSpeed}x`,
          regionLabel: `Sesli anlatım oynatıcı: ${title}`,
        }
      : {
          playingOverline: "NOW PLAYING",
          pausedOverline: "CONTINUE LISTENING",
          defaultMeta: "Audio guide",
          playVerb: "Play",
          pauseVerb: "Pause",
          scrubberLabel: "Audio narration position",
          speedLabel: `Playback speed: ${currentSpeed}x`,
          regionLabel: `Audio player: ${title}`,
        };

  return (
    <section
      aria-label={copy.regionLabel}
      className={[
        "rounded-[8px] bg-surface border border-border/70",
        compact ? "p-5" : "p-6",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-caption uppercase tracking-[0.08em] text-ink-muted font-medium">
          {isPlaying ? copy.playingOverline : copy.pausedOverline}
        </p>
        {compact && (
          <span className="text-caption text-ink-muted">{statusMeta ?? copy.defaultMeta}</span>
        )}
      </div>

      {!compact && <h3 className="text-display-h3 text-ink mt-2">{title}</h3>}

      {!compact && subtitle && <p className="mt-1 text-sm leading-5 text-ink-muted">{subtitle}</p>}

      {/* Scrubber track + accessible 44 px touch area */}
      <div className={compact ? "mt-3" : "mt-5"}>
        <div className="relative flex items-center min-h-[32px]">
          <div className="pointer-events-none relative h-[3px] w-full rounded-full bg-border-strong/45">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-primary"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={safeDuration}
            value={elapsed}
            aria-label={copy.scrubberLabel}
            aria-valuetext={`${formatTime(elapsed)} / ${formatTime(safeDuration)}`}
            onChange={(event) => setElapsed(Number(event.target.value))}
            className="audio-scrubber absolute inset-0 h-full w-full m-0"
          />
        </div>

        <div className="mt-1 flex items-center justify-between text-caption tabular-nums text-ink-muted">
          <span>{formatTime(elapsed)}</span>
          <span>{formatTime(safeDuration)}</span>
        </div>
      </div>

      {/* Controls: explicit Play/Pause icon + verb paired with speed toggle */}
      <div className="mt-5 flex items-center justify-between gap-4">
        <button
          type="button"
          aria-pressed={isPlaying}
          onClick={() => setIsPlaying((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-3 rounded-[6px] pr-2 text-[15px] font-medium text-ink transition-opacity hover:opacity-90 cursor-pointer"
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </span>
          <span>{isPlaying ? copy.pauseVerb : copy.playVerb}</span>
        </button>

        <button
          type="button"
          aria-label={copy.speedLabel}
          onClick={() => setSpeedIndex((prev) => (prev + 1) % speeds.length)}
          className="min-h-[44px] min-w-[52px] rounded-[6px] border border-border-strong bg-transparent px-3 text-sm font-medium text-ink tabular-nums transition-colors hover:bg-bg/40 cursor-pointer"
        >
          {currentSpeed}x
        </button>
      </div>
    </section>
  );
}
