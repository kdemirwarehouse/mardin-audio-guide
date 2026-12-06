import { describe, expect, it } from "vitest";
import { getAudioPlayerCopy } from "./copy";

describe("getAudioPlayerCopy", () => {
  it("provides exact accessible region and play/pause labels for Turkish", () => {
    const copy = getAudioPlayerCopy("tr");
    expect(copy.regionLabel("Örnek Yapı")).toBe("Sesli anlatım oynatıcı: Örnek Yapı");
    expect(copy.playVerb).toBe("Oynat");
    expect(copy.pauseVerb).toBe("Duraklat");
    expect(copy.playingOverline).toBe("ŞİMDİ ÇALIYOR");
    expect(copy.pausedOverline).toBe("DİNLEMEYE DEVAM ET");
    expect(copy.speedButtonLabel(1.25)).toBe("Oynatma hızı: 1.25x");
    expect(copy.scrubberValueText(84, 240)).toBe("01:24 / 04:00");
  });

  it("provides exact accessible region and play/pause labels for English", () => {
    const copy = getAudioPlayerCopy("en");
    expect(copy.regionLabel("Sample Place")).toBe("Audio player: Sample Place");
    expect(copy.playVerb).toBe("Play");
    expect(copy.pauseVerb).toBe("Pause");
    expect(copy.playingOverline).toBe("NOW PLAYING");
    expect(copy.pausedOverline).toBe("CONTINUE LISTENING");
    expect(copy.speedButtonLabel(0.75)).toBe("Playback speed: 0.75x");
    expect(copy.scrubberValueText(0, 65)).toBe("00:00 / 01:05");
  });
});
