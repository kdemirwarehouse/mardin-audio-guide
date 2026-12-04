import type { Locale } from "@/lib/i18n/config";
import { getDirectionsUrl } from "@/lib/maps";
import type { PlaceDetailDTO, PlaceLocationDTO } from "@/server/places";
import {
  AudioPlayer,
  Badge,
  Button,
  CategoryTag,
  MarkdownContent,
  PlaceHero,
  SourcesList,
} from "@/components";
import { getSiteCopy } from "../../../_lib/copy";

export interface PlaceDetailViewProps {
  place: PlaceDetailDTO;
  locale: Locale;
}

function resolveDirectionsUrl(location: PlaceLocationDTO | null): string | null {
  if (!location) return null;
  try {
    return getDirectionsUrl(location.latitude, location.longitude);
  } catch {
    return null;
  }
}

/**
 * Full place detail article layout matching `docs/design/03-place.png`.
 * AudioPlayer stays visual-only in T7 and is hidden whenever `place.audio` is null.
 */
export function PlaceDetailView({ place, locale }: PlaceDetailViewProps) {
  const copy = getSiteCopy(locale);
  const directionsUrl = resolveDirectionsUrl(place.location);
  const audioDurationSeconds =
    place.audio?.durationMs && place.audio.durationMs > 0
      ? Math.max(1, Math.round(place.audio.durationMs / 1000))
      : 240;

  return (
    <article>
      <div className="sm:px-6">
        <PlaceHero
          title={place.title}
          locale={locale}
          backHref={`/${locale}`}
          backLabel={copy.place.backToPlaces}
          coverImageUrl={place.coverImageUrl}
        />
      </div>

      <div className="space-y-6 px-4 pt-5 sm:px-6 sm:pt-7">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <CategoryTag category={place.category} locale={locale} tone="solid" />
            {place.period && (
              <p className="text-sm leading-5 text-ink-muted">
                {copy.place.periodPrefix} {place.period}
              </p>
            )}
          </div>

          <h1 className="text-display-h1 text-ink sm:text-[2.25rem] sm:leading-[2.75rem]">
            {place.title}
          </h1>

          {place.isMachineTranslated && (
            <div>
              <Badge variant="machine-translated" />
            </div>
          )}
        </header>

        {place.audio && (
          <AudioPlayer
            title={place.title}
            locale={locale}
            compact
            statusMeta={copy.place.audioMeta}
            initialPlaying={false}
            initialElapsedSeconds={0}
            durationSeconds={audioDurationSeconds}
          />
        )}

        {place.summary && (
          <p className="text-[17px] leading-[28px] text-ink-muted">{place.summary}</p>
        )}

        <MarkdownContent content={place.body} />

        <SourcesList
          sources={place.sources}
          locale={locale}
          heading={copy.place.sourcesHeading}
          className="mt-2"
        />

        {directionsUrl && (
          <div className="pt-2">
            <Button variant="mapLink" fullWidth href={directionsUrl}>
              {copy.place.getDirections}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
