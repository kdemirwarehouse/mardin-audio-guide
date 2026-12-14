"use client";

import type { Ref } from "react";
import { PauseIcon, PlayIcon } from "./AudioIcons";
import { formatPlaybackRate } from "./format";

export interface AudioControlsProps {
  isPlaying: boolean;
  isLoading: boolean;
  playbackRate: number;
  playVerb: string;
  pauseVerb: string;
  speedButtonLabel: string;
  compact?: boolean;
  playButtonRef?: Ref<HTMLButtonElement>;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
}

export function AudioControls({
  isPlaying,
  isLoading,
  playbackRate,
  playVerb,
  pauseVerb,
  speedButtonLabel,
  compact = false,
  playButtonRef,
  onTogglePlay,
  onCycleSpeed,
}: AudioControlsProps) {
  return (
    <div className={[compact ? "mt-3.5" : "mt-5", "flex items-center justify-between gap-4"].join(" ")}>
      <button
        ref={playButtonRef}
        type="button"
        aria-pressed={isPlaying}
        aria-busy={isLoading}
        onClick={onTogglePlay}
        className="inline-flex min-h-[44px] items-center gap-3 rounded-[6px] pr-2 text-[15px] font-medium text-ink transition-opacity hover:opacity-90 cursor-pointer"
      >
        <span
          className={[
            "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-opacity",
            isLoading ? "opacity-80" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </span>
        <span>{isPlaying ? pauseVerb : playVerb}</span>
      </button>

      <button
        type="button"
        aria-label={speedButtonLabel}
        onClick={onCycleSpeed}
        className="min-h-[44px] min-w-[52px] shrink-0 rounded-[6px] border border-border-strong bg-transparent px-3 text-sm font-medium text-ink tabular-nums transition-colors hover:bg-bg/40 cursor-pointer"
      >
        {formatPlaybackRate(playbackRate)}
      </button>
    </div>
  );
}
