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
      <h1
        id="home-hero-heading"
        className="text-display-h1 text-ink sm:text-[2.25rem] sm:leading-[2.75rem]"
      >
        {home.heroTitle}
      </h1>

      <p className="mt-2 text-body text-ink-muted">{home.heroSubtitle}</p>

      <div className="mt-4 aspect-[16/9] w-full overflow-hidden rounded-[8px] border border-border/70 sm:aspect-[3/1] sm:max-h-[240px]">
        <PlaceImagePlaceholder label={home.heroVisualLabel} />
      </div>
    </section>
  );
}
