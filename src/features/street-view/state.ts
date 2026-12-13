// Open / closed state of the Street View panel (T33). A pure reducer so the keyboard rules can be tested without a browser.

export interface StreetViewState {
  /** False until the visitor asks: only then does the page talk to Google. */
  open: boolean;
}

export type StreetViewAction = { type: "toggle" } | { type: "key"; key: string };

export const INITIAL_STREET_VIEW_STATE: StreetViewState = { open: false };

export function streetViewReducer(state: StreetViewState, action: StreetViewAction): StreetViewState {
  switch (action.type) {
    case "toggle":
      return { open: !state.open };
    case "key":
      // Escape closes an open view; any other key, or Escape while it is closed, changes nothing (same object: no re-render).
      return action.key === "Escape" && state.open ? { open: false } : state;
  }
}
