"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import { CloseIcon, PauseIcon, PlayIcon } from "./AudioIcons";
import { getAudioPlayerCopy } from "./copy";
import { formatAudioTime } from "./format";
import { calculateProgressPercent } from "./seek";

export interface MiniAudioPlayerBarProps {
  title: string;
  locale: Locale;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  bottomOffset: string;
  isExiting?: boolean;
  onTogglePlay: () => void;
  onDismiss: () => void;
  onExpand: () => void;
  onAnimationEnd?: () => void;
}

export interface MiniAudioPlayerProps {
  title: string;
  locale: Locale;
  visible: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onDismiss: () => void;
  onExpand: () => void;
}

const DEFAULT_BOTTOM_OFFSET =
  "calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px) + var(--mini-player-gap))";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Pure presentational card for the floating mini audio player.
 * Renders a non-interactive top progress line, single-line title + status/elapsed time
 * expand trigger on the left, and 44x44 play/pause + close controls on the right.
 */
export function MiniAudioPlayerBar({
  title,
  locale,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  bottomOffset,
  isExiting = false,
  onTogglePlay,
  onDismiss,
  onExpand,
  onAnimationEnd,
}: MiniAudioPlayerBarProps) {
  const copy = getAudioPlayerCopy(locale);
  const progressPercent = calculateProgressPercent(currentTime, duration);
  const statusLabel =
    isLoading && isPlaying
      ? copy.miniLoadingLabel
      : isPlaying
        ? copy.miniPlayingLabel
        : copy.miniPausedLabel;

  return (
    <div
      data-mini-audio-player={isExiting ? "exiting" : "visible"}
      aria-hidden={isExiting ? "true" : undefined}
      inert={isExiting || undefined}
      style={{ bottom: bottomOffset }}
      className={[
        "!m-0 fixed inset-x-0 z-20 pointer-events-none",
        isExiting ? "mini-player-exit" : "mini-player-enter",
      ].join(" ")}
      onAnimationEnd={onAnimationEnd}
    >
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-6">
        <section
          aria-label={copy.miniRegionLabel(title)}
          className={[
            "overflow-hidden rounded-[8px] border border-border-strong/45 bg-surface/95 shadow-md backdrop-blur-md",
            isExiting ? "pointer-events-none" : "pointer-events-auto",
          ].join(" ")}
        >
          {/* Display-only progress line along the top edge (scrubbing stays on the full player) */}
          <div aria-hidden="true" className="h-[3px] w-full bg-border-strong/30">
            <div
              className="h-full bg-primary transition-[width] duration-150 ease-linear"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center gap-2 px-2.5 py-2 sm:px-3">
            <button
              type="button"
              onClick={onExpand}
              aria-label={copy.miniExpandLabel(title)}
              className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center rounded-[6px] px-1.5 py-0.5 text-left transition-colors hover:bg-bg/35 cursor-pointer"
            >
              <span className="block truncate font-serif text-[15px] leading-[20px] font-medium text-ink">
                {title}
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 text-caption text-ink-muted">
                <span className="truncate">{statusLabel}</span>
                <span aria-hidden="true">·</span>
                <span aria-hidden="true" className="shrink-0 tabular-nums">
                  {formatAudioTime(currentTime)}
                </span>
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label={isPlaying ? copy.pauseVerb : copy.playVerb}
                aria-pressed={isPlaying}
                aria-busy={isLoading}
                onClick={onTogglePlay}
                className={[
                  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-opacity hover:opacity-90 cursor-pointer",
                  isLoading ? "opacity-80" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {isPlaying ? <PauseIcon /> : <PlayIcon />}
              </button>

              <button
                type="button"
                aria-label={copy.miniCloseLabel}
                onClick={onDismiss}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-bg/50 hover:text-ink cursor-pointer"
              >
                <CloseIcon />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * Floating bottom mini audio player shown above BottomNav while the inline player is off-screen.
 * Unmounts completely when hidden so there are never duplicate Play buttons in the DOM or a11y tree.
 */
export function MiniAudioPlayer({
  title,
  locale,
  visible,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  onTogglePlay,
  onDismiss,
  onExpand,
}: MiniAudioPlayerProps) {
  const [prevVisible, setPrevVisible] = useState(visible);
  const [phase, setPhase] = useState<"hidden" | "visible" | "exiting">(
    visible ? "visible" : "hidden",
  );
  const [measuredNavHeight, setMeasuredNavHeight] = useState<number | null>(null);

  if (prevVisible !== visible) {
    setPrevVisible(visible);
    if (visible) {
      setPhase("visible");
    } else if (phase === "visible") {
      setPhase("exiting");
    }
  }

  // Finish exit transition after ~200 ms (or immediately when reduced motion is active).
  useEffect(() => {
    if (phase !== "exiting") {
      return;
    }

    const delayMs = prefersReducedMotion() ? 0 : 200;
    const timer = window.setTimeout(() => {
      setPhase("hidden");
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [phase]);

  // Add bottom page clearance only while the mini player is active.
  useEffect(() => {
    if (!visible || typeof document === "undefined") {
      return;
    }
    document.documentElement.dataset.miniPlayerOpen = "true";
    return () => {
      delete document.documentElement.dataset.miniPlayerOpen;
    };
  }, [visible]);

  // Measure the live fixed BottomNav height so the mini player never overlaps it (incl. safe area & zoom).
  useEffect(() => {
    if (phase === "hidden" || typeof document === "undefined") {
      return;
    }
    const nav = document.querySelector<HTMLElement>('[data-bottom-nav="true"]');
    if (!nav) {
      return;
    }

    const updateHeight = () => {
      const nextHeight = Math.ceil(nav.getBoundingClientRect().height);
      if (nextHeight > 0) {
        setMeasuredNavHeight(nextHeight);
      }
    };

    updateHeight();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(updateHeight);
    observer.observe(nav);
    return () => {
      observer.disconnect();
    };
  }, [phase]);

  if (phase === "hidden") {
    return null;
  }

  const bottomOffset =
    measuredNavHeight !== null
      ? `calc(${measuredNavHeight}px + var(--mini-player-gap))`
      : DEFAULT_BOTTOM_OFFSET;

  return (
    <MiniAudioPlayerBar
      title={title}
      locale={locale}
      isPlaying={isPlaying}
      isLoading={isLoading}
      currentTime={currentTime}
      duration={duration}
      bottomOffset={bottomOffset}
      isExiting={phase === "exiting"}
      onTogglePlay={onTogglePlay}
      onDismiss={onDismiss}
      onExpand={onExpand}
      onAnimationEnd={() => {
        if (phase === "exiting") {
          setPhase("hidden");
        }
      }}
    />
  );
}
