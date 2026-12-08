"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./leaflet-theme.css";
import { getCategoryLabel } from "@/components/categories";
import type { Locale } from "@/lib/i18n/config";
import {
  DEFAULT_ZOOM,
  FIT_BOUNDS_MAX_ZOOM,
  MARDIN_CENTER,
  MAX_ZOOM,
  MIN_ZOOM,
  OSM_ATTRIBUTION_HTML,
  OSM_TILE_URL,
} from "./constants";
import { getMapCopy } from "./copy";
import { buildPlaceHref, computePlacesBounds, type MappedPlace } from "./geometry";

export interface UserCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface LeafletMapCanvasProps {
  places: readonly MappedPlace[];
  locale: Locale;
  userLocation: UserCoordinates | null;
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "mag-map-pin-wrapper",
    html: `<span class="mag-map-pin" aria-hidden="true">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 1.5C8.544 1.5 2.5 7.544 2.5 15C2.5 24.75 16 38.5 16 38.5C16 38.5 29.5 24.75 29.5 15C29.5 7.544 23.456 1.5 16 1.5Z" fill="var(--primary)" stroke="var(--bg)" stroke-width="2.5"/>
        <circle cx="16" cy="14.5" r="5" fill="var(--on-primary)"/>
      </svg>
    </span>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -38],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "mag-map-user-wrapper",
    html: '<span class="mag-map-user-dot" aria-hidden="true"></span>',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function buildPopupElement(place: MappedPlace, locale: Locale): HTMLElement {
  const copy = getMapCopy(locale);
  const categoryLabel = getCategoryLabel(place.category, locale);

  const root = document.createElement("div");
  root.className = "mag-map-popup";

  const meta = document.createElement("div");
  meta.className = "mag-map-popup-meta";

  const category = document.createElement("span");
  category.className = "mag-map-popup-category";
  category.textContent = categoryLabel;
  meta.appendChild(category);

  if (place.isMachineTranslated) {
    const mt = document.createElement("span");
    mt.className = "mag-map-popup-mt";
    mt.textContent = copy.machineTranslatedLabel;
    meta.appendChild(mt);
  }

  root.appendChild(meta);

  const title = document.createElement("h2");
  title.className = "mag-map-popup-title";
  title.textContent = place.title;
  root.appendChild(title);

  if (place.period) {
    const period = document.createElement("p");
    period.className = "mag-map-popup-period";
    period.textContent = place.period;
    root.appendChild(period);
  }

  const link = document.createElement("a");
  link.className = "mag-map-popup-link";
  link.href = buildPlaceHref(locale, place.slug);
  link.textContent = `${copy.popupOpenPlace} →`;
  root.appendChild(link);

  return root;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function LeafletMapCanvas({
  places,
  locale,
  userLocation,
}: LeafletMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const copy = getMapCopy(locale);

  // Initialize Leaflet map once on mount (client-only).
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [MARDIN_CENTER[0], MARDIN_CENTER[1]],
      zoom: DEFAULT_ZOOM,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    L.control
      .zoom({
        position: "topleft",
        zoomInTitle: copy.zoomInLabel,
        zoomOutTitle: copy.zoomOutLabel,
      })
      .addTo(map);

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION_HTML,
      maxZoom: MAX_ZOOM,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;
    userLayerRef.current = userLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, [copy.zoomInLabel, copy.zoomOutLabel]);

  // Sync published place markers and fit bounds.
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const pinIcon = createPinIcon();

    for (const place of places) {
      const categoryLabel = getCategoryLabel(place.category, locale);
      const marker = L.marker([place.location.latitude, place.location.longitude], {
        icon: pinIcon,
        title: `${place.title} — ${categoryLabel}`,
        alt: `${place.title} (${categoryLabel})`,
        keyboard: true,
      });

      marker.bindPopup(() => buildPopupElement(place, locale), {
        maxWidth: 280,
        closeButton: true,
      });
      marker.addTo(layer);
    }

    const bounds = computePlacesBounds(places);
    const animate = !prefersReducedMotion();

    if (bounds) {
      map.fitBounds(
        [
          [bounds[0][0], bounds[0][1]],
          [bounds[1][0], bounds[1][1]],
        ],
        {
          padding: [40, 40],
          maxZoom: FIT_BOUNDS_MAX_ZOOM,
          animate,
        }
      );
    } else {
      map.setView([MARDIN_CENTER[0], MARDIN_CENTER[1]], DEFAULT_ZOOM, { animate });
    }
  }, [places, locale]);

  // Render user location marker only after explicit user tap.
  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer) return;

    userLayer.clearLayers();
    if (!userLocation) return;

    const latLng: L.LatLngExpression = [userLocation.latitude, userLocation.longitude];

    if (
      typeof userLocation.accuracy === "number" &&
      Number.isFinite(userLocation.accuracy) &&
      userLocation.accuracy > 0
    ) {
      L.circle(latLng, {
        radius: Math.min(userLocation.accuracy, 500),
        color: "var(--secondary)",
        fillColor: "var(--secondary)",
        fillOpacity: 0.14,
        weight: 1.5,
      }).addTo(userLayer);
    }

    L.marker(latLng, {
      icon: createUserLocationIcon(),
      title: copy.userLocationMarkerTitle,
      alt: copy.userLocationMarkerTitle,
      interactive: false,
    }).addTo(userLayer);

    map.setView(latLng, Math.max(map.getZoom(), 16), {
      animate: !prefersReducedMotion(),
    });
  }, [userLocation, copy.userLocationMarkerTitle]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={copy.mapRegionLabel}
      className="mag-map-root h-full w-full"
    />
  );
}
