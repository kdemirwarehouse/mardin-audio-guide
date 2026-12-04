# Architecture Decision Records

Short ADRs. Format: **Context → Decision → Consequences**. Status: `accepted` · `superseded by ADR-x` · `proposed`.
Add new ADRs at the bottom; never rewrite an accepted one — supersede it.

---

## ADR-001 — Next.js 16 App Router on Vercel
- **Status:** accepted (2026-11-27)
- **Context:** We need SSR/SSG pages, API routes and an admin in one codebase, deployed cheaply.
- **Decision:** Next.js 16 (App Router, TypeScript strict, `src/` dir, Tailwind v4, ESLint), hosted on Vercel.
- **Consequences:** One repo, one deploy. Vercel is Next.js' native host, so preview deploys, ISR and Blob need no extra infra.
  Next 16 conventions apply (`proxy.ts` instead of `middleware.ts`, async request APIs).

## ADR-002 — Neon Postgres + Prisma
- **Status:** accepted (2026-11-27)
- **Context:** Relational data (places, translations, sources, many-to-many citations), serverless runtime.
- **Decision:** Neon serverless Postgres with Prisma ORM; pooled URL for the app, direct URL for migrations.
- **Consequences:** Typed queries and migrations; Neon branches give a free DB per dev/preview. DB connection is deferred to T3.

## ADR-003 — Separate translation table, locale as a string
- **Status:** accepted (2026-11-27)
- **Context:** Today `tr` + `en`; more languages later.
- **Decision:** `Place` holds language-neutral data; `PlaceTranslation (placeId, locale, title, body, status, audioUrl, …)`
  with `@@unique([placeId, locale])`. `locale` is a `String` (BCP-47 code), validated in code against
  `src/lib/i18n/config.ts`, not a Postgres enum.
- **Consequences:** Adding a language = add to config + run translation; no migration. Typos are prevented by app-level validation instead of the DB.

## ADR-004 — Sources are first-class and many-to-many
- **Status:** accepted (2026-11-27)
- **Context:** "Unverified historical information is never published"; one book usually covers many buildings.
- **Decision:** `Source` table (title, author, publisher, year, url, type) linked to `Place` via `PlaceSource`
  (with optional page/locator and note).
- **Consequences:** Sources are reusable and shown on every place page; citations can be precise (page numbers).

## ADR-005 — Verification applies only to canonical text; translations auto-publish
- **Status:** accepted (2026-11-27)
- **Context:** The owner wants to verify the historical content personally but not review every translation.
- **Decision:** Each place has a `canonicalLocale` (default `tr`). The canonical translation follows
  `DRAFT → IN_REVIEW → PUBLISHED` (+ `ARCHIVED`) and can only be published by the admin, server-side, if the place has ≥ 1 source.
  Other locales are produced by AI from the **published** canonical text (`origin = MACHINE_TRANSLATED`), published automatically,
  and always shown with a "Machine-translated" label. `sourceTextHash` records which canonical version was translated, so edits trigger re-translation.
  Unpublishing the canonical text unpublishes its translations.
- **Consequences:** Fast multilingual coverage with one human gate on facts. Risk: translation errors reach visitors —
  mitigated by the visible label and the ability to edit/override a translation in admin (which sets `origin = HUMAN`).

## ADR-006 — Locale routing via `[locale]` segment + `proxy.ts`, no i18n library
- **Status:** accepted (2026-11-27)
- **Context:** Two locales, small UI string set.
- **Decision:** Public pages under `src/app/(site)/[locale]/…`; `src/proxy.ts` redirects locale-less paths using the
  `NEXT_LOCALE` cookie, then `Accept-Language`, then `tr`. UI strings are typed dictionaries in `src/lib/i18n/dictionaries/`.
  `generateStaticParams` + `dynamicParams = false` makes unknown locales 404.
- **Consequences:** No dependency, easy to read. If plurals/ICU formatting become necessary, revisit (e.g. next-intl).

## ADR-007 — Admin is not localized and lives in its own root layout
- **Status:** accepted (2026-11-27)
- **Decision:** `/admin` in route group `src/app/(admin)/` with its own root layout (`<html lang="tr">`), excluded from locale redirects.
- **Consequences:** Less work; public and admin bundles/styles stay separate. Two root layouts means navigating between them is a full page load (acceptable).

## ADR-008 — Language-neutral QR URLs
- **Status:** accepted (2026-11-27)
- **Decision:** QR codes encode `/p/{slug}`, which redirects to `/{locale}/places/{slug}` using the visitor's language.
- **Consequences:** One physical QR per building serves all languages; printed codes never need reprinting when locales are added. Slugs must be stable.

## ADR-009 — TTS generated once, stored in Vercel Blob, keyed by text hash
- **Status:** accepted (2026-11-27)
- **Decision:** A provider-agnostic `TtsProvider` interface. Audio is generated when a translation is published, uploaded to
  Vercel Blob, and `audioUrl` + `audioTextHash` are stored on `PlaceTranslation`. Regenerate only when the text hash changes.
  The provider is chosen in T15 by comparing Turkish voice quality (deferred to T15b, see ADR-019).
- **Consequences:** No per-request TTS cost or latency; audio is CDN-cached and PWA-cacheable. Provider can be swapped later.

## ADR-010 — Admin auth: Auth.js + GitHub OAuth + email allowlist
- **Status:** accepted (2026-11-27)
- **Decision:** Auth.js with the GitHub provider; only emails in `ADMIN_EMAILS` get access. Checked in `proxy.ts` (fast redirect)
  **and** in every admin server action / API route (real security).
- **Consequences:** No passwords to store; single admin today, more admins = add an email.

## ADR-011 — Map: Leaflet + OpenStreetMap; directions via Google Maps URL
- **Status:** accepted (2026-11-27)
- **Decision:** Leaflet with OSM tiles (with attribution) for the in-app map. Each place gets a
  "Get directions in Google Maps" link built with the keyless Maps URL format
  `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}`.
- **Consequences:** No API key or billing; visitors still get turn-by-turn navigation in the app they know.
  If traffic grows, OSM's tile usage policy may require a tile provider (revisit then).

## ADR-012 — Multi-agent development with folder ownership and git worktrees
- **Status:** accepted (2026-11-27)
- **Context:** Claude Code, Codex and Antigravity work in parallel on one machine.
- **Decision:** Folder ownership table in `AGENTS.md`; one git worktree + branch per agent; shared files changed minimally;
  Conventional Commits; one PR per task; the owner merges. `.gitattributes` forces LF line endings.
- **Consequences:** Few merge conflicts and clear responsibility; cross-cutting changes need coordination via PR notes.

## ADR-013 — The build must pass without a database; the data layer decides, pages stay simple
- **Status:** accepted (2026-11-27)
- **Context:** CI (T5) runs `npm run build` with no database. Pages that read places are prerendered at build time,
  so a missing `DATABASE_URL` must not crash the build. But on Vercel a missing `DATABASE_URL` is a real misconfiguration
  that must not silently ship an empty site.
- **Decision:**
  1. Public pages read data only through `src/server/places` (`getPublishedPlaces`, `getPlaceBySlug`). Both are `'use cache'`
     functions tagged with `places` / `place:{slug}` and `cacheLife("hours")`, so pages are prerendered statically (SSG) and
     refreshed on demand by T12 via `updateTag` — no per-request database load.
  2. With no `DATABASE_URL` the data layer returns `[]` / `null` and logs one warning — **except when `VERCEL` is set**,
     where it throws and fails the deploy. The decision lives in one place (`getDbOrNull` in `src/server/places/internal.ts`),
     not in every page.
  3. Dynamic pages (`/[locale]/places/[slug]`, T7) must give `generateStaticParams` at least one entry — Cache Components rejects an
     empty array. Pattern: `slugs.length ? slugs : [{ slug: "__placeholder__" }]`; the page calls `notFound()` when
     `getPlaceBySlug` returns `null`. Slugs not known at build time are rendered on first visit and then cached.
  4. The Prisma client is created lazily (`getDb()` in `src/lib/db.ts`), so importing it never needs a database.
- **Alternatives rejected:** rendering every request dynamically (`connection()`) — a database hit and slower first paint for
  every visitor; a fake Postgres in CI — more moving parts, and CI is Codex's area.
- **Why:** content changes rarely, so build/cache-time reads are cheap and fast; and failing loudly on Vercel but not in CI
  keeps both safe: CI checks the code, Vercel protects the live site.
- **Consequences:** A CI build contains an empty site (never deployed). Pages must handle the "no places" case. Publishing
  (T12) must call `updateTag`, otherwise changes appear only after the hourly refresh.

## ADR-014 — Prisma with the Neon driver adapter, DTOs at the boundary, defensive publish checks
- **Status:** accepted (2026-11-27)
- **Context:** Prisma 7's `prisma-client` generator needs a driver adapter; the app runs as short-lived serverless functions.
- **Decision:**
  1. `@prisma/adapter-neon` + `@neondatabase/serverless`, using the **pooled** `DATABASE_URL`. Migrations use `DIRECT_URL`
     (`prisma.config.ts`). One lazily created client per process, kept on `globalThis` (`src/lib/db.ts`).
  2. The data layer returns plain DTOs (`src/server/places/types.ts`: Decimal → number, Date → ISO string); pages never see Prisma models.
  3. Besides `status = PUBLISHED`, the data layer also requires the place to have ≥ 1 source and its canonical translation to be
     published. The admin guard (T12) enforces the same rules on write; this is a second lock on read, so hand-edited data
     cannot expose unverified text (AGENTS.md §8).
  4. No silent language fallback: a missing translation is a 404, never text in another language.
- **Why:** DTOs make cached results serializable and keep the page code independent of the schema; the double check means
  one mistake (UI, admin or manual SQL) is not enough to publish unverified history.
- **Consequences:** Adding a field means touching the schema, DTO and mapper (3 small places). A language fallback, if wanted, is a new decision.

## ADR-015 — QR redirect rules: 307, published locales only, `x-default` = `/p/{slug}`
- **Status:** accepted (2026-11-30)
- **Context:** ADR-008 defined `/p/{slug}`; T9 needs exact behaviour for caching, missing translations and SEO.
- **Decision:**
  1. `GET /p/{slug}` (`src/app/p/[slug]/route.ts`) picks the language with `pickLocale`: `NEXT_LOCALE` cookie → `Accept-Language` → `tr`,
     but only among the locales the place is publicly published in (`getPublishedLocales`). Unknown, malformed or unpublished slug → 404.
  2. The response is a **307** with `Cache-Control: private, no-store` and `Vary: Cookie, Accept-Language`.
  3. If the visitor's language is not published (e.g. English visitor, Turkish-only place) they land on a published language; the
     URL shows it (`/tr/places/…`). This is a visible redirect, not a silent text fallback, so ADR-014 §4 still holds for pages.
  4. hreflang lists only published locales plus `x-default` = `/p/{slug}` (`placeAlternates`); the sitemap lists only published places.
- **Why:** the target depends on the visitor, so a cached or permanent (308) redirect would lock the first language in; and a printed
  QR code should always lead to a real page, never a 404 because a translation is still pending.
- **Consequences:** every scan costs one cached data-layer read; T7's place page must use `placeAlternates` in its metadata.

## ADR-016 — Admin auth details: stateless sessions, verified-email allowlist, two enforcement layers
- **Status:** accepted (2026-12-01). Details of ADR-010; it does not replace it.
- **Context:** T11 implements ADR-010 with Auth.js v5 on Next.js 16 with Cache Components. Two facts shaped the design:
  a page that decides *after* streaming has started cannot change the HTTP status (it stays 200, see Next's `loading` docs),
  and GitHub's default profile email is not guaranteed to be a verified address we control.
- **Decision:**
  1. `next-auth@5.0.0-beta.32`, pinned exactly (no `^`). *Why:* v5 is the only line with the App Router `auth()` API, and an
     unpinned beta can break on a routine `npm install`.
  2. JWT sessions in a cookie, no database adapter, 12-hour lifetime. *Why:* one admin does not justify User/Session tables, a DB-free
     build keeps ADR-013 intact, and a stolen cookie dies by itself after a working day.
  3. Only emails that GitHub reports as **verified** count. The `signIn` callback asks `GET /user/emails` and takes the first verified
     address on the allowlist; that address becomes the session email. *Why:* the email is our identity key, and an unverified address
     proves nothing about who owns it; it also lets an admin whose primary GitHub email differs sign in.
  4. The allowlist (`ADMIN_EMAILS`: comma/semicolon/space separated, case-insensitive, exact match) is read **on every check**, and the
     token never stores an "is admin" flag. *Why:* removing an email from the variable must revoke access immediately, even for a still-valid cookie.
  5. Fail closed: an empty `ADMIN_EMAILS`, a missing `AUTH_SECRET`, or any error in the auth code means "not an admin". Public pages never import
     Auth.js (the proxy loads it lazily, only for admin paths). *Why:* a misconfiguration must never open the door, and the public site and
     the key-less CI build (ADR-013) must not depend on auth keys.
  6. A GitHub user who is not allowlisted gets **no session at all**: `signIn` redirects them to `/admin/forbidden`. *Why:* handing a session
     to a stranger and then refusing it is more attack surface than refusing at the door.
  7. **Layer 1, `src/proxy.ts` → `src/server/auth/proxy-gate.ts`:** for `/admin/*` and `/api/admin/*` only. No session: pages redirect to
     `/admin/login?callbackUrl=…`, APIs answer 401. Signed in but not allowlisted: pages rewrite to `/admin/forbidden` **with status 403**,
     APIs answer 403. *Why:* only the proxy (or a route handler) can set a real 403 under Cache Components, and it rejects before any render work.
  8. **Layer 2, `src/server/auth/` (the real lock):** `checkAdmin()` is the single pure decision function; `requireAdmin()` (pages, server
     actions: redirects) and `withAdmin()` (route handlers: 401/403 JSON) are thin adapters over it. Every admin page and server action calls
     `requireAdmin()`, every `/api/admin/*` method is exported as `withAdmin(...)`, and a test scans that directory and fails if one is not.
     *Why:* a proxy matcher can be mistyped or bypassed, and layouts do not re-run on client navigation, so the check must sit next to the data.
     With the proxy switched off, API routes still answer 401/403 and an admin page renders none of its content for a non-admin; the status code
     stays 200 there because the redirect streams after the shell, which is why layer 1 exists.
  9. `callbackUrl` is accepted only if it is a path inside `/admin` (`safeAdminRedirect`). *Why:* the query string is attacker-controlled and
     must not turn the login page into an open redirect.
  10. The sign-in and sign-out server actions are the only admin-area actions that do not call `requireAdmin()`; they must work without a session.
- **Alternatives rejected:** a Prisma adapter with User/Session tables (needs a database for no benefit here); `forbidden()` / `authInterrupts`
  (experimental, and the status stays 200 under Cache Components); trusting GitHub's profile email without the verified flag; an `isAdmin` flag in the JWT.
- **Consequences:**
  - T10 (QR page) and T12 import `requireAdmin` / `withAdmin` from `@/server/auth`. A new admin route that forgets `withAdmin` fails CI.
  - A GitHub OAuth App has **one** callback URL, so sign-in works on localhost and on the production domain (separate OAuth apps, T21) but
    **not on per-PR preview deployments**. Previews can still show the public site.
  - Adding or removing an admin = editing `ADMIN_EMAILS` in Vercel; sessions of removed admins stop working on their next request.
  - Auth.js v5 is still a beta: upgrades are deliberate and go through a PR.

## ADR-017 — Admin content workflow: one guarded service, explicit transitions, status history
- **Status:** accepted (2026-12-02)
- **Context:** T12 lets the admin create places, write the canonical (Turkish) text, manage sources and publish. AGENTS.md §8 says
  unverified history is never public and the server — not the UI — enforces it. Both the admin screens (server actions) and an API route
  must follow the same rules.
- **Decision:**
  1. **One service layer, `src/server/admin/`.** Server actions and `POST /api/admin/places/{id}/status` both call it; nothing else writes
     `PlaceTranslation.status`. Services return `{ ok, code, message }` instead of throwing, and the caller maps that to a form message or an
     HTTP status (400 / 404 / 409). *Why:* with one place for the rules, the UI and the API cannot disagree.
  2. **Explicit transitions** (`transitions.ts`): DRAFT→IN_REVIEW, IN_REVIEW→DRAFT, IN_REVIEW→PUBLISHED, PUBLISHED→DRAFT, PUBLISHED→ARCHIVED,
     ARCHIVED→DRAFT. There is **no DRAFT→PUBLISHED**. *Why:* the review screen (draft and sources side by side) cannot be skipped.
  3. **The publish guard:** publishing requires ≥ 1 `PlaceSource` and a non-blank title and body; otherwise `NO_SOURCES` / `INCOMPLETE_TEXT`
     (HTTP 409). The source count is read and the status written in one **Serializable** transaction. *Why:* a source being unlinked at the
     same moment cannot slip past the check; the loser gets `CONFLICT` ("try again").
  4. **A published place keeps ≥ 1 source:** unlinking its last source is refused (`LAST_SOURCE_OF_PUBLISHED`). *Why:* otherwise the admin
     would still show "published" while the public data layer (ADR-014 §3) silently hides it.
  5. **Status history table `ContentStatusEvent`** (from, to, admin email, time), one row per change. `publishedAt`, `reviewedBy`, `reviewedAt`
     are set on publish and describe the latest publication. *Why:* the columns alone cannot answer "who unpublished this, and when?".
     Prod needs `prisma migrate deploy` (T21).
  6. **Unpublishing the canonical text** (→ DRAFT or ARCHIVED) moves the other locales' published translations to the same status and logs
     each (ADR-005). *Why:* machine translations must not outlive the text they came from.
  7. **Editing published text keeps it published** and re-stamps `reviewedBy` / `reviewedAt` with the person who saved (owner decision).
     *Why:* fixing a typo must not take a building and its printed QR code offline; the stamp stays truthful about who last verified it.
  8. **The slug is locked after the first publication** (`SLUG_LOCKED`). *Why:* printed QR codes point to `/p/{slug}` (ADR-008). Admin URLs use
     the place id, so a slug can still change before that.
  9. **Cache:** every admin write invalidates `places` and `place:{slug}` (ADR-013): `updateTag` in server actions (read-your-own-writes),
     `revalidateTag(tag, { expire: 0 })` in the route handler, where `updateTag` is not allowed. A slug change and a source edit also
     invalidate the old slug / every citing place. *Why:* admin writes are rare, and a missed invalidation shows wrong history for up to an hour.
  10. **Auth:** every `(panel)` page and server action calls `requireAdmin()`, the API route uses `withAdmin()`. Tests scan for both
      (`guard-coverage.test.ts`, `api-guard-coverage.test.ts`). `withAdmin` was split into `createWithAdmin(getAdmin)` so it can be tested with
      a fake session. *Why:* a server action is a public POST endpoint; forgetting the check must fail CI.
  11. Services use relative imports and take the database as a parameter, so Vitest tests them with a fake transaction without an alias config.
      The admin UI is plain Tailwind, independent of the T4 design system. Sources cannot be deleted (other places may cite them; FK is `Restrict`).
- **Alternatives rejected:** publishing straight from DRAFT (skips the review step); a single `statusChangedAt` column (loses history);
  setting the status in each action/route (two copies of the rule); a Markdown editor for the story (new dependency, T7 renders Markdown).
- **Consequences:** `npm run import` (Codex) resets an existing slug to DRAFT; re-importing a published place would unpublish it.
  Worth a follow-up with Codex. `/admin/qr` is linked in the menu but built by Codex (T10b); it 404s until that PR is merged.

## ADR-018 — Machine translation: provider interface, job table, translate-only prompt, failures never block Turkish
- **Status:** accepted (2026-12-02). Implements ADR-005; extends ADR-017 §1 (see §10 below).
- **Context:** ADR-005 says English is produced by AI from the *published* Turkish text and goes live without human review. That makes
  the translation step the only place where unreviewed text reaches visitors, so it must (a) never invent history, (b) never outlive or
  outrun the Turkish text, and (c) never be able to break a Turkish publication.
- **Decision:**
  1. **A `TranslationJob` table** (one row per place + locale: status `PENDING | DONE | FAILED`, `sourceTextHash`, `provider`, `attempts`,
     `lastError`, `triggeredBy`). *Why:* when the first translation fails there is no English row yet (title and body are required), so the
     state of the attempt needs its own home instead of a fake empty translation.
  2. **Synchronous, after the Turkish change is committed** (`src/server/translation/sync.ts`, called by the publish action, the save action,
     the retry action and the status API route; 60 s provider timeout). `syncMachineTranslations` never throws: provider and database errors
     become a `failed` outcome and a `FAILED` job. *Why:* no queue to run, the admin sees the result when the button returns, and because
     Turkish is already committed a translation error physically cannot undo it.
  3. **Reuse by hash.** `sourceTextHash = sha256([title, summary, body, period])`. If the English row is machine-made from the same hash,
     its job is `DONE` and the provider id is unchanged, no provider call is made; the stored text is only published again.
     *Why:* unpublish → publish and saving without a text change must cost nothing. Changing provider (mock → OpenAI) changes the id and
     translates again, so mock text never survives a real key.
  4. **Write only if Turkish is still published and unchanged.** The result is written in a Serializable transaction that re-reads the Turkish
     text first; otherwise it is discarded (job `FAILED`, "result discarded"). *Why:* a translation takes seconds; the admin may unpublish or
     edit meanwhile, and English must never be public while Turkish is not (ADR-005).
  5. **A person's English text is never overwritten:** `origin = HUMAN` rows are skipped (outcome `skipped-human`). *Why:* ADR-005 promises that
     an admin override sticks. (No UI edits English yet; this keeps the promise ready.)
  6. **Provider interface** `Translator { kind, id, translate(text, {from, to}) }` in `src/lib/translation/`. First real implementation: OpenAI Chat Completions over
     plain `fetch` with a strict JSON schema (`title`, `summary`, `body`, `period`); model from `TRANSLATION_MODEL`, default `gpt-5-mini`.
     *Why:* one HTTP call does not justify a new dependency, and a JSON schema keeps the four fields from being mixed up. Output is validated:
     empty title/body, non-JSON, a refusal, or text for a field that was empty in the source are rejected as `BAD_OUTPUT`.
  7. **Mock and production safety.** No `TRANSLATION_API_KEY` outside production → mock (`"[EN] …"`), and the admin panel shows a banner on every page.
     No key when `VERCEL_ENV=production` → an `unconfigured` provider that fails every call, so nothing is published and the banner turns red.
     *Why:* "[EN] <Turkish text>" must never reach a real visitor; a forgotten key should be loud, not silently wrong.
  8. **The key never leaves the provider file.** It is only put in the `Authorization` header. Errors are `TranslationError`s with messages we write
     (plus a ≤ 200-character excerpt of the provider message with the key masked); nothing else is stored in the job, logged or shown. Unexpected errors
     are logged by name/code only. The admin gets `{ kind, model }`, never the key. *Why:* job errors are stored in the database and shown on screen.
  9. **The prompt is translate-only** (`src/lib/translation/prompt.ts`, each rule pinned by a test): only translate; add no information, explanation or
     commentary; remove or summarize nothing; do not change names, dates, years, numbers or places; preserve historical and architectural terms
     (medrese, han, kümbet, mihrab…); keep the Markdown structure; `null` stays `null`; if unclear, translate literally instead of guessing.
     *Why:* the text is published unreviewed, so the model's only job is to change the language, not the facts (AGENTS.md §8).
  10. **Who writes `status`:** ADR-017 §1 said only `status.ts` does. Now `status.ts` writes the canonical text's status and `sync.ts` writes machine
      translations' status (publish, republish). Every English status change is logged in `ContentStatusEvent` with the admin who triggered it;
      `reviewedBy` stays empty for machine text. Unpublishing Turkish still takes English down inside `status.ts` (ADR-017 §6).
      *Why:* the history keeps answering "who made this public, and when?".
  11. **Cache:** every action that can change English calls `invalidateAfterAction` / `invalidateAfterRoute` for `places` and `place:{slug}` *after* sync
      (ADR-013), so the English page and the QR route (ADR-015) see the new text at once.
  12. **Admin:** the review screen shows each machine translation read-only (status, "machine translation" origin, last attempt with provider and error,
      "stale" when Turkish changed since), plus a "Retry translation" button; the dashboard counts places with a failed translation and the place list flags them.
  13. **Visitor-facing data:** `PlaceSummaryDTO.isMachineTranslated` (ADR-014) is the field T7 uses for the "Machine-translated" badge; the data layer is unchanged.
- **Alternatives rejected:** running after the response with `after()` or a queue (the admin would see a stale "pending" state, and a queue is
  infrastructure we do not need yet); a status column on the English row (cannot exist before the first success); the OpenAI SDK (extra dependency for one call);
  letting the mock run in production (publishes fake English); unpublishing English as soon as Turkish is edited (a typo fix would take the English page offline).
- **Consequences:**
  - While a failed re-translation is pending, the old English text stays public although Turkish changed; the review screen shows "stale" and the failure, and the retry
    button fixes it. A hard guarantee would mean taking English offline on every edit, which we judged worse.
  - A publish or save that has to translate waits for the provider (typically seconds, up to the 60 s timeout). Production hosting must allow functions that long (Vercel `maxDuration`, owner setting).
  - Production needs `prisma migrate deploy` for the new table (T21) and `TRANSLATION_API_KEY` in Vercel (human task). The default model name was not verified against OpenAI's current model list; `TRANSLATION_MODEL` overrides it.
  - T24 (more locales) only needs the locale added to `src/lib/i18n/config.ts`: `syncMachineTranslations` loops over every non-canonical locale (language names for the prompt come from `languageName`).

## ADR-019 — Audio foundation: provider interface, mock + manual upload, hash-based freshness, provider choice deferred
- **Status:** accepted (2026-12-04). Implements the storage part of ADR-009; defers its "choose the provider in T15" step to T15b.
- **Context:** ADR-009 wants audio made once per text and kept in Vercel Blob. T15 also asked us to compare TTS providers on Turkish quality,
  but that is a listening test and a cost decision that belongs to the owner, and the Blob store (H2) may not exist yet. We still want the
  whole pipeline (storage, database, admin screen, player data) built and testable now.
- **Decision:**
  1. **Split T15.** T15a (this ADR) builds everything except a real API provider; T15b adds one. *Why:* the foundation does not depend on the
     provider choice, and the owner can already produce audio by hand while that choice is made.
  2. **Provider choice is deferred, not made.** Turkish voice quality has to be judged by ear, price and limits change often, and the owner may
     prefer a self-hosted model (VoxCPM2 in Colab). *Why:* a wrong guess here would be baked into the code and into stored audio.
  3. **One `TtsProvider` contract in `src/lib/tts/` with two modes:** `generate` (text in, MP3 out: the mock now, API providers in T15b) and `manual`
     (a person made the MP3 elsewhere; the provider only validates it). `getTtsProvider(env)` is the only place that picks one. *Why:* T15b becomes one new
     file plus one line, and nothing in the admin or the database has to change.
  4. **Mock = about one second of silence, no key.** Outside production it is the default; in production (`VERCEL_ENV=production`) an empty or `mock`
     `TTS_PROVIDER` gives an `unconfigured` provider that fails every call, and so does any unknown value (never a silent fallback to the mock).
     *Why:* same rule as ADR-018 §7: a test recording must never reach a real visitor, and a forgotten setting should be loud.
  5. **Upload checks:** MP3 only (claimed type or `.mp3`, **and** an ID3 tag / MPEG Layer III frame header in the bytes), 1 byte to **4 MB**. *Why 4 MB:* Vercel
     Functions refuse request bodies above 4.5 MB and the form adds a little overhead; `serverActions.bodySizeLimit` is raised to 5 MB so Next.js does not
     refuse it first (default 1 MB). *Why check bytes:* the browser-reported type is only the client's claim. A longer story needs a lower bitrate; uploading
     straight from the browser to Blob is the follow-up if that ever hurts.
  6. **Freshness by hash.** `audioTextHash = sha256(speech script)`, where the script is title + summary + body with Markdown removed (the period is not read).
     Audio is *current* while that hash equals the hash of the translation's present text. Turkish edits make Turkish audio stale at once; English becomes stale
     when its re-translation (ADR-018) changes its text, and stays current when the text is reused. *Why a separate hash from `sourceTextHash`:* audio depends
     only on what is read aloud, so a typo-only Markdown edit or a changed period does not throw a recording away.
  7. **Stale audio is hidden from visitors** (`toPublicAudio` in `src/server/places/`), not just flagged in the admin. *Why:* an old recording could keep reading out
     a claim the admin removed, which breaks AGENTS.md §8; a page without audio is better than one with wrong audio.
  8. **Storage:** `BLOB_READ_WRITE_TOKEN` set -> Vercel Blob (public, random suffix); no token on Vercel -> `unconfigured` (writing would be silently lost, the
     function disk is not persistent); no token elsewhere -> git-ignored `.local-audio/`, served by `GET /api/tts-local/{file}` (404 unless local storage is active,
     file names must match `^[a-z0-9-]+\.mp3$`). *Why a random suffix:* the CDN caches a URL for a long time, so a new recording must get a new URL. *Why public:*
     visitors stream it directly, and the file contains nothing but already-public text.
  9. **Write order.** Upload the file first, then update the row in a Serializable transaction that re-reads the text and compares its hash with the one the admin
     saw (the upload form sends it in a hidden field). On a mismatch nothing is saved and the new file is deleted; the old file is deleted only after the row points
     at the new one, and a failed delete is logged by name and ignored. *Why:* the database is the source of truth; a half-finished action must never leave a
     visitor-facing link to a missing file, and audio must belong to the exact text the admin was looking at.
  10. **Once per text.** "Generate" does nothing (no provider call) when the stored audio is current, and the button is only shown when there is no audio or it is stale.
      Uploading always replaces. *Why:* ADR-009's "no per-request cost" and the T15 criterion that unchanged text makes zero TTS calls.
  11. **Deprecated models are refused:** `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` (and dated snapshots) fail `assertUsableTtsModel`. *Why:* they are being retired, and a
      test pins the list so T15b cannot pick one by accident.
  12. **Admin:** every action starts with `requireAdmin()` (checked by `guard-coverage.test.ts`). The review screen shows, per language, the audio state, a preview
      player, the speech script (to copy into an external tool), generate / upload / remove, and warns when the storage is not configured. Services return `AdminResult`
      (new code `AUDIO_FAILED`), take `db` as a parameter and are tested with the fake database like ADR-017/018.
- **Alternatives rejected:** picking a provider now (see 2); generating audio automatically on publish (needs a provider, and a failure would slow every publish, so it
  waits for T15b); storing audio in the database (large rows, no CDN); one shared hash with `sourceTextHash` (see 6); only flagging stale audio in the admin (see 7).
- **Consequences:**
  - No migration: the `audio*` columns already exist (ADR-009).
  - Production needs the Blob store and token (H2); until then audio cannot be saved there and the admin says so. The store must allow public access.
  - Re-translation by hand is not needed for audio: English audio is made separately per language, by upload or (T15b) by a provider.
  - T15b still has to decide the provider, its voices for `tr` / `en`, cost limits, and when generation runs (on publish, or on a button).
  - `T16` reads `PlaceDetailDTO.audio`, which is now `null` for stale audio.
