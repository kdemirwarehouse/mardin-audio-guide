// Cost estimate for bulk audio (T30, ADR-028). The unit price is NOT in the code: providers change prices, and the owner
// decides the provider (T15c). It comes from the TTS_PRICE_PER_1K_CHARS_USD setting; without it there is no estimate.
type Env = Record<string, string | undefined>;

export interface TtsPricing {
  /** US dollars per 1 000 characters of script, or null when the setting is empty or not a positive number. */
  usdPer1000Chars: number | null;
}

export function ttsPricing(env: Env = process.env): TtsPricing {
  const raw = env.TTS_PRICE_PER_1K_CHARS_USD?.trim().replace(",", ".");
  const value = raw ? Number(raw) : NaN;
  return { usdPer1000Chars: Number.isFinite(value) && value > 0 ? value : null };
}

/** Estimated dollars for `characters`, or null when no price is set. The mock provider is free. */
export function estimateTtsCostUsd(characters: number, pricing: TtsPricing, free = false): number | null {
  if (free) return 0;
  if (pricing.usdPer1000Chars === null) return null;
  return (Math.max(0, characters) / 1000) * pricing.usdPer1000Chars;
}
