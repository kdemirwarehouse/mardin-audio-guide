"use client";

import { RetryIcon } from "./AudioIcons";

export interface AudioErrorBannerProps {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}

export function AudioErrorBanner({ message, retryLabel, onRetry }: AudioErrorBannerProps) {
  return (
    <div
      role="alert"
      className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-primary/40 bg-bg/70 px-3.5 py-2.5"
    >
      <p className="min-w-0 flex-1 text-sm leading-5 text-ink">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] border border-border-strong bg-transparent px-3.5 text-sm font-medium text-ink transition-colors hover:bg-bg/80 cursor-pointer"
      >
        <RetryIcon />
        <span>{retryLabel}</span>
      </button>
    </div>
  );
}
