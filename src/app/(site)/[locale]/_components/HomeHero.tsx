import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { PlaceImagePlaceholder } from "@/components";
import { getSiteCopy } from "../_lib/copy";

export interface HomeHeroProps {
  locale: Locale;
}

/**
 * Editorial introduction at the top of the home page (`docs/design/02-home.png`).
 * Uses the neutral limestone placeholder until verified photography is added.
 */
export function HomeHero({ locale }: HomeHeroProps) {
  const { home } = getSiteCopy(locale);

  return (
    <section aria-labelledby="home-hero-heading" className="pt-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="home-hero-heading"
            className="text-display-h1 text-ink sm:text-[2.25rem] sm:leading-[2.75rem]"
          >
            {home.heroTitle}
          </h1>

          <p className="mt-2 text-body text-ink-muted">{home.heroSubtitle}</p>
        </div>

        <Link
          href={`/${locale}/explore`}
          prefetch={false}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] border border-border-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-primary"
          >
            <path
              d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <path
              d="M12 12L20 7.5M12 12L4 7.5M12 12V21"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
          </svg>
          <span>{home.explore3dAction}</span>
        </Link>
      </div>

      <div className="mt-4 aspect-[16/9] w-full overflow-hidden rounded-[8px] border border-border/70 sm:aspect-[3/1] sm:max-h-[240px]">
        <PlaceImagePlaceholder label={home.heroVisualLabel} />
      </div>
    </section>
  );
}
