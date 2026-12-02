# Mardin Audio Guide

Bilingual (Turkish / English) audio guide for the historic buildings of Mardin.
Scan a building's QR code, read or listen to its verified story in your language.

- Product: [PRODUCT.md](PRODUCT.md)
- Contributor & agent rules: [AGENTS.md](AGENTS.md)
- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Architecture decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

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
- `npm run build` works **without** a database (CI has none): the data layer returns no places and logs a warning.
  On Vercel a missing `DATABASE_URL` fails the build on purpose. See ADR-013 in `docs/DECISIONS.md`.

## QR labels

Set `NEXT_PUBLIC_SITE_URL` to the guide's public base URL and configure `DATABASE_URL` in `.env.local`.

```bash
npm run qr -- <slug>  # one published place by slug
npm run qr -- --all   # all published places (also the default)
```

The CLI writes a `<slug>.svg` and `<slug>.png` for each matching place into `qr-output/`. Each label encodes the language-neutral `/p/{slug}` route, with the Turkish place name and the short address below it. Print the SVG at its original 50 × 50 mm size. PNG output measures 600 × 600 pixels.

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
