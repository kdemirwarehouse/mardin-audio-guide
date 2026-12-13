"use client";

import dynamic from "next/dynamic";
import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { EmptyState } from "@/components/EmptyState";
import { PlaceCard } from "@/components/PlaceCard";
import { buildPlaceHref, isValidCoordinate } from "@/features/map/geometry";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceSummaryDTO } from "@/server/places/types";
import { getDioramaCopy } from "./copy";
import { PlaceDetailCard } from "./PlaceDetailCard";
import { projectPlacesToIsland } from "./terrain";
import type { LightingMode } from "./theme";

type ViewMode = "diorama" | "list";

function DioramaSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        background:
          "linear-gradient(180deg, #3B2820 0%, #6A4431 55%, #261E19 100%)",
      }}
      className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-[#F3E9D9]"
    >
      <svg
        width="36"
        height="36"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="text-[#D9987C]"
      >
        <path
          d="M12 3L21 7.8L12 12.6L3 7.8L12 3Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M3 12.3L12 17.1L21 12.3"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M3 16.5L12 21.3L21 16.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

const LazyDioramaCanvas = dynamic(() => import("./DioramaCanvas"), {
  ssr: false,
  loading: () => <DioramaSkeleton label="…" />,
});

interface CanvasErrorBoundaryProps {
  onError: () => void;
  children: ReactNode;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CubeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

function ResetIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 4.5V8.7H8.2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

let cachedWebglSupport: boolean | null = null;

function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") return false;
  if (cachedWebglSupport !== null) return cachedWebglSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      cachedWebglSupport = false;
      return false;
    }
    const ext = gl.getExtension("WEBGL_lose_context");
    ext?.loseContext();
    cachedWebglSupport = true;
    return true;
  } catch {
    cachedWebglSupport = false;
    return false;
  }
}

const emptySubscribe = () => () => {};

function subscribeOnline(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function subscribeReducedMotion(callback: () => void): () => void {
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface DioramaExplorerProps {
  places: readonly PlaceSummaryDTO[];
  locale: Locale;
}

/**
 * Interactive 3D Mardin old-town diorama + accessible HTML places list (ROADMAP T32).
 *
 * - Loads three.js strictly client-side via `next/dynamic(..., { ssr: false })`.
 * - Falls back cleanly to the HTML list when offline, when WebGL is unavailable, or on context loss.
 * - Always renders the illustrative disclaimer and accessible place links below the canvas.
 */
export function DioramaExplorer({ places, locale }: DioramaExplorerProps) {
  const copy = getDioramaCopy(locale);

  const [lightingMode, setLightingMode] = useState<LightingMode>("sunset");
  const [viewMode, setViewMode] = useState<ViewMode>("diorama");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const [contextLost, setContextLost] = useState<boolean>(false);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const webglSupported = useSyncExternalStore(
    emptySubscribe,
    detectWebGLSupport,
    () => true
  );
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    () => true
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  const webglAvailable = webglSupported && !contextLost;
  const isOffline = !isOnline;

  const projectedPlaces = useMemo(
    () => projectPlacesToIsland(places),
    [places]
  );

  const selectedPlace = useMemo(
    () =>
      selectedSlug
        ? places.find((place) => place.slug === selectedSlug) ?? null
        : null,
    [places, selectedSlug]
  );

  const handleContextLost = useCallback(() => {
    setContextLost(true);
    setSelectedSlug(null);
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedSlug(null);
    setResetSignal((n) => n + 1);
  }, []);

  const canRender3D = viewMode === "diorama" && webglAvailable && !isOffline;
  const countLabel = canRender3D
    ? copy.formatPinnedCount(projectedPlaces.length, places.length)
    : copy.formatListCount(places.length);

  return (
    <section aria-labelledby="explore-page-heading" className="space-y-5">
      <header className="space-y-2">
        <h1 id="explore-page-heading" className="text-display-h1 text-ink">
          {copy.heading}
        </h1>
        <p className="text-body text-ink-muted">{copy.subtitle}</p>
        <p className="inline-flex items-center gap-2 rounded-[4px] border border-border bg-surface px-3 py-1.5 text-caption font-medium text-ink-muted">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-secondary"
          />
          <span>{copy.illustrativeNote}</span>
        </p>
      </header>

      {/* Controls toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sunset <-> Night lighting toggle */}
          <div
            role="group"
            aria-label={copy.lightingToggleLabel}
            className="inline-flex rounded-[6px] border border-border bg-surface p-1"
          >
            <button
              type="button"
              aria-pressed={lightingMode === "sunset"}
              onClick={() => setLightingMode("sunset")}
              className={[
                "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary",
                lightingMode === "sunset"
                  ? "bg-primary text-on-primary"
                  : "text-ink hover:bg-bg/60",
              ].join(" ")}
            >
              <SunIcon />
              <span>{copy.sunsetLabel}</span>
            </button>

            <button
              type="button"
              aria-pressed={lightingMode === "night"}
              onClick={() => setLightingMode("night")}
              className={[
                "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary",
                lightingMode === "night"
                  ? "bg-ink text-bg"
                  : "text-ink hover:bg-bg/60",
              ].join(" ")}
            >
              <MoonIcon />
              <span>{copy.nightLabel}</span>
            </button>
          </div>

          {/* 3D Diorama <-> List view toggle */}
          <div
            role="group"
            aria-label={copy.viewToggleLabel}
            className="inline-flex rounded-[6px] border border-border bg-surface p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === "diorama"}
              onClick={() => setViewMode("diorama")}
              className={[
                "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary",
                viewMode === "diorama"
                  ? "bg-ink text-bg"
                  : "text-ink hover:bg-bg/60",
              ].join(" ")}
            >
              <CubeIcon />
              <span>{copy.dioramaViewLabel}</span>
            </button>

            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={[
                "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary",
                viewMode === "list"
                  ? "bg-ink text-bg"
                  : "text-ink hover:bg-bg/60",
              ].join(" ")}
            >
              <ListIcon />
              <span>{copy.listViewLabel}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canRender3D && (
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-border-strong bg-bg px-3 text-sm font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
            >
              <ResetIcon />
              <span>{copy.resetCameraLabel}</span>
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

      {/* Offline fallback notice */}
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[8px] border border-border-strong bg-surface p-4 text-sm text-ink"
        >
          <p className="font-medium">{copy.offlineFallbackTitle}</p>
          <p className="mt-1 text-ink-muted">{copy.offlineFallbackBody}</p>
        </div>
      )}

      {/* WebGL unavailable / context lost notice */}
      {!isOffline && !webglAvailable && viewMode === "diorama" && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[8px] border border-border-strong bg-surface p-4 text-sm text-ink"
        >
          <p className="font-medium">{copy.webglFallbackTitle}</p>
          <p className="mt-1 text-ink-muted">{copy.webglFallbackBody}</p>
        </div>
      )}

      {/* 3D Diorama viewport */}
      {canRender3D && (
        <div className="space-y-2.5">
          {places.length > 0 && projectedPlaces.length === 0 && (
            <div
              role="status"
              className="rounded-[6px] border border-border bg-surface px-4 py-3 text-sm text-ink-muted"
            >
              {copy.noMappedPlacesNotice}
            </div>
          )}

          <div
            className="isolate relative h-[64dvh] min-h-[400px] max-h-[680px] w-full overflow-hidden rounded-[8px] border border-border bg-[#261E19]"
          >
            {mounted ? (
              <CanvasErrorBoundary onError={handleContextLost}>
                <LazyDioramaCanvas
                  projectedPlaces={projectedPlaces}
                  locale={locale}
                  lightingMode={lightingMode}
                  selectedSlug={selectedSlug}
                  onSelectPlace={setSelectedSlug}
                  resetSignal={resetSignal}
                  prefersReducedMotion={prefersReducedMotion}
                  onContextLost={handleContextLost}
                />
              </CanvasErrorBoundary>
            ) : (
              <DioramaSkeleton label={copy.loadingLabel} />
            )}

            {/* Selected place card overlay */}
            {selectedPlace && (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center sm:inset-x-auto sm:right-4 sm:bottom-4 sm:justify-end">
                <PlaceDetailCard
                  place={selectedPlace}
                  locale={locale}
                  onClose={() => setSelectedSlug(null)}
                />
              </div>
            )}
          </div>

          <p className="text-caption text-ink-muted">{copy.orbitHint}</p>
        </div>
      )}

      {/* Accessible HTML places list — always available below canvas or as primary fallback */}
      <section
        aria-labelledby="diorama-places-heading"
        className="space-y-4 pt-2"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="diorama-places-heading"
              className="text-display-h2 text-ink"
            >
              {copy.listSectionHeading}
            </h2>
            <p className="text-sm text-ink-muted">{copy.listSectionHint}</p>
          </div>
          <span className="text-caption tabular-nums text-ink-muted">
            {copy.formatListCount(places.length)}
          </span>
        </div>

        {places.length === 0 ? (
          <EmptyState variant="no-places" locale={locale} />
        ) : (
          <ul
            role="list"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6"
          >
            {places.map((place) => {
              const hasCoords =
                place.location !== null &&
                isValidCoordinate(
                  place.location.latitude,
                  place.location.longitude
                );

              return (
                <li key={place.slug} className="flex flex-col gap-1.5">
                  <PlaceCard
                    title={place.title}
                    category={place.category}
                    locale={locale}
                    period={place.period}
                    summary={place.summary}
                    coverImageUrl={place.coverImageUrl}
                    coverImageAlt={place.coverImageAlt}
                    coverImageCredit={place.coverImageCredit}
                    href={buildPlaceHref(locale, place.slug)}
                    isMachineTranslated={place.isMachineTranslated}
                    hasAudio={false}
                    className="h-full"
                  />
                  {!hasCoords && (
                    <p className="px-1 text-caption text-ink-muted">
                      {copy.noCoordinatesNote}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}
