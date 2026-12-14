export interface MiniPlayerVisibilityInput {
  hasStarted: boolean;
  inlineVisible: boolean;
  dismissed: boolean;
}

export interface MiniPlayerState {
  hasStarted: boolean;
  inlineVisible: boolean;
  dismissed: boolean;
}

export type MiniPlayerAction =
  | { type: "playback-started" }
  | { type: "inline-visibility-changed"; visible: boolean }
  | { type: "dismiss" }
  | { type: "reset" };

export const INITIAL_MINI_PLAYER_STATE: MiniPlayerState = {
  hasStarted: false,
  inlineVisible: true,
  dismissed: false,
};

/**
 * Pure visibility decision for the floating mini audio player:
 * shown only when the visitor has started playback on this page,
 * the inline player is completely outside the viewport, and
 * the visitor has not dismissed the mini bar.
 */
export function shouldShowMiniPlayer({
  hasStarted,
  inlineVisible,
  dismissed,
}: MiniPlayerVisibilityInput): boolean {
  return hasStarted && !inlineVisible && !dismissed;
}

/**
 * Pure reducer managing mini-player session state for a single place page.
 * Starting playback again after dismissal clears the dismissed flag.
 */
export function miniPlayerReducer(
  state: MiniPlayerState,
  action: MiniPlayerAction,
): MiniPlayerState {
  switch (action.type) {
    case "playback-started":
      if (state.hasStarted && !state.dismissed) {
        return state;
      }
      return {
        ...state,
        hasStarted: true,
        dismissed: false,
      };
    case "inline-visibility-changed":
      if (state.inlineVisible === action.visible) {
        return state;
      }
      return {
        ...state,
        inlineVisible: action.visible,
      };
    case "dismiss":
      if (state.dismissed) {
        return state;
      }
      return {
        ...state,
        dismissed: true,
      };
    case "reset":
      return INITIAL_MINI_PLAYER_STATE;
  }
}
