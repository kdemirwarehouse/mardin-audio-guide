import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AudioPlayer } from "@/components/AudioPlayer";
import { AudioControls } from "./AudioControls";
import { getAudioPlayerCopy } from "./copy";
import {
  INITIAL_MINI_PLAYER_STATE,
  miniPlayerReducer,
  shouldShowMiniPlayer,
} from "./mini-player";
import { MiniAudioPlayer, MiniAudioPlayerBar } from "./MiniAudioPlayer";

interface ElementWithProps {
  children?: ReactNode;
  "aria-label"?: string;
  onClick?: () => void;
}

function findElements(
  node: ReactNode,
  predicate: (el: ReactElement<ElementWithProps>) => boolean,
): Array<ReactElement<ElementWithProps>> {
  const results: Array<ReactElement<ElementWithProps>> = [];

  const visit = (current: ReactNode) => {
    if (Array.isArray(current)) {
      for (const child of current) visit(child);
      return;
    }
    if (!isValidElement<ElementWithProps>(current)) {
      return;
    }
    if (predicate(current)) {
      results.push(current);
    }
    if (current.props.children !== undefined) {
      visit(current.props.children);
    }
  };

  visit(node);
  return results;
}

describe("shouldShowMiniPlayer", () => {
  it("returns true only when playback has started, inline player is out of view, and bar is not dismissed", () => {
    const cases: Array<{
      input: { hasStarted: boolean; inlineVisible: boolean; dismissed: boolean };
      expected: boolean;
    }> = [
      { input: { hasStarted: false, inlineVisible: true, dismissed: false }, expected: false },
      { input: { hasStarted: false, inlineVisible: false, dismissed: false }, expected: false },
      { input: { hasStarted: false, inlineVisible: true, dismissed: true }, expected: false },
      { input: { hasStarted: false, inlineVisible: false, dismissed: true }, expected: false },
      { input: { hasStarted: true, inlineVisible: true, dismissed: false }, expected: false },
      { input: { hasStarted: true, inlineVisible: true, dismissed: true }, expected: false },
      { input: { hasStarted: true, inlineVisible: false, dismissed: true }, expected: false },
      { input: { hasStarted: true, inlineVisible: false, dismissed: false }, expected: true },
    ];

    for (const { input, expected } of cases) {
      expect(shouldShowMiniPlayer(input)).toBe(expected);
    }
  });
});

describe("miniPlayerReducer", () => {
  it("starts hidden, reveals when inline scrolls off after playback starts, and resets dismissed on replay", () => {
    let state = INITIAL_MINI_PLAYER_STATE;
    expect(shouldShowMiniPlayer(state)).toBe(false);

    // Scrolling before playback starts never reveals the mini player.
    state = miniPlayerReducer(state, { type: "inline-visibility-changed", visible: false });
    expect(shouldShowMiniPlayer(state)).toBe(false);

    // Scrolling back up and starting playback activates session tracking.
    state = miniPlayerReducer(state, { type: "inline-visibility-changed", visible: true });
    state = miniPlayerReducer(state, { type: "playback-started" });
    expect(state.hasStarted).toBe(true);
    expect(shouldShowMiniPlayer(state)).toBe(false);

    // Scrolling past the inline player shows the mini bar.
    state = miniPlayerReducer(state, { type: "inline-visibility-changed", visible: false });
    expect(shouldShowMiniPlayer(state)).toBe(true);

    // Dismissing hides the mini bar even while inline stays off-screen.
    state = miniPlayerReducer(state, { type: "dismiss" });
    expect(state.dismissed).toBe(true);
    expect(shouldShowMiniPlayer(state)).toBe(false);

    // Scrolling back to the inline player and starting audio again clears dismissed.
    state = miniPlayerReducer(state, { type: "inline-visibility-changed", visible: true });
    state = miniPlayerReducer(state, { type: "playback-started" });
    expect(state.dismissed).toBe(false);

    state = miniPlayerReducer(state, { type: "inline-visibility-changed", visible: false });
    expect(shouldShowMiniPlayer(state)).toBe(true);

    // Reset clears all session state (e.g. on track/place change).
    expect(miniPlayerReducer(state, { type: "reset" })).toEqual(INITIAL_MINI_PLAYER_STATE);
  });
});

describe("MiniAudioPlayer rendering & accessibility", () => {
  const noop = () => {};

  it("renders nothing in the DOM when hidden", () => {
    const html = renderToStaticMarkup(
      <MiniAudioPlayer
        title="Örnek Yapı"
        locale="tr"
        visible={false}
        isPlaying={false}
        isLoading={false}
        currentTime={42}
        duration={180}
        onTogglePlay={noop}
        onDismiss={noop}
        onExpand={noop}
      />,
    );
    expect(html).toBe("");
  });

  it("does not mount the mini player initially inside AudioPlayer and keeps a single <audio> element", () => {
    const html = renderToStaticMarkup(
      <AudioPlayer
        title="Örnek Yapı"
        locale="tr"
        audioUrl="/audio/sample-guide.mp3"
        placeSlug="ornek-yapi"
        compact
        enableMiniPlayer
        durationSeconds={120}
      />,
    );
    expect(html.match(/<audio\b/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Sesli anlatım oynatıcı: Örnek Yapı"');
    expect(html).not.toContain("Mini oynatıcı");
    expect(html).not.toContain("data-mini-audio-player");
  });

  it("renders accessible Turkish labels, 44x44 touch targets, progress bar, and non-live time when visible", () => {
    const playingHtml = renderToStaticMarkup(
      <MiniAudioPlayer
        title="Örnek Yapı"
        locale="tr"
        visible
        isPlaying
        isLoading={false}
        currentTime={84}
        duration={240}
        onTogglePlay={noop}
        onDismiss={noop}
        onExpand={noop}
      />,
    );

    expect(playingHtml).toContain('aria-label="Mini oynatıcı: Örnek Yapı"');
    expect(playingHtml).toContain('aria-label="Büyük oynatıcıya git: Örnek Yapı"');
    expect(playingHtml).toContain('aria-label="Duraklat"');
    expect(playingHtml).toContain('aria-pressed="true"');
    expect(playingHtml).toContain('aria-label="Mini oynatıcıyı kapat"');
    expect(playingHtml).toContain("Şimdi çalıyor");
    expect(playingHtml).toContain('aria-hidden="true" class="shrink-0 tabular-nums">01:24</span>');
    expect(playingHtml).toContain("width:35%");
    expect(playingHtml).toContain("h-11 w-11");
    expect(playingHtml).not.toContain("<audio");
    expect(playingHtml).not.toContain("aria-live");

    const pausedHtml = renderToStaticMarkup(
      <MiniAudioPlayer
        title="Örnek Yapı"
        locale="tr"
        visible
        isPlaying={false}
        isLoading={false}
        currentTime={84}
        duration={240}
        onTogglePlay={noop}
        onDismiss={noop}
        onExpand={noop}
      />,
    );
    expect(pausedHtml).toContain('aria-label="Oynat"');
    expect(pausedHtml).toContain('aria-pressed="false"');
    expect(pausedHtml).toContain("Duraklatıldı");
  });

  it("renders accessible English labels for region and buttons when visible", () => {
    const playingHtml = renderToStaticMarkup(
      <MiniAudioPlayer
        title="Sample Place"
        locale="en"
        visible
        isPlaying
        isLoading={false}
        currentTime={15}
        duration={60}
        onTogglePlay={noop}
        onDismiss={noop}
        onExpand={noop}
      />,
    );
    expect(playingHtml).toContain('aria-label="Mini player: Sample Place"');
    expect(playingHtml).toContain('aria-label="Go to full audio player: Sample Place"');
    expect(playingHtml).toContain('aria-label="Pause"');
    expect(playingHtml).toContain('aria-label="Close mini player"');
    expect(playingHtml).toContain("Now playing");
    expect(playingHtml).toContain("width:25%");

    const pausedHtml = renderToStaticMarkup(
      <MiniAudioPlayer
        title="Sample Place"
        locale="en"
        visible
        isPlaying={false}
        isLoading={false}
        currentTime={15}
        duration={60}
        onTogglePlay={noop}
        onDismiss={noop}
        onExpand={noop}
      />,
    );
    expect(pausedHtml).toContain('aria-label="Play"');
    expect(pausedHtml).toContain("Paused");
  });
});

describe("shared play/pause state between inline and mini players", () => {
  it("toggles the single shared playback state from either control and pauses + hides on dismiss", () => {
    const copy = getAudioPlayerCopy("tr");
    const onExpand = vi.fn();

    let isPlaying = false;
    let miniState = miniPlayerReducer(INITIAL_MINI_PLAYER_STATE, {
      type: "inline-visibility-changed",
      visible: false,
    });

    const togglePlay = () => {
      isPlaying = !isPlaying;
      if (isPlaying) {
        miniState = miniPlayerReducer(miniState, { type: "playback-started" });
      }
    };

    const dismiss = () => {
      isPlaying = false;
      miniState = miniPlayerReducer(miniState, { type: "dismiss" });
    };

    const renderInlineControls = () =>
      AudioControls({
        isPlaying,
        isLoading: false,
        playbackRate: 1,
        playVerb: copy.playVerb,
        pauseVerb: copy.pauseVerb,
        speedButtonLabel: copy.speedButtonLabel(1),
        compact: true,
        onTogglePlay: togglePlay,
        onCycleSpeed: () => {},
      });

    const renderMiniBar = () =>
      MiniAudioPlayerBar({
        title: "Örnek Yapı",
        locale: "tr",
        isPlaying,
        isLoading: false,
        currentTime: 30,
        duration: 120,
        bottomOffset: "81px",
        onTogglePlay: togglePlay,
        onDismiss: dismiss,
        onExpand,
      });

    // 1. Start playback via the inline player's Play button.
    const inlinePlayButtons = findElements(renderInlineControls(), (el) => el.type === "button");
    inlinePlayButtons[0]?.props.onClick?.();

    expect(isPlaying).toBe(true);
    expect(shouldShowMiniPlayer(miniState)).toBe(true);
    expect(renderToStaticMarkup(renderInlineControls())).toContain("Duraklat");
    expect(renderToStaticMarkup(renderMiniBar())).toContain('aria-label="Duraklat"');

    // 2. Pause via the mini player's Play/Pause button — shared state updates for both, mini stays visible.
    const miniPauseButton = findElements(
      renderMiniBar(),
      (el) => el.type === "button" && el.props["aria-label"] === "Duraklat",
    )[0];
    expect(miniPauseButton).toBeDefined();
    miniPauseButton?.props.onClick?.();

    expect(isPlaying).toBe(false);
    expect(shouldShowMiniPlayer(miniState)).toBe(true);
    expect(renderToStaticMarkup(renderInlineControls())).toContain("Oynat");
    expect(renderToStaticMarkup(renderMiniBar())).toContain('aria-label="Oynat"');

    // 3. Resume via the mini player's Play button.
    const miniPlayButton = findElements(
      renderMiniBar(),
      (el) => el.type === "button" && el.props["aria-label"] === "Oynat",
    )[0];
    miniPlayButton?.props.onClick?.();
    expect(isPlaying).toBe(true);

    // 4. Click Close on the mini player — pauses audio and hides the mini player from DOM.
    const miniCloseButton = findElements(
      renderMiniBar(),
      (el) => el.type === "button" && el.props["aria-label"] === "Mini oynatıcıyı kapat",
    )[0];
    expect(miniCloseButton).toBeDefined();
    miniCloseButton?.props.onClick?.();

    expect(isPlaying).toBe(false);
    expect(shouldShowMiniPlayer(miniState)).toBe(false);
    expect(
      renderToStaticMarkup(
        <MiniAudioPlayer
          title="Örnek Yapı"
          locale="tr"
          visible={shouldShowMiniPlayer(miniState)}
          isPlaying={isPlaying}
          isLoading={false}
          currentTime={30}
          duration={120}
          onTogglePlay={togglePlay}
          onDismiss={dismiss}
          onExpand={onExpand}
        />,
      ),
    ).toBe("");

    // 5. Restarting from the inline player clears dismissed so the mini bar can appear again.
    findElements(renderInlineControls(), (el) => el.type === "button")[0]?.props.onClick?.();
    expect(isPlaying).toBe(true);
    expect(shouldShowMiniPlayer(miniState)).toBe(true);
  });
});
