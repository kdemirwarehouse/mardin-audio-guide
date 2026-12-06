import { describe, expect, it } from "vitest";
import { resolveAudioKeyboardAction } from "./keyboard";

describe("resolveAudioKeyboardAction", () => {
  it("toggles play/pause on Space when focus is on scrubber or container", () => {
    expect(resolveAudioKeyboardAction({ key: " ", target: { tagName: "SECTION" } as unknown as EventTarget })).toEqual({
      type: "toggle-play",
    });
    expect(
      resolveAudioKeyboardAction({
        key: " ",
        target: { tagName: "INPUT", type: "range" } as unknown as EventTarget,
      }),
    ).toEqual({ type: "toggle-play" });
  });

  it("does not intercept Space on buttons so native activation works", () => {
    expect(
      resolveAudioKeyboardAction({ key: " ", target: { tagName: "BUTTON" } as unknown as EventTarget }),
    ).toBeNull();
  });

  it("maps left and right arrows to +/-5s and Shift+arrow to +/-15s", () => {
    expect(resolveAudioKeyboardAction({ key: "ArrowLeft" })).toEqual({
      type: "seek-relative",
      deltaSeconds: -5,
    });
    expect(resolveAudioKeyboardAction({ key: "ArrowRight" })).toEqual({
      type: "seek-relative",
      deltaSeconds: 5,
    });
    expect(resolveAudioKeyboardAction({ key: "ArrowRight", shiftKey: true })).toEqual({
      type: "seek-relative",
      deltaSeconds: 15,
    });
  });

  it("handles PageUp/PageDown and Home/End", () => {
    expect(resolveAudioKeyboardAction({ key: "PageUp" })).toEqual({
      type: "seek-relative",
      deltaSeconds: 15,
    });
    expect(resolveAudioKeyboardAction({ key: "PageDown" })).toEqual({
      type: "seek-relative",
      deltaSeconds: -15,
    });
    expect(resolveAudioKeyboardAction({ key: "Home" })).toEqual({ type: "seek-start" });
    expect(resolveAudioKeyboardAction({ key: "End" })).toEqual({ type: "seek-end" });
  });

  it("ignores modifier combinations and text inputs", () => {
    expect(resolveAudioKeyboardAction({ key: "ArrowRight", ctrlKey: true })).toBeNull();
    expect(
      resolveAudioKeyboardAction({
        key: " ",
        target: { tagName: "INPUT", type: "text" } as unknown as EventTarget,
      }),
    ).toBeNull();
  });
});
