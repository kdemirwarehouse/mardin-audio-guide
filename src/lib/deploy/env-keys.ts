// The one list of environment variables the app reads (T21-prep, ADR-021): which Vercel environment needs each one.
// `npm run check:env` reads it, `env-sync.test.ts` keeps it in step with the code and with .env.example.
export const TARGETS = ["production", "preview", "development"] as const;
export type Target = (typeof TARGETS)[number];

/** required = the app is broken or unsafe without it; optional = has a safe default; never = must NOT be set there. */
export type Level = "required" | "optional" | "never";

export interface EnvKey {
  key: string;
  levels: Record<Target, Level>;
  /** One line for the human: what it is and why the levels are what they are. */
  note: string;
  /** Turns an optional key into a required one for this environment (e.g. TTS_API_KEY once TTS_PROVIDER=openai). */
  requiredWhen?: (env: Record<string, string | undefined>) => boolean;
}

const levels = (production: Level, preview: Level, development: Level): Record<Target, Level> => ({ production, preview, development });

export const ENV_KEYS: readonly EnvKey[] = [
  { key: "DATABASE_URL", levels: levels("required", "required", "required"), note: "Pooled Neon string for the app. The Neon integration sets it (per-preview branch on Preview)." },
  { key: "DIRECT_URL", levels: levels("required", "optional", "optional"), note: "Direct (unpooled) Neon string for `prisma migrate deploy`. Required on Production. On Preview only if previews share one fixed dev database: the build then migrates it, but only when it is the same database as DATABASE_URL (ADR-021, T28)." },
  { key: "PRODUCTION_DB_HOST", levels: levels("never", "optional", "never"), note: "Host name of the production Neon database (no password), set on Preview only. A preview build refuses to migrate if its database host equals it (ADR-021, T28)." },
  { key: "BLOB_READ_WRITE_TOKEN", levels: levels("required", "never", "optional"), note: "Vercel Blob token. Production only: a preview must not write to or delete from the live audio store. Empty locally = .local-audio/." },
  { key: "AUTH_SECRET", levels: levels("required", "optional", "optional"), note: "Signs the admin session cookie. Different value per environment. Empty = /admin says login is not configured." },
  { key: "AUTH_GITHUB_ID", levels: levels("required", "optional", "optional"), note: "GitHub OAuth app id. One OAuth app per environment; previews have changing URLs, so admin login is not expected there." },
  { key: "AUTH_GITHUB_SECRET", levels: levels("required", "optional", "optional"), note: "GitHub OAuth app secret (pair of AUTH_GITHUB_ID)." },
  { key: "ADMIN_EMAILS", levels: levels("required", "optional", "optional"), note: "Comma-separated verified GitHub emails allowed into /admin. Empty = nobody can sign in." },
  { key: "TRANSLATION_API_KEY", levels: levels("required", "optional", "optional"), note: "OpenAI key for TR to EN. Empty in production = no translation at all (never the mock)." },
  { key: "TRANSLATION_MODEL", levels: levels("optional", "optional", "optional"), note: "OpenAI model override. Empty = the code default." },
  { key: "TRANSLATION_TIMEOUT_MS", levels: levels("optional", "optional", "optional"), note: "Translation call time limit in ms. Empty = 120000; capped at 280000 (admin pages stop at 300 s, ADR-021)." },
  { key: "TTS_PROVIDER", levels: levels("optional", "optional", "optional"), note: "Empty = audio is uploaded by hand (production). `openai` = automatic generation. `mock` only outside production." },
  {
    key: "TTS_API_KEY",
    levels: levels("optional", "optional", "optional"),
    note: "OpenAI key for speech. Needed as soon as TTS_PROVIDER=openai. Separate from TRANSLATION_API_KEY on purpose (ADR-020).",
    requiredWhen: (env) => env.TTS_PROVIDER?.trim().toLowerCase() === "openai",
  },
  { key: "TTS_MODEL", levels: levels("optional", "optional", "optional"), note: "OpenAI audio model override. Empty = the code default." },
  { key: "TTS_VOICE", levels: levels("optional", "optional", "optional"), note: "OpenAI voice override. Empty = the code default." },
  { key: "TTS_PRICE_PER_1K_CHARS_USD", levels: levels("optional", "optional", "optional"), note: "Dollars per 1 000 characters of speech, for the cost estimate on the bulk audio page (T30). Empty = no estimate." },
  { key: "NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", levels: levels("optional", "optional", "optional"), note: "OPTIONAL Google Maps Embed API key: with it the Street View opens inside the place page (T33, ADR-029). Empty (the default) = a free \"Street view in Google Maps\" link that opens Google Maps in a new tab (T33b), no error. Public by design (it reaches the browser): protect it in Google Cloud with an HTTP-referrer and an API restriction. Baked in at build time: change it, then redeploy." },
  { key: "NEXT_PUBLIC_SITE_URL", levels: levels("required", "required", "optional"), note: "Canonical site URL for QR codes and hreflang. Baked in at build time: the production URL on Production and Preview. Empty locally = http://localhost:3000." },
];

/** Set by Vercel itself (or by Node); read by the code but never configured by a person, so not in .env.example. */
// VERCEL_GIT_COMMIT_SHA is read by src/lib/offline/sw/build.ts, so every deploy produces a service worker file with different bytes.
export const SYSTEM_ENV_KEYS: readonly string[] = ["VERCEL", "VERCEL_ENV", "VERCEL_GIT_COMMIT_SHA", "NODE_ENV"];
