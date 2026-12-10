"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PhotoCredit } from "./PhotoCredit";
import { resolveCoverAlt } from "./cover";

export interface GalleryImage {
  url: string;
  /** Alt text in the page's language; the building's title is used when it is empty. */
  alt?: string | null;
  credit?: string | null;
  sourceUrl?: string | null;
}

export interface PhotoGalleryProps {
  images: GalleryImage[];
  /** The building's title: the alt text of a photo that has none. */
  title: string;
  locale: "tr" | "en";
  /** `sizes` for next/image, e.g. "(max-width: 767px) 100vw, 432px". */
  sizes: string;
  /** Classes of the frame (aspect ratio, border, radius). Every photo is cropped to this one frame with `object-fit: cover`. */
  frameClassName?: string;
  /** Inside a card: tapping a photo opens this page. Scrolling sideways never does (a browser sends no click after a scroll). */
  href?: string;
  /** The first photo loads at once (the one the page needs first); the others are lazy. */
  priority?: boolean;
  /** Extra content on top of the photos (the page's back button and language switcher, a category tag). */
  overlay?: ReactNode;
  /** Classes of the credit line under the frame. */
  creditClassName?: string;
  /** The credit is never a link (inside a card that is already a link). */
  plainCredit?: boolean;
}

const COPY = {
  tr: { gallery: "Fotoğraf galerisi", previous: "Önceki fotoğraf", next: "Sonraki fotoğraf", slide: "Fotoğraf" },
  en: { gallery: "Photo gallery", previous: "Previous photo", next: "Next photo", slide: "Photo" },
} as const;

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d={direction === "left" ? "M12.5 4.5L7 10l5.5 5.5" : "M7.5 4.5L13 10l-5.5 5.5"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const arrowClass =
  "pointer-events-auto absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border/80 bg-bg/90 text-ink backdrop-blur-[4px] transition-opacity hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:pointer-events-none disabled:opacity-0";

/**
 * Horizontal photo gallery (T27, ADR-027): CSS scroll-snap, no autoplay. Previous / next buttons for keyboard and screen
 * readers, a counter ("2 / 3") and dots, and the credit of the photo that is showing under the frame.
 * The photos share one fixed frame, so different aspect ratios are cropped, never stretched.
 */
export function PhotoGallery({
  images,
  title,
  locale,
  sizes,
  frameClassName = "aspect-[16/10] w-full",
  href,
  priority = false,
  overlay,
  creditClassName = "",
  plainCredit = false,
}: PhotoGalleryProps) {
  const copy = COPY[locale];
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const frame = useRef(0);
  const count = images.length;

  const onScroll = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const el = scroller.current;
      if (!el || el.clientWidth === 0) return;
      setIndex(Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))));
    });
  }, [count]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const goTo = (next: number): void => {
    const el = scroller.current;
    if (!el) return;
    const target = Math.min(count - 1, Math.max(0, next));
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: target * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setIndex(target);
  };

  const current = images[index];

  return (
    <div role="group" aria-roledescription="carousel" aria-label={copy.gallery}>
      <div className={["relative overflow-hidden", frameClassName].join(" ")}>
        <div
          ref={scroller}
          onScroll={onScroll}
          tabIndex={0}
          aria-label={copy.gallery}
          className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-secondary [&::-webkit-scrollbar]:hidden"
        >
          {images.map((image, position) => {
            const picture = (
              <Image
                src={image.url}
                alt={resolveCoverAlt(image.alt, title)}
                fill
                sizes={sizes}
                priority={priority && position === 0}
                loading={priority && position === 0 ? undefined : "lazy"}
                // Photos are already resized to 1600 px WebP at upload (ADR-026); the exact URL is also what "save offline" caches.
                unoptimized
                draggable={false}
                className="object-cover"
              />
            );
            return (
              <div
                key={image.url}
                role="group"
                aria-roledescription="slide"
                aria-label={`${copy.slide} ${position + 1} / ${count}`}
                className="relative h-full w-full shrink-0 snap-center snap-always"
              >
                {href ? (
                  <Link href={href} tabIndex={-1} prefetch className="absolute inset-0 block">
                    {picture}
                  </Link>
                ) : (
                  picture
                )}
              </div>
            );
          })}
        </div>

        {overlay}

        <div className="pointer-events-none absolute inset-0 z-10">
          <button type="button" aria-label={copy.previous} disabled={index === 0} onClick={() => goTo(index - 1)} className={`${arrowClass} left-2`}>
            <Chevron direction="left" />
          </button>
          <button type="button" aria-label={copy.next} disabled={index === count - 1} onClick={() => goTo(index + 1)} className={`${arrowClass} right-2`}>
            <Chevron direction="right" />
          </button>

          <div aria-hidden="true" className="absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5">
            {images.map((image, position) => (
              <span key={image.url} className={`h-1.5 rounded-full bg-bg/90 shadow-[0_0_0_1px_rgba(0,0,0,0.25)] transition-all ${position === index ? "w-4" : "w-1.5 opacity-70"}`} />
            ))}
          </div>

          <p aria-live="polite" className="absolute bottom-2 right-2 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-medium leading-4 text-bg">
            {index + 1} / {count}
          </p>
        </div>
      </div>

      <PhotoCredit credit={current?.credit} sourceUrl={current?.sourceUrl} locale={locale} plain={plainCredit} className={creditClassName} />
    </div>
  );
}
