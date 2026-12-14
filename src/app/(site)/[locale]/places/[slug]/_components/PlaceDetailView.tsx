import type { Locale } from "@/lib/i18n/config";
import { getDirectionsUrl } from "@/lib/maps";
import { toManifestEntry, type PlaceDetailDTO, type PlaceLocationDTO } from "@/server/places";
import {
  AudioPlayer,
  Badge,
  Button,
  CategoryTag,
  MarkdownContent,
  PlaceHero,
  SourcesList,
} from "@/components";
import { durationMsToSeconds } from "@/features/audio-player";
import { SaveOfflineButton } from "@/features/offline/SaveOfflineButton";
import { StreetViewSection } from "@/features/street-view";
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
 * AudioPlayer renders only when `place.audio?.url` exists, scrolls in normal flow,
 * and shows a floating mini player bar once playback starts and the inline player leaves view.
 */
export function PlaceDetailView({ place, locale }: PlaceDetailViewProps) {
  const copy = getSiteCopy(locale);
  const directionsUrl = resolveDirectionsUrl(place.location);
  const audioUrl = place.audio?.url?.trim() || null;
  const audioDurationSeconds = durationMsToSeconds(place.audio?.durationMs);

  return (
    <article>
      <div className="sm:px-6">
        <PlaceHero
          title={place.title}
          locale={locale}
          backHref={`/${locale}`}
          backLabel={copy.place.backToPlaces}
          coverImageUrl={place.coverImageUrl}
          coverImageAlt={place.coverImageAlt}
          coverImageCredit={place.coverImageCredit}
          coverImageSourceUrl={place.coverImageSourceUrl}
          images={place.images}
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

        {audioUrl && (
          <AudioPlayer
            title={place.title}
            locale={locale}
            audioUrl={audioUrl}
            placeSlug={place.slug}
            compact
            enableMiniPlayer
            statusMeta={copy.place.audioMeta}
            durationSeconds={audioDurationSeconds}
          />
        )}

        <SaveOfflineButton entry={toManifestEntry(place)} locale={locale} />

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

        <StreetViewSection streetView={place.streetView} placeTitle={place.title} locale={locale} />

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
