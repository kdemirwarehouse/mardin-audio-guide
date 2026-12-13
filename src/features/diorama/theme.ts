/**
 * DESIGN.md color tokens and Sunset / Night lighting presets for the 3D diorama.
 *
 * Strictly obeys the DESIGN.md warm-umber dark rule:
 * Night skies and shadows are warm coffee/umber — never blue-black or cool gray.
 */

export type LightingMode = "sunset" | "night";

export interface DesignTokens {
  limestone: string;
  sandstone: string;
  stoneBrown: string;
  terracotta: string;
  mutedOlive: string;
  umber: string;
  darkStone: string;
  paleLimestone: string;
  clayGlow: string;
  sageOlive: string;
}

export const FALLBACK_TOKENS: DesignTokens = {
  limestone: "#F7F3EA",
  sandstone: "#E9DECD",
  stoneBrown: "#382B23",
  terracotta: "#984C35",
  mutedOlive: "#5C6443",
  umber: "#261E19",
  darkStone: "#352B24",
  paleLimestone: "#F3E9D9",
  clayGlow: "#D9987C",
  sageOlive: "#B7BE91",
};

function readCssToken(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = styles.getPropertyValue(name).trim();
  return value || fallback;
}

/** Reads Mardin stone tokens from CSS custom properties defined in `src/app/globals.css`. */
export function readDesignTokens(): DesignTokens {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return FALLBACK_TOKENS;
  }

  const styles = window.getComputedStyle(document.documentElement);
  return {
    limestone: readCssToken(styles, "--color-limestone", FALLBACK_TOKENS.limestone),
    sandstone: readCssToken(styles, "--color-sandstone", FALLBACK_TOKENS.sandstone),
    stoneBrown: readCssToken(styles, "--color-stone-brown", FALLBACK_TOKENS.stoneBrown),
    terracotta: readCssToken(styles, "--color-terracotta", FALLBACK_TOKENS.terracotta),
    mutedOlive: readCssToken(styles, "--color-muted-olive", FALLBACK_TOKENS.mutedOlive),
    umber: readCssToken(styles, "--color-umber", FALLBACK_TOKENS.umber),
    darkStone: readCssToken(styles, "--color-dark-stone", FALLBACK_TOKENS.darkStone),
    paleLimestone: readCssToken(styles, "--color-pale-limestone", FALLBACK_TOKENS.paleLimestone),
    clayGlow: readCssToken(styles, "--color-clay-glow", FALLBACK_TOKENS.clayGlow),
    sageOlive: readCssToken(styles, "--color-sage-olive", FALLBACK_TOKENS.sageOlive),
  };
}

export interface LightingPreset {
  bgTop: string;
  bgHorizon: string;
  bgBottom: string;
  fogColor: string;
  sunColor: string;
  sunIntensity: number;
  sunPosition: readonly [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  ambientIntensity: number;
  windowEmissive: number;
  starOpacity: number;
}

/**
 * Builds the Sunset (default) and Night lighting presets from DESIGN.md tokens.
 * Both presets use warm dark umber / amber tones — zero cool blue-black shades.
 */
export function buildLightingPresets(tokens: DesignTokens): Record<LightingMode, LightingPreset> {
  return {
    sunset: {
      // Warm amber sky grading into dark warm umber framing around the floating island
      bgTop: "#3B2820",
      bgHorizon: "#B86E46",
      bgBottom: tokens.umber,
      fogColor: "#4A3226",
      sunColor: "#FFB470",
      sunIntensity: 2.85,
      // Low western golden-hour sun casting long warm shadows across the terraced limestone
      sunPosition: [-15.5, 6.8, 5.5],
      hemiSky: "#F4C28E",
      hemiGround: "#5D4233",
      hemiIntensity: 0.75,
      rimColor: tokens.clayGlow,
      rimIntensity: 0.55,
      ambientIntensity: 0.34,
      windowEmissive: 0.04,
      starOpacity: 0,
    },
    night: {
      // Strictly warm coffee / umber sky (DESIGN.md rule — never blue-black)
      bgTop: "#1B1410",
      bgHorizon: "#382820",
      bgBottom: "#17110E",
      fogColor: tokens.umber,
      // Dim warm parchment moonlight
      sunColor: "#E8D5BA",
      sunIntensity: 0.48,
      sunPosition: [11, 11.5, -6],
      hemiSky: "#4A392E",
      hemiGround: "#211914",
      hemiIntensity: 0.32,
      rimColor: "#8C684E",
      rimIntensity: 0.25,
      ambientIntensity: 0.18,
      windowEmissive: 1.65,
      starOpacity: 0.85,
    },
  };
}
