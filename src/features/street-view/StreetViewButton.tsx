"use client";

// The "Sokak görünümü / Street view" button and its panel (T33, ADR-029). Until the visitor presses the button nothing is
// requested from Google (speed and privacy: the iframe does not exist in the page). Offline, the frame is replaced by a message.
// Escape closes it; the button is the keyboard way in and out (a cross-origin frame takes the keys typed inside it).
import { useEffect, useId, useReducer } from "react";
import { useOnline } from "@/features/offline/useOffline";
import type { Locale } from "@/lib/i18n/config";
import { getStreetViewCopy } from "./copy";
import { INITIAL_STREET_VIEW_STATE, streetViewReducer } from "./state";
import { StreetViewView } from "./StreetViewView";

export function StreetViewButton({ embedUrl, placeTitle, locale }: { embedUrl: string; placeTitle: string; locale: Locale }) {
  const [state, dispatch] = useReducer(streetViewReducer, INITIAL_STREET_VIEW_STATE);
  const online = useOnline();
  const id = useId();
  const triggerId = `${id}-trigger`;
  const panelId = `${id}-panel`;

  useEffect(() => {
    if (!state.open) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      dispatch({ type: "key", key: event.key });
      // The view is gone: leave the visitor on the button that opened it, not on nothing.
      document.getElementById(triggerId)?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [state.open, triggerId]);

  return (
    <StreetViewView
      copy={getStreetViewCopy(locale)}
      placeTitle={placeTitle}
      embedUrl={embedUrl}
      open={state.open}
      online={online}
      triggerId={triggerId}
      panelId={panelId}
      onToggle={() => dispatch({ type: "toggle" })}
    />
  );
}
