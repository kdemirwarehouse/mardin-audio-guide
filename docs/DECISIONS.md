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
  The provider is chosen in T15 by comparing Turkish voice quality.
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
