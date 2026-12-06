import { LARGE_SEEK_STEP_SECONDS, SEEK_STEP_SECONDS } from "./constants";

export type AudioKeyAction =
  | { type: "toggle-play" }
  | { type: "seek-relative"; deltaSeconds: number }
  | { type: "seek-start" }
  | { type: "seek-end" };

export interface KeyboardEventLike {
  key: string;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  target?: EventTarget | null;
}

function getTargetTagName(target: EventTarget | null | undefined): string {
  if (!target || typeof target !== "object") {
    return "";
  }
  const tagName = (target as { tagName?: unknown }).tagName;
  return typeof tagName === "string" ? tagName.toUpperCase() : "";
}

function getTargetInputType(target: EventTarget | null | undefined): string {
  if (!target || typeof target !== "object") {
    return "";
  }
  const type = (target as { type?: unknown }).type;
  return typeof type === "string" ? type.toLowerCase() : "";
}

/**
 * Resolves accessible keyboard shortcuts within the audio player region:
 * - Space: toggles play/pause (ignored on buttons so native activation stays intact)
 * - ArrowLeft / ArrowRight (and ArrowDown / ArrowUp on scrubber): seeks +/-5s (Shift: +/-15s)
 * - PageDown / PageUp: seeks -15s / +15s
 * - Home / End: seeks to start / end
 */
export function resolveAudioKeyboardAction(event: KeyboardEventLike): AudioKeyAction | null {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }

  const tagName = getTargetTagName(event.target);
  const inputType = getTargetInputType(event.target);

  // Never intercept typing inside text inputs or textareas.
  if (tagName === "TEXTAREA" || (tagName === "INPUT" && inputType !== "range")) {
    return null;
  }

  const step = event.shiftKey ? LARGE_SEEK_STEP_SECONDS : SEEK_STEP_SECONDS;

  switch (event.key) {
    case " ":
    case "Spacebar": {
      // Preserve native button activation (e.g. Play/Pause button or Speed button).
      if (tagName === "BUTTON" || tagName === "A") {
        return null;
      }
      return { type: "toggle-play" };
    }
    case "ArrowLeft":
      return { type: "seek-relative", deltaSeconds: -step };
    case "ArrowRight":
      return { type: "seek-relative", deltaSeconds: step };
    case "ArrowDown":
      if (tagName === "INPUT" && inputType === "range") {
        return { type: "seek-relative", deltaSeconds: -step };
      }
      return null;
    case "ArrowUp":
      if (tagName === "INPUT" && inputType === "range") {
        return { type: "seek-relative", deltaSeconds: step };
      }
      return null;
    case "PageDown":
      return { type: "seek-relative", deltaSeconds: -LARGE_SEEK_STEP_SECONDS };
    case "PageUp":
      return { type: "seek-relative", deltaSeconds: LARGE_SEEK_STEP_SECONDS };
    case "Home":
      return { type: "seek-start" };
    case "End":
      return { type: "seek-end" };
    default:
      return null;
  }
}
