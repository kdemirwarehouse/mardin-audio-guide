"use client";

import type { ChangeEvent, PointerEvent } from "react";
import { formatAudioTime } from "./format";
import { calculateProgressPercent } from "./seek";

export interface AudioScrubberProps {
  currentTime: number;
  duration: number;
  label: string;
  valueText: string;
  disabled?: boolean;
  compact?: boolean;
  onStartScrub: () => void;
  onScrub: (seconds: number) => void;
  onEndScrub: (seconds: number) => void;
}

export function AudioScrubber({
  currentTime,
  duration,
  label,
  valueText,
  disabled = false,
  compact = false,
  onStartScrub,
  onScrub,
  onEndScrub,
}: AudioScrubberProps) {
  const safeMax = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clampedValue = safeMax > 0 ? Math.min(Math.max(0, currentTime), safeMax) : 0;
  const progressPercent = calculateProgressPercent(clampedValue, safeMax);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = Number(event.target.value);
    if (Number.isFinite(nextValue)) {
      onScrub(nextValue);
    }
  };

  const handlePointerFinish = (event: PointerEvent<HTMLInputElement>) => {
    const nextValue = Number(event.currentTarget.value);
    onEndScrub(Number.isFinite(nextValue) ? nextValue : clampedValue);
  };

  return (
    <div className={compact ? "mt-1.5" : "mt-4"}>
      {/* 44 px minimum touch target wrapper (DESIGN.md §4) */}
      <div className="relative flex min-h-[44px] items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none relative h-[3px] w-full rounded-full bg-border-strong/45"
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-primary"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <input
          type="range"
          min={0}
          max={safeMax > 0 ? safeMax : 1}
          step={0.5}
          value={clampedValue}
          disabled={disabled || safeMax <= 0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={Math.round(safeMax)}
          aria-valuenow={Math.round(clampedValue)}
          aria-valuetext={valueText}
          onPointerDown={onStartScrub}
          onChange={handleChange}
          onPointerUp={handlePointerFinish}
          onPointerCancel={handlePointerFinish}
          className="audio-scrubber absolute inset-0 m-0 h-full w-full rounded-[6px] disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <div
        aria-hidden="true"
        className="-mt-1 flex items-center justify-between text-caption tabular-nums text-ink-muted"
      >
        <span>{formatAudioTime(clampedValue)}</span>
        <span>{formatAudioTime(safeMax)}</span>
      </div>
    </div>
  );
}
