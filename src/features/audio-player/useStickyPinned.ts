"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tracks whether a sticky element has become pinned at the top of the viewport
 * by observing a zero-height sentinel placed immediately above it.
 */
export function useStickyPinned(enabled: boolean) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 },
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [enabled]);

  return { sentinelRef, isPinned: enabled ? isPinned : false };
}
