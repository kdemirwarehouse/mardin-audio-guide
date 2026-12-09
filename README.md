# Mardin Audio Guide

Bilingual (Turkish / English) audio guide for the historic buildings of Mardin.
Scan a building's QR code, read or listen to its verified story in your language.

Canlı site / Live site: https://mardin-audio-guide.vercel.app

- Product: [PRODUCT.md](PRODUCT.md)
- Contributor & agent rules: [AGENTS.md](AGENTS.md)
- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Architecture decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

## Özellikler

- **Harita:** Mardin'in tarihi yapıları OpenStreetMap üzerinde işaretli; bir yapıya dokunarak hikâyesine geçin.
- **Çevrimdışı kaydetme:** Bir yapıyı sayfası ve sesiyle telefona kaydedin; internet olmadan da okuyun ve dinleyin.
- **QR baskı sayfası:** Yöneticiler `/admin/qr` sayfasından tüm yapıların QR etiketlerini tek bir PDF olarak indirip yazdırabilir.

## Features

- **Map:** the historic buildings of Mardin are marked on OpenStreetMap; tap one to open its story.
- **Offline saving:** save a building's page and audio on your phone and read or listen without a connection.
- **QR print page:** admins can download all QR labels as one printable PDF from `/admin/qr`.
- **Two languages:** Turkish text and audio; English is machine-translated and labelled as such.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Browser tests

Install PostgreSQL 16 locally and put `initdb`, `pg_ctl` and `createdb` on your PATH.
Install the dependencies and Chromium once:

```bash
npm ci
npx playwright install chromium
```

On Linux, use `npx playwright install --with-deps chromium` if Chromium's system libraries are missing.
Run the complete browser suite with:

```bash
npm run test:e2e
```

The runner starts a temporary loopback Postgres instance, applies the Prisma migrations,
seeds placeholder places and citations, builds Next.js, and runs Chromium against `next start`.
It stops the server and removes the database when the run ends. The GitHub Actions E2E job
uses a disposable Postgres service and runs the same command. The admin scenario uses a fresh
local Auth.js session cookie. No Neon, GitHub OAuth or OpenAI credentials are needed.

Open the local HTML report with `npx playwright show-report`.

## Database (Neon Postgres + Prisma)

`.env.local` needs two Neon connection strings (never commit them; how to get them: `docs/ROADMAP.md`, task H1):

| Variable | Used by | Neon string |
|---|---|---|
| `DATABASE_URL` | the app at runtime | pooled |
| `DIRECT_URL` | Prisma migrations | direct (non-pooled) |

```bash
npx prisma migrate dev --name <what-changed>   # create + apply a migration on your dev branch (after editing schema.prisma)
npx prisma migrate deploy                      # apply existing migrations only (production / preview, ROADMAP T21)
npx prisma migrate status                      # is the database up to date?
npx prisma generate                            # regenerate the client (also runs on npm install)
npx prisma studio                              # browse the data
npm run db:validate                            # validate schema.prisma
```

- Never run `prisma migrate reset` or drop columns without asking first — it erases data.
- Code reads content only through `src/server/places` (`getPublishedPlaces`, `getPlaceBySlug`); it returns published content only.
- `npm run build` works **without** a database (as in the Verify CI job): the data layer returns no places and logs a warning.
  On Vercel a missing `DATABASE_URL` fails the build on purpose. See ADR-013 in `docs/DECISIONS.md`.

## QR labels

Set `NEXT_PUBLIC_SITE_URL` to the guide's public base URL and configure `DATABASE_URL` in `.env.local`.

```bash
npm run qr -- <slug>  # one published place by slug
npm run qr -- --all   # all published places (also the default)
```

The CLI writes a `<slug>.svg` and `<slug>.png` for each matching place into `qr-output/`. Each label encodes the language-neutral `/p/{slug}` route, with the Turkish place name and the short address below it. Print the SVG at its original 50 × 50 mm size. PNG output measures 600 × 600 pixels.

Admins can also download one printable PDF with the labels of all published places from `/admin/qr` (served by `GET /api/admin/qr/sheet`).

## Admin (content management)

Sign in at `/admin` with an allowlisted GitHub account (`ADMIN_EMAILS`, ADR-016). Screens (Turkish, plain UI):

| Path | What it does |
|---|---|
| `/admin/places` | all places incl. drafts from `npm run import`; filter by status |
| `/admin/places/{id}` | edit place data + Turkish text; link / unlink sources (page/section, note) |
| `/admin/places/{id}/review` | draft text and its sources side by side; send to review, publish, unpublish, archive |
| `/admin/sources` | add and edit sources, see which places cite them |

Publishing needs ≥ 1 source and goes DRAFT → IN_REVIEW → PUBLISHED; the rule is enforced on the server (`src/server/admin/`),
also for `POST /api/admin/places/{id}/status`. Details: ADR-017 in `docs/DECISIONS.md`.
