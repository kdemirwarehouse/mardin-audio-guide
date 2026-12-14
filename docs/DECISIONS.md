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
     at the new one, and a failed delete is logged and ignored (amended by ADR-020 §8: the log line carries the error name and a redacted message, not the name alone). *Why:* the database is the source of truth; a half-finished action must never leave a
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

## ADR-020 — T15b: a comparison set for Turkish voices, an OpenAI provider, and no provider decision yet
- **Status:** accepted (2026-12-05). Builds on ADR-019 (it still defers the provider choice) and amends its §9 (what is logged on a failure).
- **Context:** ADR-019 left "which provider?" to the owner, because Turkish voice quality has to be judged by ear. T15b gives the owner what is needed to
  judge: a self-hosted option (VoxCPM2 in Colab), one API option wired into the app (OpenAI), the same placeholder text for every candidate, and an empty
  scoring sheet (`docs/tts/comparison.md`). Facts below were read from the official pages on 2026-12-05 (sources in `docs/tts/README.md`).
- **Decision:**
  1. **The OpenAI provider uses `gpt-audio-1.5` through Chat Completions, asking for MP3** (`modalities: ["text","audio"]`, `audio: {voice, format: "mp3"}`).
     *Why:* the TTS guide says `tts-1`, `tts-1-hd` and `gpt-4o-mini-tts` shut down on 2027-01-06 and points to `gpt-realtime-2.1-mini`, but that model is WebRTC/WebSocket
     only and returns PCM, which would need a socket and an encoder (a new dependency) inside a server action. `gpt-audio-1.5` is not on the deprecation list and returns
     MP3 over plain HTTP, like the translation provider (ADR-018). The three deprecated models stay refused (ADR-019 §11), now also checked when the provider is built.
  2. **The model must read the text verbatim, and we check it.** The system message says everything the user sends is only to be read; the response `transcript` is compared
     with the source (word recall ≥ 75 %, not much longer); otherwise the audio is rejected (`BAD_OUTPUT`) and never stored. A missing transcript is also a rejection.
     *Why:* gpt-audio is a chat model that may answer or paraphrase a sentence; audio that says something the verified text does not say would break AGENTS.md §8.
  3. **Long text is cut into pieces of ≤ 1 500 characters** (paragraphs kept whole, then sentences, then words), read one after another, and the MP3 files are joined (later
     ID3 tags removed). It stops at the first failed piece. *Why:* shorter calls drift less and fail smaller, and nothing is paid for the rest after a failure.
  4. **A separate `TTS_API_KEY`; no fallback to `TRANSLATION_API_KEY`.** *Why:* speech output is priced far above translation (audio output $64 per 1M tokens), so switching on
     translation must never silently start paying for audio, and a separate key can have its own spending limit and be revoked alone. (Pasting the same value in both is allowed.)
  5. **Configuration mistakes are loud.** `TTS_PROVIDER=openai` without a key, with a deprecated `TTS_MODEL`, or an unknown name gives the `unconfigured` provider with a reason.
     The review screen then says "Ses sağlayıcısı yapılandırılmamış" with that reason (red alert if `TTS_PROVIDER` was set on purpose, a plain note if it is simply unset, e.g. production),
     and the admin shell shows a banner only for the on-purpose case. `TTS_MODEL` / `TTS_VOICE` are optional (defaults `gpt-audio-1.5`, `marin`). Provider info still has no key field.
     *Why:* a wrong setting must never fall back to the mock or fail silently (same rule as ADR-018 §7 and ADR-019 §4), and changing a voice should not need a code change.
  6. **`npm run tts:samples` lives in `src/lib/tts/samples/`** and reads three placeholder paragraphs about an imaginary "Örnek Yapı" (no real date, name or event; a test pins this).
     It runs the mock always and OpenAI only when `TTS_API_KEY` is set, writes to the git-ignored `tts-samples/`, and records bytes, generation time and errors in `manifest.json`.
     *Why there:* it is TTS library code and `scripts/` belongs to another agent (AGENTS.md §4); *why placeholders:* AGENTS.md §8 forbids inventing history, and every candidate must read the same text.
  7. **`docs/tts/` is owned by Claude Code** (one line added to the ownership table). *Why:* a new folder should not be ownerless.
  8. **Failure logs carry the error name and a redacted message** (`describeError` in `src/lib/tts/redact.ts`), not the name alone (amends ADR-019 §9). The redactor removes URLs
     (so connection strings), `Bearer` tokens, `sk-…` and `vercel_blob_rw_…` keys, `host:port`, any 32+ character opaque string and the exact values of the secret env variables, then
     shortens to 300 characters; the stack is never logged. *Why:* "storage put failed: Error" made a broken `BLOB_READ_WRITE_TOKEN` hard to find, and the redactor keeps the message useful without the secret.
  9. **VoxCPM2 runs in Colab; the notebook is checked, not run.** It asks for a T4 GPU, loads the model with `optimize=False, load_denoiser=False`, clones one reference voice for both
     TR and EN, reads paragraph by paragraph (the library turns line breaks into spaces), and writes MP3 under 3.8 MB. The reference-voice step stops unless the user sets `IZIN_VAR = True`
     (own voice or permission). *Why optional cloning with a gate:* cloning someone's voice without consent is the main misuse the project's README forbids.
     **Open point:** the weights are configured as `bfloat16` and nothing in the sources shows that a T4 runs them well; the notebook prints `torch.cuda.is_bf16_supported(...)` first and the README lists fallbacks.
     Nobody has run the notebook yet (no GPU or ffmpeg where it was written); only its structure is tested.
- **Alternatives rejected:** `gpt-realtime-2.1-mini` (see 1); reusing `TRANSLATION_API_KEY` (see 4); picking the provider now (the owner decides by ear); the `/v1/audio/speech` endpoint
  (the replacement model does not support it and the old models are being shut down); committing generated audio or the reference voice to git (large, and a voice recording is personal data);
  a general-purpose "audio library" dependency to join MP3 files (about forty lines are enough).
- **Consequences:**
  - The provider decision is still open: the owner fills `docs/tts/comparison.md`, then adds the result under this ADR and, if needed, opens a follow-up task (production settings, a Google/Azure provider).
  - Real narration costs money. The only automatic trigger is the admin's "Ses üret" button (ADR-019 §10 keeps it once-per-text); `tts:samples` spends about 930 characters of speech per run.
  - A long text means several sequential API calls in one server action (up to 90 s each). Whether that fits the function duration of the Vercel plan has not been checked and must be before real use; if it does not, generation moves to a background job.
  - Production still has automatic audio off unless `TTS_PROVIDER` and `TTS_API_KEY` are added to the Vercel project (a human step, T21); until then audio is uploaded by hand.
  - The word-recall check can reject a correct reading when a number or an abbreviation is spoken very differently; the admin sees "uyuşmuyor" and can retry or upload by hand.

## ADR-021 — T21-prep: migrations in the production build (and guarded previews, T28), 300 s admin actions, `fra1`, one env manifest
- **Status:** accepted (2026-12-06). Builds on ADR-013 (the build passes without a database) and ADR-014 (migrations use `DIRECT_URL`).
- **Context:** the human sets up Vercel, Neon and Blob in T21. The repo has to make that safe and short: the production schema must follow the code, slow admin actions
  must fit the function limit, functions should run near the database, and the list of environment variables must be written down once. Facts checked in the official docs on 2026-12-06:
  Vercel Functions with Fluid compute (default for new projects) run up to 300 s on Hobby (also the default) and 800 s on Pro; new projects run in `iad1`; `vercel.json` `regions`
  overrides the dashboard; `VERCEL` and `VERCEL_ENV` exist during the build; the Neon–Vercel integration sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (not `DIRECT_URL`) and gives every preview deployment its own database branch.
- **Decision:**
  1. **`prisma migrate deploy` runs inside `npm run build` for a Vercel production build (`VERCEL === "1"` and `VERCEL_ENV === "production"`), and that build must have `DIRECT_URL`: when it is missing or blank the build fails with exit 1** and the line
     `DIRECT_URL is required for Vercel production builds, see docs/deploy.md` (the key's name, never a value). Local, CI and Vercel preview builds are untouched: they skip the step with one line and pass (ADR-013). The build script is
     `tsx src/lib/deploy/migrate-cli.ts && next build`; the rule is the pure function `decideMigrate` (`src/lib/deploy/migrate.ts`) with a unit test for every combination. Every skip prints one line with the reason
     (never a value); a failed migration also stops the build. *Why fail instead of skip (decided in the PR #20 review):* a production build without `DIRECT_URL` would put new code on a database that never got its migrations, and the site could look fine while queries break or the database stays empty; a red build with a clear message is cheaper than that. Failing is safe because the check only fires where the human has already been told to set the variable (`docs/deploy.md` step 2.4 comes before the first deploy), and the previous deployment keeps serving. *Why only Production migrates:* the Neon integration does not create `DIRECT_URL`, so a person adds it; if it were also put on Preview it would point at one fixed branch, and an unmerged PR's migration could change
     the production database. Only a build of `main` for Production may migrate. *Why in the build and not in `postinstall`:* `postinstall` runs on every machine and CI; the build step is the first place where "this is a production deploy" is known. ADR-013 still holds: with no database, local and CI builds skip the step and pass.
  2. **`maxDuration = 300` on the two admin pages whose Server Actions are slow:** the place edit page (saving the Turkish text translates it) and the review page (publish and retry translate; audio generation reads pieces of up to 90 s one after another, ADR-020).
     Next.js 16 applies a page's `maxDuration` to the Server Actions used on it; the build records it in `functions-config-manifest.json`. *Why 300:* it is the Hobby maximum, so it is valid on every plan, and stating it makes the behaviour independent of platform defaults.
     *Alternative:* 800 s on Pro, or a background job for very long texts, when a real text hits the limit.
  3. **`vercel.json` holds only `"regions": ["fra1"]`** (plus `$schema`). Neon and Blob are in Frankfurt; in `iad1` every query would cross the Atlantic. `preferredRegion` in code is deprecated in Next.js 16, so the file is the supported place. No `buildCommand` (the `package.json` script is used) and no `functions` block (segment config covers durations).
  4. **One manifest of environment keys** (`src/lib/deploy/env-keys.ts`): per key and per environment `required | optional | never`. `npm run check:env [-- --env <target>]` reads `.env.local` / `.env` and prints only key names with `var` / `yok`; it exits 1 for a missing required key or a key set where it must not be. A test fails when the code reads a key the manifest lacks (or the reverse), or `.env.example` lacks a key or holds a non-empty value.
     *Why a list in code:* the same facts used to live in three places (code, `.env.example`, the ROADMAP) and drifted; now a test catches drift. `DIRECT_URL` and `BLOB_READ_WRITE_TOKEN` are `never` on Preview.
  5. **The scripts live in `src/lib/deploy/`, not `scripts/`** (Codex's folder), as for `tts:samples` (ADR-020 §6). `docs/deploy.md` is owned by Claude Code and is the single how-to for T21; the ROADMAP section only links to it.
- **Alternatives rejected:** overriding the build command in the Vercel dashboard (a setting the human could lose or forget, and invisible in review); migrating Previews with `DATABASE_URL_UNPOOLED` (previews would run migrations against throw-away branches, which is nice, but needs the unpooled preview variable and a way to be sure it is the branch, not production; revisit if PRs with migrations become common);
  migrating from a GitHub Action (needs the production database secret outside Vercel); `preferredRegion` (deprecated).
- **Consequences:**
  - The first production build creates all tables in the empty Neon `main` branch. After that, a merged migration reaches production in the same build that ships the code that needs it.
  - A preview of a PR that adds a migration runs on the old schema; test such PRs locally (written in `docs/deploy.md`).
  - Forgetting `DIRECT_URL` on Production fails the build loudly. The one deploy Vercel starts by itself when the project is imported (before any variable exists) therefore fails too; that is expected, and `docs/deploy.md` says so. The cost of the strict rule is that a production redeploy is impossible until the variable exists, which is the point.
  - Rolling code back does not roll the database back.

- **Amendment (T28, 2026-12-10): a Preview build migrates when `DIRECT_URL` is set on Preview and the target is provably the preview's own database.**
  - *Context:* previews that share one fixed dev database failed in #38, because the dev database had no migration for the new code. Decision 1 said "Preview never migrates" to protect production; the real risk is a wrong target, not the environment name.
  - *Rule* (`decideMigrate`, `src/lib/deploy/migrate.ts`): `VERCEL_ENV=production` is unchanged (needs `DIRECT_URL`, fails without it, no extra checks). `VERCEL_ENV=preview` without `DIRECT_URL` skips as before. With `DIRECT_URL` it runs only if (a) `DATABASE_URL` is set and `DIRECT_URL` points at the same database (host with Neon's `-pooler` suffix removed, port, database name), and (b) when the optional `PRODUCTION_DB_HOST` is set, neither string uses that host. Otherwise the build **fails** with `preview migration refused, <reason>, see docs/deploy.md`; messages never contain a connection string.
  - *Why fail and not skip:* a refused preview means someone put a wrong value in a place where production could be reached; a green build would hide it. *Why check (a):* the preview app queries `DATABASE_URL`, so migrating exactly that database is the only target that can never touch anything else; a fixed `DIRECT_URL` pointing at `main` next to a per-branch `DATABASE_URL` is caught. *Why also (b):* if someone points both variables at production, (a) passes; the host name of production is not a secret, so it can be written on Preview and compared.
  - *Alternatives rejected:* using `DATABASE_URL_UNPOOLED` (the Neon integration sets it per preview branch, which would be ideal, but it is a different key from the one the Prisma config reads and needs a code path of its own; revisit if previews move to branch-per-PR); guessing production from the host name alone (no way to know it without the human writing it down).
  - *Human step:* Vercel Preview variables, written in `docs/deploy.md` step 6b. `PRODUCTION_DB_HOST` is new in `.env.example` and the env manifest (`optional` on Preview, `never` elsewhere).

---

## ADR-022 — T18: a hand-written service worker, cache rules as pure functions, audio saved on play or on demand
- **Status:** accepted (2026-12-07), updated when the work was finished. Builds on ADR-009 (audio lives on Vercel Blob, one URL per recording), ADR-016 (admin answers are `private, no-store`) and ADR-021 (the build script).
- **Context:** T17 added a manifest and an offline page, but without a service worker (SW) a visitor with no network sees a browser error. T18 must open a visited place and its audio in airplane mode and let a visitor save a walking route.
  Facts checked on 2026-12-07: a real Blob MP3 answers `GET` with `Access-Control-Allow-Origin: *` and `206 Partial Content` for a `Range` request, but answers an `OPTIONS` preflight with `405`;
  Next.js 16.4 (`fetch-server-response.js`) falls back to a full page navigation when an RSC request fails and `experimental.useOffline` is off; Serwist 9.6 offers `@serwist/turbopack` (a separate esbuild step plus three new dependencies) and the sources disagree about how well it fits Turbopack.
- **Decision:**
  1. **A small hand-written SW, compiled by esbuild in its own build step** (`tsx src/lib/offline/sw/build.ts` before `next build`) to a git-ignored `public/sw.js` that carries the deploy id, so every deploy changes its bytes and browsers see the update.
     `/sw.js` is served with `Cache-Control: no-cache`; it registers only in a production build, never in `next dev`. *Why not Serwist:* our hard parts (a saved route, cross-origin audio, a QR link that works offline, freshness checks) need custom code anyway; every rule becomes a pure function a Vitest test can check; there is no dependency on how a library meets Turbopack. `esbuild` is added as an explicit dev dependency (it was only a transitive one).
  2. **Rules live in pure functions** (`src/lib/offline/`): `classifyRequest` and `isStorableResponse` (routing), `parseRange` / `respondWithRange`, `fallbackPaths` (offline pages, QR language), `extractStaticUrls` / `collectStaticClosure` (the files a page needs, found by following references through scripts and stylesheets, so lazily loaded chunks such as the map are included), `planRefresh`, `entriesToEvict`, `isRefreshDue`. The worker file only wires them to the browser's events; saving and refreshing on the device is `store.ts`.
  3. **Cache rules.** Never touched: non-GET, `/admin*`, every `/api/*` (admin, auth, `tts-local`, the manifest), RSC requests, unknown other origins. Visitor pages (`/{locale}`, `/{locale}/places/*`) are network-first with a fallback to the cache and then to `/{locale}/offline`;
     `/_next/static` is cache-first; icons and the manifest are shown from the cache and refreshed behind. A response is stored only if it is `200`, of type `basic` (or `cors` for audio) and not `private` / `no-store`. Checked on a production build: the prerendered pages answer `Cache-Control: s-maxage=...` (public), so they are storable. A visited page the server answers with `404` / `410` is removed from the visited-pages cache. *Why this rule for "responses with a session cookie":* a SW cannot read `Set-Cookie`, so the guarantee is "admin and API paths are never handled, and nothing marked `private` or `no-store` is stored".
  4. **Cache names carry a schema version** (`mag-static-v1`, `mag-pages-v1`, `mag-audio-v1`, `mag-saved-v1`); a new SW deletes every `mag-*` cache that is not on its list. *Why not the deploy id in the name:* that would delete a route the tourist saved at every deploy. Freshness is handled by a refresh step instead (§7).
  5. **Audio.** Blob answers CORS for a plain `GET` but refuses a preflight, so the SW downloads audio with a simple CORS request (no custom headers, no `Range`) and keeps the readable `cors` response; an opaque response would count roughly 7 MB against the quota and cannot be sliced. The `<audio>` element gets **no** `crossorigin` attribute, because a `Range` request would then need a preflight that Blob rejects.
     From the cache, a `Range` request is answered with a correct `206`, `Content-Range` and `Content-Length` (`respondWithRange` slices the stored file), an unsatisfiable one with `416`. Recording URLs are unique per upload (ADR-009), so cache-first is safe for audio.
  6. **Download policy: the full file is downloaded once when playback starts, and by "save offline".** *Why:* a visitor who only reads, or opens a link out of curiosity, spends no data (MP3s are several MB; roaming is expensive in Mardin); a visitor who presses play expects it to keep working offline. With `navigator.connection.saveData` on, nothing downloads by itself. Cost: a place that was opened but never played has no audio offline. The audio cache keeps 20 files at most (the oldest go first).
  7. **"Save offline"** downloads a place's page, the static files it needs and its audio into `mag-saved-v1`, with progress, a "saved" state, "remove", and `navigator.storage.estimate()` for the space used. Data comes from `GET /api/offline/manifest`, which lists published places only (AGENTS.md §8).
     **Freshness:** the *page* (not the worker) compares saved places with the manifest when a page opens online (at most every 6 hours, `localStorage`) and when a new worker takes over (`controllerchange`): a changed place is downloaded again (the new audio first, then the old file is removed); **a place that is no longer published is deleted from the device** (unverified or withdrawn text must not stay on a phone); visited pages of withdrawn places are dropped; build files no cached page refers to (following references, see 2) are pruned.
     **Safety net: an empty manifest deletes nothing.** `getOfflineManifest()` returns `[]` when the database is missing or down, and a visitor must not lose a saved route in the middle of a trip because of a server hiccup. A genuine "everything was unpublished" is cleaned up as soon as one place is published again. The same applies when the manifest cannot be read at all.
     **A saved place is complete or absent:** files are downloaded first, the page and the record (`/__offline/saved/{locale}/{slug}`) are written last, a failed or cancelled save deletes what it added, and the worker never overwrites a saved page on its own (a newer page could name chunks that were never downloaded); only the refresh replaces page and files together. The record's `version` is a hash of everything a visitor sees or hears (`manifestVersion`), not `updatedAt`.
  8. **`experimental.useOffline` stays off.** With it on, a failed RSC request would wait and retry instead of falling back to a normal navigation, which is the very request the SW answers from the cache.
  9. **Ownership:** the offline UI lives in the new `src/features/offline/` (Claude Code), with one-line mounts in Antigravity's files, listed in the PR. `src/lib/offline/` and the generated `public/sw.js` are Claude Code's too (AGENTS.md updated).
- **Alternatives rejected:** Serwist (see 1); caching RSC payloads (they carry no value for a full reload and add a second cache to keep fresh); opaque audio responses (quota, no slicing); `crossorigin="anonymous"` on `<audio>` (preflight 405); deleting all caches on every deploy (loses saved routes); downloading audio when the page opens (data cost for readers).
- **Consequences:**
  - A visited-and-played place, and any saved place, opens in airplane mode, audio seeking included. A place that was only opened shows its text but no audio until it is played or saved.
  - iOS Safari removes site data of sites that are not installed after about 7 days without use; `docs/offline.md` says so and asks for a real-iPhone check of audio ranges.
  - The first visit still needs the network (a SW controls pages only after it is installed); `/tr/offline` and `/en/offline` and every file they need are cached at install.
  - **Not stored in v1:** cover photos and map tiles (other hosts; offline the photo is missing and the map has no tiles) and anything under `/admin` or `/api`. Photos could be added later the same way as audio, if the image host answers CORS.
  - The offline fallback is shown at the address the visitor asked for (no redirect), so a reload retries that address; checked in Chromium that it hydrates without errors.
  - Each deploy adds a few files to the stored static set until the next refresh prunes them; the refresh needs one online page view.
  - Codex is asked (in the PR) for an airplane-mode e2e test; `tests/e2e/` is theirs.

## ADR-023 — Files read at runtime are traced explicitly (`outputFileTracingIncludes`)
- **Status:** accepted (2026-12-09). Applies to the QR print sheet (T22 prep); builds on ADR-021 (Vercel build).
- **Context:** `GET /api/admin/qr/sheet` embeds `src/features/qr/fonts/NotoSans-Regular.ttf` in the PDF. `sheet.ts` reads it with `readFile(join(process.cwd(), "..."))`. Next.js decides which files go into a Vercel function by tracing the code. Checked on 2026-12-09 (Next 16, Turbopack): the tracer currently follows `join(process.cwd(), "<string literal>")` and lists the font even without any config. But that is a heuristic: a refactor to a computed path, or a tracer change, would drop the font and the PDF would fail only on Vercel.
- **Decision:** `next.config.ts` lists the font under `outputFileTracingIncludes["/api/admin/qr/sheet"]`. A unit test (`next.config.test.ts`) checks that every listed file exists, so a rename fails CI. Rule for later work: any route that reads a repo file at runtime gets its own include entry, kept as narrow as possible. *Why this and not moving the font into an import:* `sheet.ts` belongs to Codex, and the config is the documented, owner-side fix. The include is a cheap guarantee, not a fix for a currently broken build.
- **Verification:** after `npm run build`, `.next/server/app/api/admin/qr/sheet/route.js.nft.json` must name the font (see `docs/deploy.md`).
- **Consequences:** the function bundle grows by the font size; a new runtime-read file needs a config entry or it fails only on Vercel.

## ADR-024 — Translation: `reasoning_effort: "low"` for reasoning models and a 120 s configurable time limit
- **Status:** accepted (2026-12-09). Builds on ADR-018 (translation) and ADR-021 (300 s admin pages).
- **Context:** in production a ~320-word TR→EN translation timed out twice at the fixed 60 s limit. The default model `gpt-5-mini` is a reasoning model, and at its default effort it spends most of the time thinking, not translating.
- **Decision:** (1) models whose name starts with `gpt-5`…`gpt-9` or `o<digit>` (not `*-chat*`) get `reasoning_effort: "low"`; every other model gets no such field, because non-reasoning models can reject it. `"low"` rather than `"minimal"`: `minimal` is not accepted by gpt-5.1 and later, `low` is accepted by the whole family. (2) The time limit is 120 s, set by `TRANSLATION_TIMEOUT_MS` (empty = 120000, capped at 280000 so it always stays under the 300 s page limit). One admin action makes one provider call, and the "two attempts" seen in production were two separate actions, each with its own 300 s, so the limit is per call, not a sum.
- **Verification note:** OpenAI's reasoning guide says effort values are model-dependent and does not list them per model, and nothing there says an effort value conflicts with strict `json_schema` output (the `gpt-5-mini` page lists structured outputs as supported). This was not tested against the live API; check one real translation after deploy.
- **Consequences:** quality at `low` effort for plain translation is expected to be fine but is unmeasured; raise it by changing `reasoningEffortFor` if translations look weak.

## ADR-025 — TR→EN output guard: a translation that is still Turkish is refused
- **Status:** accepted (2026-12-09). Builds on ADR-018 (translation, published without review) and ADR-024 (`reasoning_effort: "low"`).
- **Context:** in production the English text of Ulu Camii went live with a fully Turkish body and an untranslated phrase in the summary. `parseOutput` only checked that fields were non-empty, so a model answer that echoed the source passed. With effort `low` (ADR-024) such echoes are more likely.
- **Decision:** `src/lib/translation/language-guard.ts` runs inside the OpenAI translator, only when the target is `en`, and throws `BAD_OUTPUT` ("Çeviri İngilizce değil; yayınlanmadı.") when, for body or summary: (a) the text equals the source after whitespace normalisation (sources of at least 3 words); (b) Turkish function words (`ve`, `bir`, `bu`, `ile`, `için`, `da`, `de`, …) are ≥ 8 % of the words (texts of ≥ 4 words); (c) body or summary of ≥ 60 letters has ≥ 4 % of ç ğ ı ş ö ü / Ç Ğ İ Ş Ö Ü among its letters. Turkish prose measures about 15 %+ function words and 10 % special letters; the tests show an English paragraph with Kutbeddin İlgazi, Hüsameddin, Cihangiroğlu, Şar Mahallesi, medrese and mihrab passing. The error is thrown by `translate`, so `sync.ts` takes its existing failed path: nothing is written to `PlaceTranslation`, nothing is published, the admin sees the message and can retry. The prompt gets rule 8: every field entirely in the target language, only proper names and rule-4 terms stay, returning the source is forbidden.
- **Why a heuristic and not a language-detection library:** no new dependency, no model download, deterministic and testable; the failure it targets (an unchanged or mostly Turkish answer) is far from the thresholds. *Limits:* a mixed answer with few Turkish words can pass, and the check does not look at `title` or `period`. The "Machine-translated" label stays, and the admin can still review the English text.
- **Consequences:** other target languages are not checked until they have their own rule; a very short Turkish-only summary without function words is not caught.

- **Amendment (T29, 2026-12-10): title and period are translated and checked too.**
  - *Context:* in production the English pages kept the Turkish title ("Kasımiye Medresesi") and period ("Artuklu ve Akkoyunlu dönemi, 15. yüzyılın ikinci yarısında tamamlandı"). Prompt rule 3 ("do not change names, dates, numbers") made the model leave both fields alone, and the guard looked only at body, summary and alt texts.
  - *Prompt:* rule 3 now names its two exceptions, and new rules 10 and 11 define them. Title: the proper name stays, the Turkish type word becomes English (Medresesi → Madrasa, Camii → Mosque, Kilisesi → Church, Müzesi → Museum, Konağı → Mansion, Hamamı → Bath, Kervansarayı → Caravanserai, Kalesi → Castle, Manastırı → Monastery); an established English name may be used with the original in brackets ("Great Mosque of Mardin (Ulu Camii)"), bracketed names are kept. Period: numbers, years and dynasty names stay, the phrase around them is translated.
  - *Guard:* short texts get a word-list rule, not the ratios used for prose. A title is refused when a Turkish type word (`medresesi`, `camii`, `cami`, `camisi`, `kilisesi`, `müzesi`, `hamamı`, …) stands outside brackets; a period is refused when it holds a Turkish word of a fixed list (`yüzyıl…`, `dönemi`, `yılında`, `ikinci`, `yarısı`, `ve`, `ile`, …). Text in brackets is ignored, so "Great Mosque of Mardin (Ulu Camii)" passes while "Kasımiye Medresesi" and "Ulu Camii" fail. *Why exact forms:* the bare terms `medrese`, `han`, `kümbet` are legal English (prompt rule 4), and a ratio rule would reject correct titles full of proper names.
  - *Limits:* a Turkish type word that is not on the list (for example `Kümbeti` of a new kind of building) passes until it is added; a title with a Turkish name but no type word cannot be judged. A refused answer takes the existing failed path, so the old English text stays online until a retry succeeds.
  - *Existing translations:* the hash is unchanged (it covers the Turkish source), so nothing is retranslated by itself. "Çeviriyi yeniden dene" runs with `force: true`, which also works on a published translation (it overwrites the English row in place), so the human presses it once per place.

## ADR-026 — T26: cover photos — one storage code for audio and photos, server-side resize and EXIF removal, alt text as a translated field
- **Status:** accepted (2026-12-10). Builds on ADR-019 (audio upload and storage), ADR-022 (offline) and ADR-025 (translation output guard).
- **Context:** `Place.coverImageUrl` and the card / hero that show it existed, but the admin had no way to set it, there was no alt text and no photo credit. A photo that goes on a public page needs: a safe upload, no hidden location data, a credit line, and alt text in both languages.
- **Decision:**
  1. **Data.** `Place.coverImageCredit` (required with a photo) and `Place.coverImageSourceUrl` (optional, https only) are language-neutral. `PlaceTranslation.coverImageAlt` is per language: the Turkish one is typed by the admin, the English one is a field of the machine translation like `summary` (type, prompt, strict JSON schema, language guard, hash, sync). All three columns are nullable, so the migration changes no existing row.
  2. **Hash.** `hashCanonicalText` adds the alt text to the hashed fields only when there is one. Places without a photo keep the exact hash they had before, so no existing English translation becomes stale; a place that gets a photo, or a changed alt text, is translated again.
  3. **One storage implementation.** `src/lib/storage/core.ts` holds the local-folder / Vercel Blob / unconfigured logic, parameterised by a `FileSpec` (folder, extension, URL prefix). `src/lib/tts/storage.ts` and `src/lib/images/storage.ts` are thin wrappers, so audio behaviour and its tests did not change. Photos go to `covers/*.webp` in the same Blob store with a random suffix (a replaced photo gets a new URL, because the CDN caches URLs for a long time); in development to `.local-covers/` served by `/api/cover-local/` (404 whenever Blob is configured or on Vercel).
  4. **Upload checks** (`src/lib/images/validate.ts`): at most 4 MB (the 4.5 MB Vercel request limit, same reasoning as audio), not empty, claimed type or extension is JPEG / PNG / WebP, and the **first bytes must match** that format, so a renamed file is refused. Turkish messages.
  5. **Processing** (`src/lib/images/process.ts`, `sharp`, already a dependency of Next.js): apply the EXIF orientation, resize to at most 1600 px wide (never enlarge), encode WebP quality 80. `sharp` writes no EXIF / GPS / ICC / XMP unless told to, and a test proves a JPEG with GPS comes out without any. Input is limited to 40 megapixels against decompression bombs. Photos are therefore always `unoptimized` in `next/image`: the file is already web-sized, no `images.remotePatterns` entry is needed, and the page refers to the exact Blob URL that "save offline" caches.
  6. **Order of work** (`src/server/covers/cover.ts`, same as audio): validate and process, store the new file, update `Place` and the Turkish alt text in one Serializable transaction, delete the old file only afterwards; if the transaction fails the new file is deleted again. When the Turkish alt text changes, the other languages' alt text is cleared in the same transaction, so an English description of the old photo is never shown next to a new one, and the translation sync then fills it in. Removing the photo clears the URL, credit, link and every alt text.
  7. **Site.** `PlaceCard` and `PlaceHero` show the photo with its alt text (the building's title when there is none, e.g. English before the translation ran) and the credit in small text under it; the credit is a link only on the place page and only for an `https:` source URL (a card is already a link). Without a photo the arch placeholder stays.
  8. **Offline.** The manifest lists the cover only when it is a `covers/*.webp` file of our Blob store; "save offline" stores it in the saved cache (a failing photo does not fail the save, the page works without it), reference-counted like audio because the Turkish and English saves of one place share it. The worker answers photo requests from the saved copy and otherwise from the network; it never stores a photo by itself, and `/admin` and `/api` stay bypassed. The manifest `version` is a hash of the whole public DTO, so a new photo, alt text or credit makes saved copies refresh with no extra code.
- **Why the TR alt text is part of the Turkish row and not a separate table:** it is text that gets translated and published together with the rest, and the sync, hash and "stale" logic already work per `PlaceTranslation` row.
- **Not done:** alt text of a hand-edited (HUMAN) English row has no editor and stays empty (the title is the fallback); one photo per place; no crop tool (the card crops with `object-cover`); photo credits are not listed on the About page yet (Antigravity's page, suggestion in the PR).
- **Consequences:** a changed Turkish alt text costs one translation call; `sharp` must run on Vercel (it does for Next.js image optimisation, but this is the first use in our own server code, so one upload on the preview deploy is the check).

## ADR-027 — T27: a photo gallery per place (`PlaceImage`), import from Wikimedia Commons
- **Status:** accepted (2026-12-10). Builds on ADR-026 (cover photo), ADR-022 (offline), ADR-018 / ADR-025 (translation).
- **Context:** one cover photo is not enough: a visitor who does not recognise the building from photo 1 should be able to swipe to photos 2 and 3. And typing credits by hand for photos from Wikimedia Commons is slow and error-prone.
- **Decision:**
  1. **Data.** New table `PlaceImage` (`placeId`, `position`, `url`, `width`, `height`, `credit`, `sourceUrl`); position 0 is the cover. Alt text is per photo and per language in `PlaceImageAlt` (`imageId`, `locale`, `text`, unique per pair). *Why a separate alt table and not columns:* English alt texts are keyed by the photo's id, so reordering or removing a photo never attaches a description to the wrong picture. At most 5 photos (checked in the service and again inside the Serializable transaction). The migration copies every existing cover (and its alt texts in all languages) to position 0 with generated ids (`mig…`); a real-Postgres test (`migration.test.ts`, needs `MIGRATION_TEST_DATABASE_URL`, rolled back) checks that.
  2. **Old columns.** `Place.coverImageUrl / coverImageCredit / coverImageSourceUrl` and `PlaceTranslation.coverImageAlt` are **no longer read or written**, but are not dropped in this migration (a rollback of the code must still find the data). **They are to be dropped in a later cleanup migration.** The public DTO still exposes `coverImage*` fields, now derived from the first photo, so existing callers keep working, plus `images[]`.
  3. **Translation.** The text sent to the translator gains `extraImageAlts` (alt texts of photos 2…n, in order) beside `coverImageAlt` (photo 1). Output is checked by the same language guard (every alt text must not be unchanged Turkish or Turkish-looking). The hash includes alt data only when a place has photos with alt text, so places without photos (and with only legacy data) keep their hash and no English text becomes stale. A photo whose Turkish alt text changes loses its other-language alt text in the same transaction; moving or removing a photo triggers a new translation run because the alt list order is part of the translated text.
  4. **Admin.** Add (file upload through the ADR-026 pipeline, or a Commons link), edit alt text / credit / link, move up / down, remove (the row first, then the file in Blob). All actions begin with `requireAdmin()`. Alt text and credit are required.
  5. **Commons import** (`src/lib/images/commons.ts`). The admin pastes a file-page link; the server builds its own requests: the Commons API (`imageinfo` + `extmetadata`, `iiurlwidth=1600`) on `commons.wikimedia.org`, then the picture on `thumb.wikimedia.org` (the API's `thumburl`, where Wikimedia now serves resized copies) or `upload.wikimedia.org` (the original). Amended 2026-12-10: the first live import failed because `thumburl` points to `thumb.wikimedia.org`; that exact host is now allowed, nothing else. *SSRF:* the pasted host must equal `commons.wikimedia.org` exactly over https (no port, no credentials, no IP, no look-alike hosts); redirects are never followed (`redirect: "manual"`, a redirect is a refusal); the picture URL comes from the API answer and is checked again against those two exact hosts (a refusal logs only the domain, server-side); 15 s timeout; the body is read as a stream and cut off at 4 MB. The downloaded bytes then pass the same type + signature checks and `sharp` as an upload. *Licences:* CC0, public domain, CC BY and CC BY-SA are accepted; NC and ND, "all rights reserved" and anything unknown are refused with Turkish messages. BY and BY-SA need a named author. The author (HTML in `Artist`) is reduced to plain text (tags and entities removed). Credit: `Foto: <author>, <licence>, Wikimedia Commons`; the file page is the source link. Requests carry a descriptive `User-Agent` (`MardinAudioGuide/1.0 (photo import)`), as Wikimedia asks automated clients to do, with no personal data. Nothing is hot-linked: the photo is copied to our own storage.
  6. **Site.** `PhotoGallery` (client component): CSS scroll-snap, no autoplay, previous / next buttons and a "2 / 3" counter (live region) for keyboard and screen-reader users, dots, the credit of the photo that is showing. One fixed frame with `object-fit: cover`. First photo eager (priority), the rest lazy. With 0 or 1 photo the old markup is used unchanged. In a card the whole card cannot be one link any more (the gallery contains buttons); the title link is stretched over the card and the gallery sits above it, so swiping scrolls and tapping a photo opens the page. The map list keeps small cards with the first photo only.
  7. **Offline.** The manifest lists every photo that is a `covers/*.webp` file of our Blob store (`imageUrls`); "save offline" stores them all, reference-counted. Records saved under ADR-026 (`coverUrl`) are still understood when refreshed or removed.
- **Alternatives rejected:** a JSON column on `Place` (no foreign keys, alt translation harder); one shared alt text (the English text would not match after reordering); fetching Commons pictures directly in the browser (licence data would be trusted from the client); following Commons redirects (they are the usual SSRF bypass).
- **Consequences:** more photos per place mean more translated text (one extra string per photo); the cleanup migration that drops the old columns is still to be written; a Commons licence label is read from Commons' own metadata and can be wrong on Commons, so the docs ask the admin to glance at the page.

## ADR-028 — T30: bulk audio generation, dropping the single-cover columns
- **Status:** accepted (2026-12-11). Builds on ADR-019 / ADR-020 (audio), ADR-021 (300 s limit), ADR-027 (photos).
- **Context:** five places are published and none has audio. Voicing 10 places × 2 languages one by one in the review screen is slow, and the first real provider run costs money, so the owner wants to see an estimate and a confirmation first. ADR-027 also promised to drop the old single-cover columns.
- **Decision:**
  1. **`/admin/audio`, one request per place and language.** The page lists PUBLISHED texts with no audio; the browser walks through them in order, calling a server action that voices exactly one text (`generateBulkAudioAction`). *Why:* every call stays far below the 300 s limit even with a slow provider, progress and errors are per item, and one failure (or a dropped connection) cannot stop or lose the rest. A failed item can be retried alone; "stop" ends the run after the current call. Closing the tab also stops it, which is safe: finished items are saved, the page lists what is still missing.
  2. **Never overwrite.** `generateAudio` has three modes: `auto` (the single-place button, unchanged), `missing` (bulk: only a PUBLISHED text with no audio at all; existing audio, even out of date, is left alone with zero provider calls, and the save step re-checks inside the Serializable transaction that nobody added audio meanwhile) and `regenerate` (a separate list, items ticked one by one, its own confirmation; the old file is deleted after the new one is saved). Drafts are refused by the server in both bulk modes. *Why:* the UI is not trusted (AGENTS.md §8), and a double click or a second admin tab must not pay twice.
  3. **Price is a setting, not code:** `TTS_PRICE_PER_1K_CHARS_USD` (optional). Estimate = characters of the spoken script / 1000 × price; the mock provider shows "no charge"; with no price the page shows only the character count and says so. *Why:* providers change prices and the provider is still the owner's decision (T15c); a number baked into the code would go stale silently. OpenAI bills audio by tokens, so any per-character figure is an approximation; the page says the real amount is on the provider's invoice.
  4. **No provider, no generation.** When `ttsProviderInfo().canGenerate` is false the page says "Ses sağlayıcısı ayarlı değil", shows the provider's reason and the Vercel steps (names of the variables only, never a key), and the buttons are disabled; the action also refuses on the server.
  5. **The four legacy cover columns are dropped** (`Place.coverImageUrl / coverImageCredit / coverImageSourceUrl`, `PlaceTranslation.coverImageAlt`) by migration `20261211100000_drop_legacy_cover_columns`. Checked first: nothing in `src/`, `scripts/`, `prisma/seed`, `data/` or `tests/` reads or writes them (the T27 migration test creates its own tables). The migration has **no data guard** on purpose: a guard that raises would stop the production build over a place whose photos an admin later removed. The data was copied by the T27 migration.
  6. **`coverImageAlt` in the translation code stays** (`TranslatableText`, `hashCanonicalText`, the language guard, the prompt). It is not a remnant of the column: it is the in-memory name for "alt text of photo 1", filled from `PlaceImageAlt` by `imageFields()`. Renaming it would change the hash layout and mark every translation of a place with photos stale (and cost a re-translation per place). A test pins the exact hash layout for places with one and several photos; `sourceTextHash` values in the database are not touched by the migration.
- **Alternatives rejected:** one request for the whole batch (hits 300 s, loses everything on one failure); a background queue (a new moving part for ten places; ADR-020 already names it as the next step if limits are hit); a price table in code; letting "missing" also refresh out-of-date audio (that is paid work the owner did not ask for in that click).
- **Consequences:** the production deploy after merge runs the drop migration (irreversible: restoring the columns needs a Neon backup/branch restore); the owner sets `TTS_PROVIDER`, `TTS_API_KEY` and optionally the price in Vercel and redeploys; a text that changes later gets stale audio that the owner re-voices from the "yeniden üret" list or the place screen.

## ADR-029 — T33: Google Street View on the place page (Maps Embed API), loaded only on request
- **Status:** accepted (2026-12-14), amended the same day by T33b (item 10: a keyless Google Maps link is the default, the Embed iframe an optional upgrade) and T33c (item 11: Android opens the Google Maps app directly via a `google.streetview:` intent). Builds on ADR-017 (admin), ADR-022 (offline), ADR-027 (photos).
- **Context:** visitors want to see a building's street. The Maps Embed API `streetview` mode is free and unlimited and needs only an API key, but Google's terms say the imagery stays on Google's servers: it is shown in an iframe, never downloaded, stored or used offline. The page must stay fast (Lighthouse, T20) and private (Google's frame may set cookies) for a visitor who never asks for it.
- **Decision:**
  1. **Data.** Six optional columns on `Place`: `streetViewPanoId`, `streetViewLatitude`, `streetViewLongitude` (`Decimal(9,6)`, like the building's own coordinates), `streetViewHeading`, `streetViewPitch`, `streetViewFov` (`Float`). All six empty = no Street View. The camera position is **not** the building's `latitude / longitude`: the camera stands in the street, the building is not where the view should start. `pitch` is stored the way the Embed API wants it (-90 down … 90 up), not as the `t` of a Google link. The migration only adds empty columns (no backfill, safe on production). *Why columns and not a table:* at most one point per place, read together with the place on every page view.
  2. **The link reader is a pure function** (`src/lib/street-view/parse.ts`). It reads the long link (`/@lat,lng,3a,<fov>y,<heading>h,<tilt>t/data=…!1s<panoId>…`, also `/maps/place/<name>/@…`, country domains, tracking parameters, percent-encoded `!`) and the documented Maps URLs form (`map_action=pano`). The link's tilt is measured from the panorama's south pole (the Street View Tiles API: "from the south pole of the panorama to the horizon", range 0..180): 0 is straight down, 90 the horizon, 180 straight up; the Embed pitch counts from the horizon (-90 down … 0 … +90 up). Same direction, shifted by 90, so `pitch = tilt - 90` (`110t` = pitch +20, looking up; `70t` = pitch -20, looking down). *Amended 2026-12-14 on review of PR #45:* the first version had the sign reversed (`90 - tilt`), which made a view of a tall façade look at the ground. The panorama id is the first `!1s…` that really looks like one (a place id is `0x…:0x…`). Out-of-range angles are clamped, a heading is wrapped to 0..360, an out-of-range coordinate means "not a point". **Shortened links (`maps.app.goo.gl`, `goo.gl`) are refused with a Turkish message that asks for the long link; the server never opens a pasted link.** *Why:* opening it would make the server fetch an address a stranger chose (SSRF) and tell Google about it; the admin has the long link one browser click away.
  3. **Admin** (`StreetViewPanel`, a section of the place edit screen, own Server Actions that begin with `requireAdmin()`). Paste the link, the six fields fill (all six are replaced, so an older value does not stay behind), every field can be corrected, "Alanları temizle" and "Street View'ı kaldır" exist, and a preview iframe shows the result on request (and right after a link is read) before anything is saved. The browser's reading is a convenience: `parseStreetViewForm` validates again on the server (ranges of the Embed API, pano-id alphabet `[A-Za-z0-9_-]{10,200}` so an id can never add parameters, "an id or both coordinates", angles alone refused, an all-empty save refused with a pointer to "Kaldır" so an empty click cannot wipe data). *Why separate from `updatePlace`:* it is not text and not history. It does not touch the status, the reviewer stamp, the sources or the translations, and it is allowed on a published place; the cache tag of the place is invalidated so the button appears at once.
  4. **Site.** `StreetViewSection` (server component) renders **nothing** without a usable point (and, with a point but no key, the keyless link of item 10). With a point and a key: a closed button "Sokak görünümü / Street view" with the note "Görüntü Google Street View'dan yüklenecek." The iframe does not exist in the page until the button is pressed (so there is no request to Google, no cookie, no layout or script cost before that). Open: the iframe with a `title` naming the place, `referrerpolicy="strict-origin-when-cross-origin"` (Google's advice, so the key's referrer restriction works) and `allowfullscreen`; offline (`navigator.onLine`, live) the frame is replaced by "Sokak görünümü için internet gerekiyor." The same button closes it again (`aria-expanded`, `aria-controls`); Escape closes it and returns focus to the button. Texts are in `src/features/street-view/copy.ts` (TR/EN). The state is a pure reducer and the view is a pure component, so every rule is tested without a browser.
  5. **Embed address:** `https://www.google.com/maps/embed/v1/streetview?key=…`, then `&pano=…` when there is a panorama id **and** `&location=lat,lng` when there are coordinates, then `&heading`, `&pitch`, `&fov` for each that is set. *Why both (changed 2026-12-14 on review of PR #45; the first version sent `location` only when there was no id):* Google does not promise that a panorama id stays valid and says not to rely on one beyond a user session (the owner's review note, citing Google's Street View documentation; not re-read for this ADR), so an id saved today can stop resolving. The Embed API uses `location` only when it cannot find the `pano` ("The `location` is only used if the API cannot find the panorama ID"), so sending both costs nothing while the id works and still shows the street when it does not. A pasted link always carries both, so both are stored. A point with only an id, or only coordinates, sends just that one. An id that fails the safe-character check is never sent (the coordinates are used, or nothing).
  6. **Key.** `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY`, optional everywhere, read in `src/lib/street-view/embed.ts`. An Embed key reaches the browser by design; its protection is the HTTP-referrer restriction and the "Maps Embed API only" API restriction set in Google Cloud (steps in the T33 PR and `docs/deploy.md`), not secrecy. It is baked in at build time. The address (with the key) is in the page's data, as a property of the client component, from the first byte; no request is made for it. No key = no in-page view and no error: the keyless link of item 10 is shown instead.
  7. **Offline.** The service worker never handles a Google address: `classifyRequest` already returns `bypass` for every cross-origin request except our own Blob audio and photos, and a test now pins this for the embed address, its tiles, scripts and photos in every request mode. "Save offline" collects only `/_next/static/…` files from a page, so the embed address in the page data is never downloaded (also a test). Street View is **not** part of the offline fingerprint (`manifestVersion` leaves `streetView` out): it is never saved, so changing it must not make saved places "out of date", and every fingerprint from before T33 stays the same (a test pins that), so no visitor's saved places are re-downloaded because of this feature.
  8. **CSP.** The site has no Content-Security-Policy today (checked: `next.config.ts`, `src/proxy.ts`, `vercel.json`), so nothing was added. If one is introduced, `frame-src` must allow `https://www.google.com` and nothing else.
  9. **DTO.** `PlaceSummaryDTO.streetView?: PlaceStreetViewDTO | null` (the same six values; `null` unless they can show something), so the 3D explore page (T34) can use it. `toSummary` always sets it.
  10. **Amendment (T33b, 2026-12-14): the default is a plain Google Maps link; the Embed iframe is an optional upgrade.** *Why:* creating the Embed key needs a Google Cloud project with a billing account and an up-front payment (the owner's finding the day T33 merged, about 1,500 TL), which is not wanted for now, so the key is not set and items 4 to 6 alone would show visitors nothing. Maps URLs need no key, no Cloud project and no billing account (Google's page: "You don't need a Google API key, a Google Cloud console project, or a Cloud Billing account to construct or open links with Maps URLs"); on a phone such a link opens the Google Maps app when it is installed, otherwise the browser. *How:* `buildStreetViewMapsUrl(point)` (`src/lib/street-view/maps-url.ts`, a pure function) builds `https://www.google.com/maps/@?api=1&map_action=pano`, then `&pano=` when there is an id **and** `&viewpoint=lat,lng` when there are coordinates (both, as in item 5: Google's page says the `pano` takes precedence and the viewpoint is used only if the id is not found), then `&heading`, `&pitch`, `&fov`, each held to the Maps URLs range (heading -180..360, pitch -90..90, fov 10..100). It is the form `parse.ts` already reads (`map_action=pano`), and a round-trip test shows link to point to link comes back unchanged. `StreetViewSection` now chooses: **point and key** -> the in-page button and iframe of item 4, unchanged; **point, no key** -> a real `<a target="_blank" rel="noopener noreferrer">` in the `mapLink` button style (arrow icon = "leaves the site", hidden text "(yeni sekmede açılır)" / "(opens in a new tab)"), labelled "Google Haritalar'da sokak görünümü" / "Street view in Google Maps"; **no usable point** -> nothing. Offline, the link is replaced by the same "needs internet" message as the iframe. The page itself still makes no request to Google and sets no Google cookie: the visitor's own click is the only thing that leaves the site, and the service worker never handles that cross-origin navigation (tested). *Admin:* without a key the iframe preview cannot run, so "Google Haritalar'da önizle" opens the fields' current values (before saving) in Google Maps; with a key the iframe preview stays as it was. Setting the key later switches every place page to the in-page view with no other change (it is read at build time: redeploy). *Alternative rejected:* keeping the button hidden until a key exists (the admin's Street View work would be invisible and visitors would get nothing). *Consequences:* a visitor who follows the link is on Google's site or app, under Google's own privacy rules, and does not see the view inside our page; we cannot show the loading state or the "offline" message for the Google page itself (only for our link).
  11. **Amendment (T33c, 2026-12-14): on Android, open Street View in the Google Maps app via Chrome's `intent:` URI.** *Why:* tested on a real Android phone (Chrome / Brave), the T33b `https://www.google.com/maps/@?api=1&map_action=pano&…` link stayed inside the mobile browser, and Google Maps' mobile web interface does not render Street View — only a map and "Get directions". *How:* `buildStreetViewAndroidIntentUrl(point)` (`src/lib/street-view/android-intent.ts`, pure function) builds `intent:<data>#Intent;scheme=google.streetview;package=com.google.android.apps.maps;S.browser_fallback_url=<percent-encoded Maps URL>;end`, where `<data>` holds `panoid=…`, `cbll=lat,lng`, and (when any angle is set) `cbp=0,bearing,0,zoom,tilt` per Google's Maps Intents for Android docs. *Why `intent:<data>` without `//`:* AOSP `Intent.parseUriInternal` strips the 7-character `"intent:"` prefix and prepends `scheme + ":"`; `intent:panoid=…` reconstructs the documented opaque `google.streetview:panoid=…` URI, whereas `intent://panoid=…` would reconstruct `google.streetview://panoid=…`. *Angle conversions:* `bearing` wraps `heading` into `0..360`; `tilt = -pitch` because Android's `cbp` `tilt` counts `-90` straight up, `0` horizon, `+90` straight down (opposite sign of Embed/Maps URLs `pitch`, verified against the doc's Giza Pyramids example `cbp=0,30,0,0,-15`); `zoom = max(0, log2(90 / fov))` because the Android Intents doc states default zoom `0`, zoom `1` = double magnification, clamped `>= 0` (the base FOV of `zoom = 0` is not stated in that doc and is inferred from the `90°` default of Maps URLs / Embed API). *Client-only selection:* `StreetViewMapsLink` renders the regular Maps URL during SSR and initial hydration so cached pages stay identical for every device, then switches to the `intent:` href via `useSyncExternalStore` on `navigator.userAgent` (`\bAndroid\b`) after hydration, keeping a real `<a>`, dropping `target="_blank"` on Android to avoid blank-tab glitches, and switching the screen-reader hint to "(Google Haritalar uygulamasında açılır)" / "(opens in the Google Maps app)". Non-Android devices and the keyed Embed iframe are unchanged. *Consequences:* if Google Maps is not installed, Chrome/Brave follow `S.browser_fallback_url` to the regular Maps URL; actual app handoff and camera framing (`zoom`, `panoid` fallback to `cbll`) cannot be proven in desktop emulation and must be smoke-tested on a real Android device in Chrome and Brave.
- **Alternatives rejected:** the Street View **Static** API or saving images (billed, and the terms forbid keeping the imagery); the Maps JavaScript API (a large script on every place page, billed); an iframe present from the start with `loading="lazy"` (the browser still contacts Google when it comes near the viewport, and not every visitor asked); opening short links on the server (SSRF, privacy); an `iframe sandbox` (could not be tested without a key, and the frame is Google's own page); one shared "location" with the building's coordinates (the camera is in the street).
- **Consequences:** the Google Maps URL format is Google's to change, so the reader may need an update (the admin can always type the fields by hand, and the tests list the shapes it knows); a panorama id can be retired by Google, then the frame falls back to the imagery nearest to the saved coordinates (which may be a different spot or date than the id showed, so the admin looks at the preview when saving); the iframe may set Google cookies once a visitor presses the button, so the privacy text of the About page should say so (suggested sentence in the PR; the About page is not changed here); a Playwright test of the button belongs in `tests/e2e` (Codex), the unit tests cover every rule; for a visitor who does not press the button the page makes no new request and gains one small client component (not measured with Lighthouse in this task; the owner re-runs T20 on the preview before merging).
