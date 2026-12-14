# DESIGN.md — Mardin Audio Guide

> **Stone, light & listening.**  
> Warm. Calm. Cultural. Made for unhurried discovery.

Visual reference: [`docs/design/01-style-sheet.png`](docs/design/01-style-sheet.png) (foundations & components), [`docs/design/02-home.png`](docs/design/02-home.png) (home screen direction), and [`docs/design/03-place.png`](docs/design/03-place.png) (place detail screen direction).  
Tokens are implemented in [`src/app/globals.css`](src/app/globals.css) using Tailwind CSS v4 (`@theme inline`) and follow the system color preference (`prefers-color-scheme: dark`), with explicit `[data-theme="light"]` / `[data-theme="dark"]` scoping for dual-theme previews.

---

## 1. Color System

Honey-colored limestone, earth pigments, and the last light of day.  
**Rule:** Dark mode is strictly **warm umber / coffee-toned — never blue-black, never cool gray, never pure `#000000` or `#FFFFFF`.**

### Daylight (Light theme · default)

| Token | Name | Hex | Role |
|---|---|---|---|
| `--color-bg` | Limestone | `#F7F3EA` | Page background |
| `--color-surface` | Sandstone | `#E9DECD` | Cards, players, tags, elevated surfaces |
| `--color-ink` | Stone brown | `#382B23` | Primary text |
| `--color-ink-muted` | Warm umber muted | `#5E4E43` | Secondary / supporting text, metadata |
| `--color-primary` | Terracotta | `#984C35` | Primary action fill, active audio accent |
| `--color-on-primary` | Limestone | `#F7F3EA` | Text & icons on primary surfaces |
| `--color-secondary` | Muted olive | `#5C6443` | Cultural category tags, focus outline |
| `--color-border` | Warm stone line | `#DDD2C0` | Hairline dividers and subtle card strokes |
| `--color-border-strong` | Stone outline | `#8D7B6D` | Outlined buttons, filter chips, controls |

**Verified WCAG AA contrast (Daylight):**
- Stone brown (`#382B23`) on Limestone (`#F7F3EA`): **12.3:1** (AAA)
- Stone brown (`#382B23`) on Sandstone (`#E9DECD`): **10.3:1** (AAA)
- Muted text (`#5E4E43`) on Limestone (`#F7F3EA`): **7.2:1** · on Sandstone (`#E9DECD`): **6.0:1** (AA+)
- Terracotta (`#984C35`) / Limestone (`#F7F3EA`): **5.5:1** (AA) · on Sandstone (`#E9DECD`): **4.6:1** (AA)
- Muted olive (`#5C6443`) on Limestone (`#F7F3EA`): **5.7:1** · on Sandstone (`#E9DECD`): **4.7:1** (AA)

### After sunset (Dark theme · warm, never blue)

| Token | Name | Hex | Role |
|---|---|---|---|
| `--color-bg` | Umber | `#261E19` | Page background |
| `--color-surface` | Dark stone | `#352B24` | Cards, players, tags, elevated surfaces |
| `--color-ink` | Pale limestone | `#F3E9D9` | Primary text |
| `--color-ink-muted` | Soft sandstone | `#C7B8A5` | Secondary / supporting text, metadata |
| `--color-primary` | Clay glow | `#D9987C` | Primary action fill, active audio accent |
| `--color-on-primary` | Umber | `#261E19` | Text & icons on primary surfaces |
| `--color-secondary` | Sage olive | `#B7BE91` | Cultural category tags, focus outline |
| `--color-border` | Dark stone line | `#493B32` | Hairline dividers and subtle card strokes |
| `--color-border-strong` | Warm clay outline | `#877465` | Outlined buttons, filter chips, controls |

**Verified WCAG AA contrast (After sunset):**
- Pale limestone (`#F3E9D9`) on Umber (`#261E19`): **13.6:1** (AAA)
- Pale limestone (`#F3E9D9`) on Dark stone (`#352B24`): **11.5:1** (AAA)
- Soft sandstone (`#C7B8A5`) on Umber (`#261E19`): **8.5:1** · on Dark stone (`#352B24`): **7.1:1** (AAA)
- Clay glow (`#D9987C`) / Umber (`#261E19`): **6.8:1** (AA+) · on Dark stone (`#352B24`): **5.7:1** (AA)
- Sage olive (`#B7BE91`) on Umber (`#261E19`): **8.4:1** · on Dark stone (`#352B24`): **7.1:1** (AAA)

### Pairing rules
- Use **Stone brown** (`#382B23`) on light surfaces; **Pale limestone** (`#F3E9D9`) on dark surfaces.
- On primary accent buttons: **Limestone** (`#F7F3EA`) on Terracotta in Daylight; **Umber** (`#261E19`) on Clay glow in After sunset.
- **Olive** (`#5C6443` / `#B7BE91`) is reserved for cultural categories and keyboard focus indicators.

---

## 2. Typography

**Lora + Inter** — Expressive in the title, effortless in the details.

- Loaded via `next/font/google` in `src/app/(site)/[locale]/layout.tsx` with `subsets: ["latin", "latin-ext"]` so all Turkish diacritics (`İ ı Ş ş Ğ ğ Ç ç Ö ö Ü ü`) render natively without fallback glyphs.
- CSS variables: `--font-lora` (`font-serif`) for headings and editorial titles, `--font-inter` (`font-sans`) for body copy, controls, and metadata.

| Role | Font | Size / Line height | Weight | Usage |
|---|---|---|---|---|
| **H1** | Lora | `32px / 40px` (`2rem / 2.5rem`) | `400`–`500` | Page title (e.g. hero / place name) |
| **H2** | Lora | `26px / 34px` (`1.625rem / 2.125rem`) | `400`–`500` | Major section heading |
| **H3** | Lora | `20px / 28px` (`1.25rem / 1.75rem`) | `400`–`500` | Card title, audio player title, sub-section |
| **Body** | Inter | `16px / 26px` (`1rem / 1.625rem`) | `400` | Reading passages, descriptions |
| **Caption** | Inter | `12px / 18px` (`0.75rem / 1.125rem`) | `500` | Overlines, labels, durations, disclosures |

### Typography rules
- Minimum reading body size is **16 px**.
- **Avoid all-caps in long passages.** Uppercase with tracking (`tracking-[0.08em]`) is restricted to short captions/overlines (1–4 words).
- Use `tabular-nums` for audio timestamps and counts.

---

## 3. Space & Shape

A **4 px** rhythm, with generous pauses.

### Spacing scale

| Step | Value | Intended use |
|---|---|---|
| `1` | `4 px` | Micro detail, icon-to-text nudge |
| `2` | `8 px` | Tight detail, tag gaps, caption to title |
| `3` | `12 px` | Related items within a control group |
| `4` | `16 px` | Standard group spacing, screen horizontal gutter |
| `6` | `24 px` | Card & audio player internal padding |
| `8` | `32 px` | Vertical separation between content blocks |
| `12` | `48 px` | Major page section breaks |

### Corner radius

| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | `4 px` | Category tags & translation disclosure badges |
| `--radius-md` | `6 px` | Buttons, filter chips, segmented controls, speed button |
| `--radius-lg` | `8 px` | Place cards, audio player surface, empty-state cards, media frames |

### Elevation & photography
- **No heavy drop shadows.** Separation comes from warm tonal contrast (`bg` vs `surface`) and hairline borders (`border-border`).
- Natural stone photography when real media exists; neutral warm-limestone architectural placeholder when no image is available.

---

## 4. Accessibility (WCAG AA)

- **Read comfortably:** Normal text ≥ `4.5:1`, large text ≥ `3:1`. Always use the approved foreground/background pairs above.
- **Touch with confidence:** All interactive targets are at least **`44 × 44 px`**. Primary actions are **`52 px`** tall (`min-h-[52px]`).
- **Focus visibility:** Every focusable control uses a **`2 px` olive outline** (`var(--color-secondary)`) with a **`2 px` offset** (`outline-2 outline-offset-2`), applied via `:focus-visible`.
- **State clarity:** Never rely on color alone for state — pair icons with explicit labels (e.g. Play / Pause verb changes with the icon; active nav tab uses surface fill + `aria-current="page"`; selected filters use `aria-pressed`).
- **Motion:** Respect `prefers-reduced-motion: reduce`.

---

## 5. Components (`src/components/`)

| Component | Purpose & key rules |
|---|---|
| `Button` | `primary` (52 px tall, one main action per view), `secondary` (outlined, ≥ 48 px, no competing emphasis), `mapLink` (outlined external link with directions arrow icon for Google Maps; `whitespace-nowrap` with compact padding so TR & EN labels fit on a single line at 390 px). |
| `CategoryTag` & `CategoryFilterBar` | `CategoryTag` uses olive text on `surface` (`default`), floating `overlay` over card media, or `solid` (`bg-secondary text-bg`) on place detail headers with `4 px` radius. `CategoryFilterBar` renders a single-row horizontally scrollable strip on mobile (`flex-nowrap overflow-x-auto`) with 44 px tall chips matching all `PlaceCategory` enum values from `prisma/schema.prisma`, with optional desktop wrapping. |
| `Badge` | Translation disclosure bar/pill (`"AI ile çevrildi / Machine-translated"`, `4 px` radius on `surface`). Always visible on machine-translated content regardless of active locale (AGENTS.md §8). |
| `LanguageSwitcher` | Segmented `TR` / `EN` control on `surface` with a high-contrast filled active segment (`ink` fill, `bg` text). Each segment is ≥ 44 × 44 px. Updates `NEXT_LOCALE` cookie and navigates between locale routes independently of audio state. |
| `PlaceCard` | `8 px` radius on `surface`, `24 px` content padding, image frame (neutral stone placeholder when no `coverImageUrl`), category label, Lora H3 title, period line, optional machine-translated badge, and optional audio availability/duration row with headphones icon. |
| `AudioPlayer` | Real HTML5 audio player (`src/components/AudioPlayer.tsx` + `src/features/audio-player/`; hidden on place pages when `place.audio?.url` is absent). `8 px` radius on `surface`, status overline (`ŞİMDİ ÇALIYOR` / `DİNLEMEYE DEVAM ET`), 44 px touch-target progress scrubber + elapsed/total time (`tabular-nums`), 44 × 44 px circular play/pause button paired with explicit verb (`Oynat` / `Duraklat`), speed button (`1x → 1.25x → 1.5x → 0.75x`), resilient per-place/locale position memory (`try/catch`), full keyboard control (`Space`, arrow keys, `Home`/`End`, `PageUp`/`PageDown`), Media Session support, and calm error/retry banner. In `compact` place-detail mode it sits in normal document flow below the title and scrolls with the page at all viewport widths without sticking; optional `enableMiniPlayer` pairs it with `MiniAudioPlayer` over the same single `<audio>` element and state. |
| `MiniAudioPlayer` | Floating bottom mini player bar (`src/features/audio-player/MiniAudioPlayer.tsx`) shown above `BottomNav` (accounting for live `BottomNav` height + `env(safe-area-inset-bottom)`) only after playback has started on the current place page, while the inline `AudioPlayer` is completely outside the viewport (`IntersectionObserver`) and not dismissed. Uses `8 px` radius on `surface/95` with subtle border, shadow, and backdrop blur, centered to the `reading` width on desktop without overflowing 390 px. Includes a 3 px display-only progress line on the top edge, a single-line truncated title + status (`Şimdi çalıyor` / `Duraklatıldı`) + elapsed time (`tabular-nums`, non-live) expand button that smoothly scrolls back and focuses the inline Play/Pause button, and 44 × 44 px play/pause + close buttons. Enters/exits with ~200 ms slide + fade (disabled under `prefers-reduced-motion`), adds page bottom clearance while open, and unmounts completely when hidden so no duplicate Play button exists in the DOM or accessibility tree. |
| `PlaceHero` | Place detail hero media frame (`docs/design/03-place.png`) with neutral stone placeholder fallback, 44 × 44 px circular back link, and overlaid `LanguageSwitcher`. |
| `MarkdownContent` | Safe, zero-dependency Markdown renderer for place stories (paragraphs, shifted headings, lists, blockquotes, inline emphasis, safe links) maintaining the 16 px reading floor. |
| `SourcesList` | Numbered, linked citation list (`Kaynaklar` / `Sources`) with sandstone number badges, metadata line (`author · publisher · year · locator`), and external link icons with ≥ 44 px touch targets. |
| `SiteShell` & `BottomNav` | Mobile-first page shell (`narrow`, `reading`, or `wide` container widths; optional `hideHeader` for place detail pages; optional `activeTab={null}` for utility routes like `/offline`) with top Mardin brand lockup + `LanguageSwitcher`, optional unobtrusive `InstallPrompt` slot, and a 3-item bottom navigation bar (**Keşfet / Explore**, **Harita / Map**, **Hakkında / About**), each ≥ 44 px tall with surface active highlight. |
| `EmptyState` | Calm `surface` card (`8 px` radius) with two built-in variants: `no-places` (*"Yapılar yakında burada olacak"*) and `empty-category` (*"Bu kategoride henüz yapı yok"*), plus optional reset action. |
| `InstallPrompt` | Unobtrusive, dismissible TR/EN "Add to home screen" card (`8 px` radius on `surface`) shown only when `beforeinstallprompt` fires or on non-standalone iOS Safari; persists dismissal in `localStorage` (`try/catch`), hides automatically in standalone mode, and keeps all controls ≥ 44 × 44 px. |

---

## 6. PWA Foundations & Verification

- **Manifest & icons (`public/manifest.webmanifest`, `public/icons/`):** Standalone web app manifest (`name: "Mardin Sesli Rehber"`, `start_url: "/tr"`, `theme_color: "#984C35"`, `background_color: "#F7F3EA"`) with SVG-generated stone-arch icons (`192×192`, `512×512`, maskable `192×192` & `512×512`, and `180×180` Apple touch icon).
- **Offline fallback UI:** `/tr/offline` and `/en/offline` provide a static, DB-free calm stone-arch offline screen with live reconnection status, retry action, and return-to-home link (ready for T18 service worker precaching).

Preview every token and component in both **Daylight** and **After sunset** themes at:
- `/tr/_styleguide`
- `/en/_styleguide`

All styleguide content uses obvious placeholders (*"Örnek Yapı"*, *"Örnek dönem"*, *Lorem ipsum*) and neutral image placeholders in accordance with `AGENTS.md` §8.
