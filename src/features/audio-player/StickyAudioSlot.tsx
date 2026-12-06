"use client";

import type { ReactNode } from "react";
import { useStickyPinned } from "./useStickyPinned";

export interface StickyAudioSlotProps {
  children: ReactNode;
}

/**
 * Keeps the audio player reachable below the place header while scrolling on mobile (< 640 px),
 * without horizontal overflow at 390 px and without altering desktop flow (>= 640 px).
 *
 * Returns a Fragment so the sticky container stays a direct child of the article scroll column.
 */
export function StickyAudioSlot({ children }: StickyAudioSlotProps) {
  const { sentinelRef, isPinned } = useStickyPinned(true);

  return (
    <>
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none h-0 w-full sm:hidden"
      />
      <div
        data-sticky-pinned={isPinned ? "true" : "false"}
        className={[
          "!mt-0 sticky top-0 z-20 -mx-4 bg-bg/95 px-4 py-1.5 backdrop-blur-[2px] transition-colors",
          "sm:!mt-6 sm:static sm:z-auto sm:mx-0 sm:border-b-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none",
          isPinned ? "border-b border-border/80" : "border-b border-transparent",
        ].join(" ")}
      >
        {children}
      </div>
    </>
  );
}
