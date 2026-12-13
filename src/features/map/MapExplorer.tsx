"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { CategoryFilterBar } from "@/components/CategoryFilterBar";
import type { CategoryFilterValue } from "@/components/categories";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceSummaryDTO } from "@/server/places/types";
import { GEOLOCATION_TIMEOUT_MS } from "./constants";
import { getMapCopy } from "./copy";
import { filterPlacesByCategory, partitionPlacesByLocation } from "./geometry";
import type { UserCoordinates } from "./LeafletMapCanvas";
import { MapPlacesList } from "./MapPlacesList";

type ViewMode = "map" | "list";
type GeoStatus =
  | { state: "idle" }
  | { state: "locating" }
  | { state: "found" }
  | { state: "error"; message: string };

function MapSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full w-full flex-col items-center justify-center gap-3 bg-surface px-6 text-center text-ink-muted"
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="text-secondary"
      >
        <path
          d="M3.75 6.25L9 4.25L15 6.75L20.25 4.75V17.75L15 19.75L9 17.25L3.75 19.25V6.25Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M9 4.25V17.25" stroke="currentColor" strokeWidth="1.6" />
        <path d="M15 6.75V19.75" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

const LazyLeafletMapCanvas = dynamic(() => import("./LeafletMapCanvas"), {
  ssr: false,
  loading: () => <MapSkeleton label="…" />,
});

function MapPinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.75 6.25L9 4.25L15 6.75L20.25 4.75V17.75L15 19.75L9 17.25L3.75 19.25V6.25Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 4.25V17.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M15 6.75V19.75" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M8 6H20M8 12H20M8 18H20M4 6H4.01M4 12H4.01M4 18H4.01"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CrosshairIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3V6M12 18V21M3 12H6M18 12H21"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export interface MapExplorerProps {
  places: readonly PlaceSummaryDTO[];
  locale: Locale;
}

/**
 * Interactive map + accessible list explorer for Mardin's published places (ROADMAP T8).
 * Leaflet is strictly client-only and lazy-loaded; geolocation is requested only on explicit click.
 */
export function MapExplorer({ places, locale }: MapExplorerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("map");
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterValue>("ALL");
  const [userLocation, setUserLocation] = useState<UserCoordinates | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>({ state: "idle" });

  const copy = getMapCopy(locale);

  const filteredPlaces = useMemo(
    () => filterPlacesByCategory(places, selectedCategory),
    [places, selectedCategory]
  );

  const { mapped: mappedPlaces } = useMemo(
    () => partitionPlacesByLocation(filteredPlaces),
    [filteredPlaces]
  );

  // Never called on mount — only invoked when the visitor explicitly taps "My location".
  const handleLocateMe = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus({ state: "error", message: copy.locationUnsupportedMessage });
      return;
    }

    setGeoStatus({ state: "locating" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        setGeoStatus({ state: "found" });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGeoStatus({ state: "error", message: copy.locationDeniedMessage });
        } else if (error.code === error.TIMEOUT) {
          setGeoStatus({ state: "error", message: copy.locationTimeoutMessage });
        } else {
          setGeoStatus({ state: "error", message: copy.locationUnavailableMessage });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: 60_000,
      }
    );
  }, [
    copy.locationDeniedMessage,
    copy.locationTimeoutMessage,
    copy.locationUnavailableMessage,
    copy.locationUnsupportedMessage,
  ]);

  const countLabel =
    viewMode === "map"
      ? copy.formatPinnedCount(mappedPlaces.length, filteredPlaces.length)
      : copy.formatListCount(filteredPlaces.length);

  return (
    <section aria-labelledby="map-page-heading" className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          <h1 id="map-page-heading" className="text-display-h1 text-ink">
            {copy.heading}
          </h1>
          <p className="text-body text-ink-muted">{copy.subtitle}</p>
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
          <span>{copy.explore3dLinkLabel}</span>
        </Link>
      </header>

      <CategoryFilterBar
        locale={locale}
        selected={selectedCategory}
        onSelect={setSelectedCategory}
        wrapOnDesktop
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={copy.viewToggleLabel}
          className="inline-flex rounded-[6px] border border-border bg-surface p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === "map"}
            onClick={() => setViewMode("map")}
            className={[
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-medium transition-colors",
              viewMode === "map"
                ? "bg-ink text-bg"
                : "text-ink hover:bg-bg/60",
            ].join(" ")}
          >
            <MapPinIcon />
            <span>{copy.mapViewLabel}</span>
          </button>

          <button
            type="button"
            aria-pressed={viewMode === "list"}
            onClick={() => setViewMode("list")}
            className={[
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-medium transition-colors",
              viewMode === "list"
                ? "bg-ink text-bg"
                : "text-ink hover:bg-bg/60",
            ].join(" ")}
          >
            <ListIcon />
            <span>{copy.listViewLabel}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {viewMode === "map" && (
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={geoStatus.state === "locating"}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] border border-border-strong bg-bg px-3.5 text-sm font-medium text-ink transition-colors hover:bg-surface disabled:cursor-wait disabled:opacity-70"
            >
              <CrosshairIcon />
              <span>
                {geoStatus.state === "locating"
                  ? copy.locatingLabel
                  : copy.myLocationButton}
              </span>
            </button>
          )}

          <span
            aria-live="polite"
            className="text-caption tabular-nums text-ink-muted"
          >
            {countLabel}
          </span>
        </div>
      </div>

      {viewMode === "map" && geoStatus.state === "found" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-[6px] border border-border bg-surface px-4 py-2.5 text-sm text-ink"
        >
          <span>{copy.locationFoundMessage}</span>
          <button
            type="button"
            onClick={() => setGeoStatus({ state: "idle" })}
            aria-label={copy.dismissNoticeLabel}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[4px] text-ink-muted hover:bg-bg/60 hover:text-ink"
          >
            ×
          </button>
        </div>
      )}

      {viewMode === "map" && geoStatus.state === "error" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-[6px] border border-border-strong bg-surface px-4 py-2.5 text-sm text-ink"
        >
          <span>{geoStatus.message}</span>
          <button
            type="button"
            onClick={() => setGeoStatus({ state: "idle" })}
            aria-label={copy.dismissNoticeLabel}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[4px] text-ink-muted hover:bg-bg/60 hover:text-ink"
          >
            ×
          </button>
        </div>
      )}

      {viewMode === "map" ? (
        <div className="space-y-3">
          {mappedPlaces.length === 0 && (
            <div
              role="status"
              className="rounded-[6px] border border-border bg-surface px-4 py-3 text-sm text-ink-muted"
            >
              {copy.noPinnedPlacesBanner}
            </div>
          )}

          <div className="isolate relative z-0 h-[62dvh] min-h-[380px] max-h-[640px] w-full overflow-hidden rounded-[8px] border border-border bg-surface">
            <LazyLeafletMapCanvas
              places={mappedPlaces}
              locale={locale}
              userLocation={userLocation}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[6px] px-2 text-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {copy.switchToListHint}
            </button>
          </div>
        </div>
      ) : (
        <MapPlacesList
          allPlacesCount={places.length}
          places={filteredPlaces}
          locale={locale}
          onResetCategory={() => setSelectedCategory("ALL")}
        />
      )}
    </section>
  );
}
