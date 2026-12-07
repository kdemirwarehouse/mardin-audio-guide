# T20 — Mobile Lighthouse Audit Summary

Measured with the Lighthouse mobile profile against a local production server (`npm run build && npm run start -- -p 3002`, backed by the dev DB placeholder content) and the live production homepage.

> **Not:** Ham raporlar repoya eklenmedi, gerekirse yeniden üretilebilir.

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| `/tr` (local prod) | 100 → 98 | 100 → 100 | 77 → 81\* | 100 → 100 |
| `/en` (local prod) | 100 → 99 | 100 → 100 | 77 → 81\* | 100 → 100 |
| `/tr/places/test-yapi-1` (local prod) | 99 → 100 | 100 → 100 | 77 → 81\* | 100 → 100 |
| `/tr/offline` (local prod) | 100 → 100 | 100 → 100 | 77 → 81\* | 60 → 60† |
| `https://mardin-audio-guide.vercel.app/tr` (live `main` baseline) | 97 / 90 | 100 | 96 | 100 |

- \* On local `http://127.0.0.1:3002`, `errors-in-console` dropped to 0; the sole remaining Best Practices deduction is `is-on-https` from local antivirus script injection over plain HTTP. Over HTTPS (Vercel preview/production), `is-on-https` passes.
- † `/[locale]/offline` SEO: `noindex` bilerek (`robots: { index: false, follow: false }`); puan düşüşü beklenen — bu sayfa arama motorlarında görünmemeli.

## Regenerating Reports

Start the local production server in one terminal:

```bash
npm run build && npm run start -- -p 3002
```

Then run Lighthouse (mobile preset is the default) against any target URL:

```bash
npx --yes lighthouse http://127.0.0.1:3002/tr \
  --output=json \
  --output-path=./lighthouse-tr.json \
  --only-categories=performance,accessibility,best-practices,seo \
  --chrome-flags="--headless=new --no-sandbox --disable-gpu"
```

Repeat with `/en`, `/tr/places/test-yapi-1`, `/tr/offline`, and `https://mardin-audio-guide.vercel.app/tr`.
