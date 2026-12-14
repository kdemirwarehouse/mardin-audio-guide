# ROADMAP — Mardin Audio Guide

Owners: **CC** = Claude Code · **CX** = Codex · **AG** = Antigravity · **HU** = Human (Cabir).
Agents never change Vercel, Neon or Blob settings (dashboard or CLI) — those are **HU** tasks; see
[Human setup steps](#human-setup-steps-hu) at the end of this file.
"Parallel with" lists tasks that can run at the same time without blocking each other.
Status: `todo` · `doing` · `review` · `done`. Owners update only their own rows.

Every task's acceptance criterion implicitly includes the Definition of Done in `AGENTS.md` §7.

---

## Phase 0 — Bootstrap (direct pushes to `main` allowed)

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| T0 | Repo + Next.js skeleton, `.env.example`, GitHub repo | CC | — | — | App builds; repo public on GitHub | done |
| T1 | Agent contract: `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, ROADMAP, ADRs | CC | T0 | — | Files merged on `main` | done |
| T2 | Prisma schema draft (Place, PlaceTranslation, Source, PlaceSource); `/tr` `/en` routing skeleton; empty home | CC | T1 | — | `prisma validate` passes; `/` redirects to `/tr` or `/en`; `/xx` is 404 | done |

## Phase 1 — Foundations (from here on: branch + PR only)

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| H1 | Create Neon project + `dev` branch; put `DATABASE_URL` / `DIRECT_URL` into each agent's `.env.local` | HU | T2 | T4, T5 | `npx prisma db pull` connects (empty DB is fine) in `../mag-claude` | done |
| T3 | Neon dev DB connection, first migration, Prisma client singleton, read-only data layer (`getPublishedPlaces`, `getPlaceBySlug(locale)`) with typed DTOs | CC | T2, H1 | T4, T5 | Migration applies on a Neon dev branch; data layer returns only `PUBLISHED` content; DTO types exported from `src/server/places/types.ts` | done |
| T4 | `DESIGN.md` (colours, type, spacing, Mardin-stone palette, dark mode, a11y contrast) + Tailwind tokens + base components (Button, Card, Badge incl. "Machine-translated", Layout shell, language switcher) | AG | T2 | T3, T5 | Components render on a `/[locale]/_styleguide` page; contrast AA | done |
| T5 | CI on GitHub Actions (install, lint, typecheck, test, build on every PR); Vitest setup with one sample test; real `npm run test` | CX | T2 | T3, T4 | CI runs and is green on a PR; branch protection recommendation documented in PR | done |

## Phase 2 — Public experience

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| T6 | Content import: JSON format for drafts in `data/places/*.json` (TR text + sources), idempotent `npm run import` script, dev seed with obvious placeholder content | CX | T3 | T7, T8, T9 | Running import twice creates no duplicates; imported content is always `DRAFT`; script refuses rows without a source URL/title | done |
| T7 | Home (list of places) + place detail page: text, period, sources list, "Machine-translated" badge, Google Maps directions link | AG | T3 (DTOs), T4 | T6, T8, T9 | Pages render from the data layer in both locales; unpublished slugs → 404; SSG/ISR | done |
| T8 | Map page: Leaflet + OSM, markers for published places, popup links to place pages; client-only, lazy-loaded | AG | T4 | T6, T7, T9 | Map works on mobile; no API key; attribution shown | done |
| T9 | Language-neutral QR route `/p/[slug]` → redirect to `/{locale}/places/{slug}` via cookie / `Accept-Language`; `getDirectionsUrl()` helper; sitemap + `hreflang` metadata | CC | T3 | T6, T7, T8 | `/p/x` redirects correctly for tr/en headers; unknown slug → 404 | done |
| T10 | QR generator: admin-only page + CLI script producing print-ready SVG/PNG (with place name + short URL) for one or all places | CX | T9 | T11, T12 | Generated QR scans to `/p/{slug}` on a phone; SVG prints at 5×5 cm | done |

## Phase 3 — Admin & content workflow

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| T11 | Auth.js with GitHub OAuth, `ADMIN_EMAILS` allowlist, `/admin` protected in proxy + server checks; admin shell layout | CC | T3 | T10, T7, T8 | Non-allowlisted GitHub user gets 403; all `/api/admin/*` routes check session server-side | done |
| T12 | Admin CRUD for places, canonical (TR) text and sources; review screen showing draft + its source links side by side; publish/unpublish with server-side guard (≥ 1 source) | CC | T11 | T10, T14 | Publishing a place with 0 sources fails at the API level; every status change is timestamped | done |
| T13 | Machine translation pipeline: on canonical publish (or edit), translate to all other locales via provider-agnostic `Translator` interface, auto-publish with `origin = MACHINE_TRANSLATED`; re-translate when canonical text hash changes | CC | T12 | T14, T16 | Publishing TR creates/updates EN within one request/job; EN never published while TR is unpublished; stale detection via `sourceTextHash` | done |
| T14 | Tests for the publish guard, status transitions and translation trigger (unit + API) | CX | T12 | T13 | Tests cover: no-source publish rejected, unpublish cascades to translations, non-admin rejected | done |

## Phase 4 — Audio

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| H2 | Create Vercel Blob store; put `BLOB_READ_WRITE_TOKEN` into `../mag-claude/.env.local` | HU | — | T13, T16 | Token present locally; store visible in the Vercel dashboard | done |
| T15 | TTS pipeline: provider-agnostic `TtsProvider` interface; compare ≥ 2 providers on Turkish quality (ADR); generate MP3 once per published translation, upload to Vercel Blob, store `audioUrl` + `audioTextHash`; regenerate only when text changes; admin "regenerate audio" button | CC | T13, H2 | T16 | Re-publishing unchanged text makes zero TTS calls; audio plays from Blob URL | done |
| T16 | Audio player component (play/pause, scrub, speed, remembers position, accessible) on place page | AG | T7 | T15 | Works with a static sample MP3; keyboard + screen-reader usable | done |

## Phase 5 — Offline / PWA

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| T17 | Web app manifest, icons, install prompt UI, offline fallback page design | AG | T7 | T18 | Lighthouse "installable" passes | done |
| T18 | Service worker: cache visited place pages + their audio; "save for offline" for a walking route | CC | T15, T17 | T19 | A visited place + audio opens in airplane mode | done |

## Phase 6 — Quality

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| T19 | Playwright e2e: QR redirect → place page → audio plays; admin publish flow (mocked auth); runs in CI | CX | T12, T15 | T18, T20 | e2e suite green in CI | done |
| T20 | Accessibility + performance pass (Lighthouse mobile ≥ 90, images optimised, fonts) | AG | T7, T16 | T19 | Report attached to PR | done |

## Phase 7 — Launch on Vercel

| ID | Task | Owner | Depends on | Parallel with | Acceptance criterion | Status |
|---|---|---|---|---|---|---|
| T15c | TTS provider decision: fill `docs/tts/comparison.md`, write the decision under ADR-020 | HU | T15 | T19, T20 | Comparison sheet filled; decision recorded under ADR-020 | todo |
| T21 | Production setup: Vercel project linked to GitHub, Neon prod branch + Vercel integration, Blob store connected, env vars, GitHub OAuth app for prod URL, preview deployments per PR. (Repo side — `prisma migrate deploy` in the build script / `vercel.json` — is prepared by CC in a normal PR.) | HU | T19, T20 | — | Production URL live; preview deploy on every PR; no secrets in repo | done |
| T26 | Cover photos: admin upload (validated, resized, EXIF removed), Turkish alt text + credit, English alt text by machine translation, photo on cards and place page, saved with "save offline" | CC | T21 | T22 | A photo uploaded in admin shows with alt text and credit on card and place page, works offline after "save"; `docs/content/README.md` has the photo rules | done |
| T27 | Photo gallery per place: 1–5 ordered photos (first = cover), swipeable on card and place page, admin add / reorder / remove, import from Wikimedia Commons (licence and photographer read from the Commons API), alt text per photo, all photos saved offline | CC | T26 | T22 | A place with three photos shows a swipe gallery on card and place page; a Commons link imports a CC BY-SA photo with credit and refuses a CC BY-NC one; `docs/content/README.md` updated | done |
| T28 | Small fixes after launch prep: `/sitemap.xml` refreshed when a place is published or withdrawn, guarded migrations for Vercel previews, photo credit label in the page language | CC | T27 | T22 | A newly published place shows in the sitemap at once; a preview build never migrates the production database | done |
| T29 | Machine translation also translates the title and the period, and the output guard checks them | CC | T27 | T22 | An English page shows an English title and period; a Turkish-looking title is refused (ADR-025) | done |
| T30 | Launch prep: bulk "generate missing audio" admin page (cost estimate, one request per place and language, never overwrites), drop the old single-cover columns, roadmap and `docs/launch.md` | CC | T29 | T22 | Missing audio listed and voiced from `/admin/audio` once a provider is set; old cover columns gone with no translation made stale; `docs/launch.md` lists what is ready and what stays with the owner | review |
| T32 | "Keşfet / Explore" 3D diorama (`/[locale]/explore`): procedural low-poly cutaway island of Mardin's old town, sunset ↔ night toggle, accessible `<Html>` markers from published places, detail card & accessible HTML list fallback, client-only lazy-loaded three.js | AG | T7, T8 | T22 | `/tr/explore` & `/en/explore` render 3D diorama + accessible list fallback; `/tr` & place pages stay ≥ 90 Lighthouse mobile with zero three.js in their bundles; E2E & unit tests green | review |
| T33 | Google Street View on the place page (Maps Embed API, `streetview` mode): optional Street View point per place (admin pastes a Google Maps link, fields are filled and can be edited, preview before saving), a "Sokak görünümü / Street view" button on the place page that loads the Google iframe only after a click, hidden without a point (without `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` it becomes the T33b Google Maps link), offline message instead of the iframe, never cached by the service worker | CC | T27 | T22 | A place with a Street View point shows the button; the iframe is not requested before the click; no point = nothing, no key = the T33b link; the service worker never stores a Google address; Lighthouse (T20) not worse (to be re-measured on the preview). ADR-029 | review |
| T33b | Street View without an API key: a plain Google Maps link (`maps/@?api=1&map_action=pano&pano=…&viewpoint=…`, Maps URLs, free, no Cloud project or billing) is the default on the place page and in the admin preview; the Embed iframe of T33 stays as an optional upgrade that turns on when `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` is set | CC | T33 | T22 | A place with a Street View point shows a "Google Haritalar'da sokak görünümü" link (new tab) with no key set; with a key the in-page button as before; no point = nothing; offline = the "needs internet" message; link built and read back by the same tested functions. ADR-029 | review |
| T33c | Android Street View link in the Google Maps app: after hydration on Android (`navigator.userAgent`), switch the keyless Street View link to Chrome's `intent:` URI (`scheme=google.streetview`, `package=com.google.android.apps.maps`, `S.browser_fallback_url` = Maps URLs link) with app-specific TR/EN screen-reader text; keep cached SSR HTML and non-Android/keyed behaviour unchanged | AG | T33b | T22 | On Android emulation the link upgrades to the `intent:` URI after hydration while SSR and desktop keep the Maps URLs link; unit tests cover `panoid`/`cbll`, `cbp` angle conversions (`tilt = -pitch`, `fov` → `zoom`), fallback encoding, and UA detection; lint, typecheck, unit tests, build, and E2E pass. ADR-029 | review |
| T35 | Place audio player scrolls in normal flow + floating bottom mini player bar when playback has started and the inline player leaves view | AG | T16 | T22 | Inline player never sticks at any width (`StickyAudioSlot` removed); mini player shares one `<audio>` element and state, appears above `BottomNav` only after playback starts and inline player leaves viewport, stays while paused, expands smoothly to inline player with focus transfer, pauses & hides on close (resets on replay), unmounts when hidden; lint, typecheck, unit tests, build, and E2E pass | review |
| T22 | Launch content: ≥ 10 places verified & published with audio; print QR sheet; smoke test on real phones in Mardin. **State (2026-12-11): 5 of 10 places published, photos done, no audio yet.** What is left, and how, is in `docs/launch.md`. | CC + CX + owner | T21, T30 | — | PRODUCT.md success criteria met | todo |

## Later (post-launch)

| ID | Task | Owner | Depends on | Notes |
|---|---|---|---|---|
| T23 | Telegram bot: send a place name / location, get the story + audio | CX | T21 | Uses the public data layer, no new write paths |
| T24 | Additional locales (e.g. `ar`, `ku`, `de`) | CC | T13 | Config + translation run; check RTL for `ar` (AG) |
| T25 | AI research assistant in admin: generate a TR draft + candidate sources for a place | CC | T12 | Output is always `DRAFT` |

---

## Suggested first parallel batch (day 2)
- **CC:** T3 (DB + data layer) — unblocks most of Phase 2.
- **AG:** T4 (design system) — needs only the T2 skeleton.
- **CX:** T5 (CI + Vitest) — needs only the T2 skeleton.
- **HU:** H1 (Neon dev DB) — must be done before CC can finish T3.

---

## Human setup steps (HU)

Short how-to for the tasks only the human does. Never paste a secret into a PR, issue, chat log or commit.

### H1 — Neon dev database (before T3)
1. Sign in at <https://console.neon.tech> → **New project** → name `mardin-audio-guide`,
   region close to Vercel's (e.g. *AWS Europe (Frankfurt)*), default Postgres version.
2. **Branches** → create a branch `dev` from `main` (`main` is kept for production, T21).
3. On `dev` → **Connect** → copy the *pooled* string → `DATABASE_URL`; switch pooling off and copy again → `DIRECT_URL`.
4. Paste both into `.env.local` in every worktree that needs the DB (at least `../mag-claude`, `../mag-codex`).
5. Check: `npx prisma db pull` in `../mag-claude` connects without an auth error.

### H2 — Vercel Blob store (before T15)
1. <https://vercel.com> → **Storage** → **Create** → **Blob** → name `mardin-audio-guide-blob`.
2. If the Vercel project already exists, connect the store to it (this adds `BLOB_READ_WRITE_TOKEN` to its env vars).
3. Store → **.env.local** tab → copy `BLOB_READ_WRITE_TOKEN` into `../mag-claude/.env.local`.

### T21 — Production on Vercel
The full step-by-step guide is **[`docs/deploy.md`](deploy.md)**: Vercel project, Neon `main` as Production, the Blob store,
the production GitHub OAuth app, the environment variables per environment, and the checklist after the first deploy.
The repo side (migrations in the production build, `vercel.json`, function durations, `npm run check:env`) is done: see ADR-021.
Two points that are easy to get wrong: `DIRECT_URL` and `BLOB_READ_WRITE_TOKEN` go to **Production only**, never Preview.
