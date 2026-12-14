# Deploying to Vercel (T21) — steps for the human

This is the checklist for **Cabir** (task `T21`). Agents never touch the Vercel, Neon or Blob dashboards or CLIs
(`AGENTS.md` §4); everything below is done by hand. The repo side is already prepared (ADR-021):

- a Vercel *Production* build runs `prisma migrate deploy` and **fails if `DIRECT_URL` is missing**; local and CI builds skip the step and pass;
- a Vercel *Preview* build migrates only if `DIRECT_URL` is set on Preview **and** it is the same database as `DATABASE_URL` (never the production host, see "Preview migrations" below); without `DIRECT_URL` it skips and passes;
- `vercel.json` pins functions to `fra1` (Frankfurt, next to Neon and Blob);
- the slow admin pages allow up to 300 s (`maxDuration`);
- `npm run check:env` lists which keys are present or missing, without printing values.

Never paste a secret into a PR, issue, chat or commit. Dashboard wording changes now and then, so treat button names
below as approximate.

## 0. Before you start

- [ ] `main` is green in CI and contains this PR (T21-prep).
- [ ] You decided whether Production generates speech automatically (`TTS_PROVIDER=openai`) or audio is uploaded by hand (leave empty). That is task T15c; empty is a safe start.
- [ ] You know the production domain (the `*.vercel.app` one is fine for now). The steps use `<prod-domain>` for it.

## 1. Vercel project

1. Vercel → **Add New → Project** → import `kdemirwarehouse/mardin-audio-guide`. Keep the Next.js defaults (the build command is the `build` script of `package.json`; do **not** override it in the dashboard).
2. Production branch = `main`. Preview deployments for pull requests are on by default.
3. **Settings → Functions**: keep **Fluid compute** on (the default for new projects). Function Regions come from `vercel.json` (`fra1`); no dashboard change is needed. A Hobby plan allows one region, which is what we use.
4. **Settings → Environment Variables**: make sure **Automatically expose System Environment Variables** is ticked. The build needs `VERCEL` and `VERCEL_ENV` (they decide whether migrations run and whether the build is a production build).

## 2. Neon (database)

1. Vercel → **Storage / Marketplace → Neon** → connect the existing `mardin-audio-guide` Neon project.
2. For **Production** choose the Neon branch `main` (the `dev` branch stays for local work). It is empty on purpose: the first production build creates all tables with `prisma migrate deploy`.
3. Enable the preview option ("branch per preview deployment" / "Create database branch for deployment") for **Preview**, so a PR never touches production data.
4. The integration sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`. It does **not** set `DIRECT_URL`, which the build looks for. Add it yourself, **for Production only**: Settings → Environment Variables → `DIRECT_URL` = the unpooled string of the Neon `main` branch (same value as `DATABASE_URL_UNPOOLED` for Production), environment **Production** only.
   *Why Production only:* on Preview the value would be one fixed branch, and a PR's migration could end up in the wrong database. The build skips migrations everywhere but Production (ADR-021).

## 3. Vercel Blob (audio files)

1. Storage → the store from H2 (`mardin-audio-guide-blob`) → **Connect Project** → this project.
2. Tick the option that adds a **read-write token** (`BLOB_READ_WRITE_TOKEN`); the app uses that variable. Connect it to **Production only**.
   *Why:* a preview deployment must not write to or delete from the live audio store. Previews then say "audio cannot be saved", which is fine.
3. The store must allow **public** access (visitors stream the MP3 files directly).

## 4. GitHub OAuth app (production login)

1. GitHub → Settings → Developer settings → **OAuth Apps → New OAuth App**. Name it e.g. `Mardin Audio Guide (production)`.
2. Homepage URL `https://<prod-domain>`; callback URL `https://<prod-domain>/api/auth/callback/github`.
3. Copy the client id and generate a client secret; they become `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` for Production. Do not reuse the local development app.
4. Preview URLs change with every deployment, so the admin login is **not** expected to work on previews. Test the admin on production or locally.

## 5. Environment variables

Add these in Vercel → Settings → Environment Variables. "—" means do not add it for that environment.
Source of truth: `src/lib/deploy/env-keys.ts`; every key is also explained in `.env.example`.

| Key | Production | Preview | Where the value comes from |
|---|---|---|---|
| `DATABASE_URL` | required | required | Neon integration (step 2) |
| `DIRECT_URL` | required | optional | Neon `main`, unpooled (step 2.4); on Preview only with step 6b |
| `PRODUCTION_DB_HOST` | **—** | optional | host of Neon `main` (step 6b) |
| `BLOB_READ_WRITE_TOKEN` | required | **—** | Blob connection (step 3) |
| `AUTH_SECRET` | required | optional | `npx auth secret` or `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`; a new value, not the local one |
| `AUTH_GITHUB_ID` | required | optional | OAuth app (step 4) |
| `AUTH_GITHUB_SECRET` | required | optional | OAuth app (step 4) |
| `ADMIN_EMAILS` | required | optional | comma-separated *verified* GitHub emails |
| `TRANSLATION_API_KEY` | required | optional | OpenAI key. Empty in production = no translation at all |
| `TRANSLATION_MODEL` | optional | optional | leave empty |
| `TRANSLATION_TIMEOUT_MS` | optional | optional | leave empty (120000 ms; max 280000) |
| `TTS_PROVIDER` | optional | optional | empty = upload audio by hand; `openai` = automatic (needs `TTS_API_KEY`) |
| `TTS_API_KEY` | required if `TTS_PROVIDER=openai` | same | separate OpenAI key (set a spending limit on it) |
| `TTS_MODEL`, `TTS_VOICE` | optional | optional | leave empty |
| `TTS_PRICE_PER_1K_CHARS_USD` | optional | optional | dollars per 1 000 characters, from the provider's price page; only used for the cost estimate on `/admin/audio` (empty = no estimate) |
| `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` | optional | optional | **Optional upgrade, leave it empty for now.** Empty = a place with a Street View point links to Street View in Google Maps (new tab, free: Maps URLs need no key, no Google Cloud project and no billing, T33b). With a Google Maps **Embed API** key the view opens inside the place page instead (T33, ADR-029); creating the key needs a Google Cloud billing account (the owner found it needs an up-front payment, so it is postponed). Public by design: restrict it by HTTP referrer and to the Maps Embed API only. Baked in at build time: change it, then redeploy |
| `NEXT_PUBLIC_SITE_URL` | required | required | `https://<prod-domain>` for **both** (QR codes must never point at a preview). Baked in at build time: change it, then redeploy |

Preview keeps the translation and TTS keys optional because without them it falls back to the harmless mock; Production never does.
If you want to check your own `.env.local` against these rules first: `npm run check:env -- --env production` (it prints only `var` / `yok` per key, never a value).

## 6. First deploy

1. Deploy `main` (merge the T21-prep PR, or **Redeploy**). Watch the build log.
2. Expected lines, in this order:
   - `prisma migrate deploy: running (Vercel production)` followed by Prisma applying the migrations;
   - then the normal `next build` output.
   If the build stops with `prisma migrate deploy: FAILED, DIRECT_URL is required for Vercel production builds, see docs/deploy.md`, step 2.4 is missing (or the value is blank). Add `DIRECT_URL` for **Production** and redeploy. The same message is expected on the automatic deploy that Vercel starts the moment you import the project, before any variable exists: just ignore that one.
3. If the migration (or the `DIRECT_URL` check) fails, the build stops and the previous deployment keeps serving. Read the Prisma error in the log (it contains no secrets), fix it, redeploy.

## 6b. Preview migrations (only if previews share one fixed dev database)

Skip this if every preview gets its own Neon branch (step 2.3): those start from a copy of the data and need no migration.
It is for the case where previews use the fixed `dev` branch and a PR with a new migration broke the preview build (it happened in #38).

1. Vercel → Settings → Environment Variables → **Preview** only (untick Production and Development), branch: all:
   - `DATABASE_URL` = the pooled string of the Neon `dev` branch, if it is not already set that way for Preview;
   - `DIRECT_URL` = the **unpooled** string of the **same** `dev` branch (Neon console → the `dev` branch → Connection details → untick "Pooled connection");
   - `PRODUCTION_DB_HOST` = only the host of the production `main` branch, e.g. `ep-xxxx.eu-central-1.aws.neon.tech` (no `postgres://`, no password). Recommended: it is the second lock.
2. Redeploy a preview. Its log must say `prisma migrate deploy: running (Vercel preview)`.
3. The build refuses (exit 1, message `preview migration refused, …`) when `DIRECT_URL` is a different database than `DATABASE_URL`, when `DATABASE_URL` is missing, or when either host equals `PRODUCTION_DB_HOST`. Fix the variable named in the message; nothing was migrated.

## 7. Checklist after the first deploy

- [ ] `https://<prod-domain>/` redirects to `/tr`; `/en` opens; `/xx` is a 404.
- [ ] `https://<prod-domain>/p/anything` is a 404 (unknown slug) and `/sitemap.xml` loads.
- [ ] `/admin` shows the GitHub login. An allowlisted account gets in; another GitHub account gets "forbidden".
- [ ] In the admin: create a place with one source, **publish** it. The Turkish page opens, and an English page appears with the "Machine-translated" label (needs `TRANSLATION_API_KEY`).
- [ ] The site shows the new place within a minute (publishing refreshes the cache); no stale empty list.
- [ ] Review screen → audio: upload a small MP3 (or **Ses üret** if `TTS_PROVIDER=openai`). It plays on the place page. The URL is a Blob URL.
- [ ] Admin → QR: a generated QR code scans on a phone and opens `https://<prod-domain>/p/<slug>`, not a preview or localhost URL.
- [ ] Open any pull request: a **Preview** URL appears on it, its build log says `prisma migrate deploy: skipped (Vercel preview without DIRECT_URL)` (or `running (Vercel preview)` if step 6b is set up), and the preview shows a copy of the data, not the production database.
- [ ] Translation or audio generation that takes long (a long text) finishes without a timeout. If a 300 s limit is ever hit, tell the agent: the next step is a background job (ADR-020), or the Pro plan allows 800 s.

İlk production deploy 2026-12-06; kontrol listesi 2026-12-07'de geçti.

## Things to know

- **A PR that adds a migration:** its preview runs against a database branch that does *not* have the new tables (unless step 6b is set up, then the shared dev database is migrated by the preview build). Test such a PR locally with `npx prisma migrate dev`; the migration reaches production only after you merge, in that build.
- **Rolling back code** (Vercel → Deployments → Promote an older one) does *not* roll the database back. Migrations here are written to be added to, not edited.
- **Rotating a secret:** change it in Vercel, then redeploy; a leaked secret in git must be rotated, not just deleted (`AGENTS.md` §9).
- **Files a route reads at runtime** (e.g. the QR sheet font, ADR-023) must be listed in `outputFileTracingIncludes` in `next.config.ts`. After `npm run build`, check the trace: `grep -o '[^"]*NotoSans[^"]*' .next/server/app/api/admin/qr/sheet/route.js.nft.json` must print the font path.
