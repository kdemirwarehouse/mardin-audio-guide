# T20 — Mobile Lighthouse Audit Reports

Measured with Lighthouse mobile profile (`--only-categories=performance,accessibility,best-practices,seo`) against local `npm run build && npm start` (dev DB placeholder content) and the live production homepage.

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| `/tr` (local prod) | 100 → 98 | 100 → 100 | 77 → 81* | 100 → 100 |
| `/en` (local prod) | 100 → 99 | 100 → 100 | 77 → 81* | 100 → 100 |
| `/tr/places/test-yapi-1` (local prod) | 99 → 100 | 100 → 100 | 77 → 81* | 100 → 100 |
| `/tr/offline` (local prod) | 100 → 100 | 100 → 100 | 77 → 81* | 60 → 100 |
| `https://mardin-audio-guide.vercel.app/tr` (live `main` baseline) | 97 / 90 | 100 | 96 | 100 |

\* On local `http://127.0.0.1:3002`, `errors-in-console` dropped to 0; the sole remaining Best Practices deduction is `is-on-https` from local antivirus script injection over plain HTTP. Over HTTPS (Vercel preview/production), `is-on-https` passes.
