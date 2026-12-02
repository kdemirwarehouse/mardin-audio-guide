import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LanguageSwitcher } from "@/components";
import { isLocale } from "@/lib/i18n/config";
import { StyleguideShowcase } from "./StyleguideShowcase";

export const metadata: Metadata = {
  title: "Design System · Styleguide",
  robots: { index: false, follow: false },
};

interface Swatch {
  name: string;
  hex: string;
  role: string;
}

const DAYLIGHT_SWATCHES: readonly Swatch[] = [
  { name: "Limestone", hex: "#F7F3EA", role: "Background" },
  { name: "Sandstone", hex: "#E9DECD", role: "Surface" },
  { name: "Stone brown", hex: "#382B23", role: "Text" },
  { name: "Terracotta", hex: "#984C35", role: "Primary" },
  { name: "Muted olive", hex: "#5C6443", role: "Secondary" },
];

const AFTER_SUNSET_SWATCHES: readonly Swatch[] = [
  { name: "Umber", hex: "#261E19", role: "Background" },
  { name: "Dark stone", hex: "#352B24", role: "Surface" },
  { name: "Pale limestone", hex: "#F3E9D9", role: "Text" },
  { name: "Clay glow", hex: "#D9987C", role: "Primary" },
  { name: "Sage olive", hex: "#B7BE91", role: "Secondary" },
];

const SPACING_STEPS = [4, 8, 12, 16, 24, 32, 48] as const;

const RADII_SPECS = [
  { px: 4, label: "4 px", usage: "Tags & badges" },
  { px: 6, label: "6 px", usage: "Buttons & controls" },
  { px: 8, label: "8 px", usage: "Cards & players" },
] as const;

export default async function StyleguidePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const isTr = locale === "tr";

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Masthead mirroring 01-style-sheet.png */}
        <header className="border-b border-border pb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-caption uppercase tracking-[0.12em] text-primary font-medium">
              MARDİN / TAŞIN SESİ
            </p>
            <div className="flex items-center gap-4">
              <span className="text-caption uppercase tracking-[0.12em] text-ink-muted">
                DESIGN SYSTEM / 01
              </span>
              <LanguageSwitcher locale={locale} />
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <h1 className="font-serif text-[36px] leading-[44px] sm:text-[44px] sm:leading-[52px] font-normal tracking-[-0.01em] text-ink">
                {isTr ? "Taş, ışık ve dinleme." : "Stone, light & listening."}
              </h1>
              <p className="mt-3 text-body text-ink-muted">
                {isTr
                  ? "Mardin'in taş mirası için mobil sesli rehber tasarım sistemi."
                  : "A mobile audio guide design system for Mardin's stone-built heritage."}
              </p>
            </div>

            <p className="font-serif text-base leading-6 text-ink-muted md:text-right">
              {isTr ? (
                <>
                  Sıcak. Sakin. Kültürel.
                  <br />
                  Acelesiz keşif için tasarlandı.
                </>
              ) : (
                <>
                  Warm. Calm. Cultural.
                  <br />
                  Made for unhurried discovery.
                </>
              )}
            </p>
          </div>
        </header>

        {/* 01 / Color */}
        <section className="py-12 border-b border-border">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-display-h2 text-ink">
              01 &nbsp;/&nbsp; {isTr ? "Renkler" : "Color"}
            </h2>
            <p className="text-sm text-ink-muted">
              {isTr
                ? "Bal rengi kalker, toprak pigmentleri ve gün batımının son ışığı."
                : "Honey-colored limestone, earth pigments and the last light of day."}
            </p>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Daylight Palette */}
            <div
              data-theme="light"
              className="rounded-[8px] border border-border bg-bg p-6 text-ink"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-display-h3 text-ink">Daylight</h3>
                <span className="text-caption text-ink-muted">Light theme · default</span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {DAYLIGHT_SWATCHES.map((swatch) => (
                  <div key={swatch.name}>
                    <div
                      className="h-16 rounded-[6px] border border-ink/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <p className="mt-2 text-caption font-medium text-ink">{swatch.name}</p>
                    <p className="text-caption tabular-nums text-ink-muted">{swatch.hex}</p>
                    <p className="text-caption text-ink-muted">{swatch.role}</p>
                  </div>
                ))}
              </div>

              <p className="mt-5 text-caption text-ink-muted">
                AA &nbsp; Text / background 12.3:1 &nbsp;·&nbsp; Accent / background 5.5:1
              </p>
            </div>

            {/* After sunset Palette */}
            <div
              data-theme="dark"
              className="rounded-[8px] border border-border bg-bg p-6 text-ink"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-display-h3 text-ink">After sunset</h3>
                <span className="text-caption text-ink-muted">Dark theme · warm, never blue</span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {AFTER_SUNSET_SWATCHES.map((swatch) => (
                  <div key={swatch.name}>
                    <div
                      className="h-16 rounded-[6px] border border-ink/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <p className="mt-2 text-caption font-medium text-ink">{swatch.name}</p>
                    <p className="text-caption tabular-nums text-ink-muted">{swatch.hex}</p>
                    <p className="text-caption text-ink-muted">{swatch.role}</p>
                  </div>
                ))}
              </div>

              <p className="mt-5 text-caption text-ink-muted">
                AA &nbsp; Text / background 13.6:1 &nbsp;·&nbsp; Accent / background 6.8:1
              </p>
            </div>
          </div>

          <p className="mt-4 text-caption text-ink-muted">
            Use stone brown on light surfaces; pale limestone on dark. On terracotta: limestone in
            light mode, umber in dark mode.
          </p>
        </section>

        {/* 02 / Typography */}
        <section className="py-12 border-b border-border">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-display-h2 text-ink">
              02 &nbsp;/&nbsp; {isTr ? "Tipografi" : "Typography"}
            </h2>
            <p className="text-sm text-ink-muted">
              Lora + Inter &nbsp;·&nbsp; Expressive in the title, effortless in the details.
            </p>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[1.15fr_1fr]">
            <div className="divide-y divide-border">
              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-6">
                  <span className="w-14 shrink-0 text-caption text-ink-muted">H1</span>
                  <span className="text-display-h1 text-ink">Mardin&apos;i dinle</span>
                </div>
                <span className="shrink-0 text-caption tabular-nums text-ink-muted">32 / 40 px</span>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-6">
                  <span className="w-14 shrink-0 text-caption text-ink-muted">H2</span>
                  <span className="text-display-h2 text-ink">Taşın hafızası</span>
                </div>
                <span className="shrink-0 text-caption tabular-nums text-ink-muted">26 / 34 px</span>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-6">
                  <span className="w-14 shrink-0 text-caption text-ink-muted">H3</span>
                  <span className="text-display-h3 text-ink">Mekânın hikâyesi</span>
                </div>
                <span className="shrink-0 text-caption tabular-nums text-ink-muted">20 / 28 px</span>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-6">
                  <span className="w-14 shrink-0 text-caption text-ink-muted">Body</span>
                  <span className="text-body text-ink">Her taşın bir hikâyesi var.</span>
                </div>
                <span className="shrink-0 text-caption tabular-nums text-ink-muted">16 / 26 px</span>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-6">
                  <span className="w-14 shrink-0 text-caption text-ink-muted">Caption</span>
                  <span className="text-caption uppercase tracking-[0.08em] text-ink font-medium">
                    MARDİN · SESLİ REHBER
                  </span>
                </div>
                <span className="shrink-0 text-caption tabular-nums text-ink-muted">12 / 18 px</span>
              </div>
            </div>

            <div className="rounded-[8px] bg-surface border border-border/70 p-6 sm:p-8 flex flex-col justify-center">
              <p className="text-caption uppercase tracking-[0.08em] text-secondary font-medium">
                MİMARİ MİRAS / ARCHITECTURAL HERITAGE
              </p>
              <h3 className="text-display-h2 text-ink mt-3">
                Taşın hafızasında
                <br />
                bir yolculuk.
              </h3>
              <p className="text-body text-ink mt-4">
                Lorem ipsum dolor sit amet, consectetur adipiscing elit. Mardin&apos;in taş
                sokaklarında yavaşla; her yapıyı kendi ritminde keşfet.
              </p>
              <p className="mt-4 text-sm text-ink-muted">
                Listen closely. Every stone holds a story.
              </p>
            </div>
          </div>

          <p className="mt-5 text-caption text-ink-muted">
            Turkish-ready: İ ı Ş ş Ğ ğ Ç ç Ö ö Ü ü &nbsp;·&nbsp; Body ≥ 16 px &nbsp;·&nbsp; Avoid
            all-caps in long passages.
          </p>
        </section>

        {/* 03 / Mobile components (Both themes!) */}
        <section className="py-12 border-b border-border">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
            <h2 className="text-display-h2 text-ink">
              03 &nbsp;/&nbsp; {isTr ? "Mobil bileşenler (İki tema)" : "Mobile components (Both themes)"}
            </h2>
            <p className="text-sm text-ink-muted">
              Quiet surfaces. Clear actions. Room to listen.
            </p>
          </div>

          <StyleguideShowcase locale={locale} />
        </section>

        {/* 04 / Space & shape + Accessibility */}
        <section className="py-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-display-h2 text-ink">
              04 &nbsp;/&nbsp; {isTr ? "Boşluk ve form" : "Space & shape"}
            </h2>
            <p className="text-sm text-ink-muted">A 4 px rhythm, with generous pauses.</p>
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-2">
            {/* Spacing scale */}
            <div>
              <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-5">
                SPACING SCALE
              </p>
              <div className="flex flex-wrap items-end gap-6">
                {SPACING_STEPS.map((px) => (
                  <div key={px} className="flex flex-col items-start gap-2">
                    <div
                      className="h-6 rounded-[2px] bg-primary"
                      style={{ width: `${px}px` }}
                    />
                    <span className="text-caption tabular-nums text-ink">{px}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-caption text-ink-muted">
                4–8 detail &nbsp;·&nbsp; 12–16 within groups &nbsp;·&nbsp; 24 card padding
                &nbsp;·&nbsp; 32–48 between sections
              </p>
            </div>

            {/* Corner radius */}
            <div>
              <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-5">
                CORNER RADIUS
              </p>
              <div className="flex flex-wrap items-center gap-6">
                {RADII_SPECS.map((item) => (
                  <div key={item.px} className="flex flex-col items-start gap-2">
                    <div
                      className="h-12 w-16 bg-surface border border-border"
                      style={{ borderRadius: `${item.px}px` }}
                    />
                    <span className="text-caption font-medium text-ink">{item.label}</span>
                  </div>
                ))}

                <ul className="space-y-1 text-caption text-ink-muted pl-2">
                  <li>
                    <strong className="text-ink font-medium">4</strong> Tags &amp; badges
                  </li>
                  <li>
                    <strong className="text-ink font-medium">6</strong> Buttons &amp; controls
                  </li>
                  <li>
                    <strong className="text-ink font-medium">8</strong> Cards &amp; players
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Accessibility & principles footer */}
          <div className="mt-10 grid gap-6 border-t border-border pt-8 md:grid-cols-3">
            <div>
              <h3 className="text-sm font-medium text-ink">Read comfortably</h3>
              <p className="mt-1.5 text-caption text-ink-muted">
                WCAG AA: text ≥ 4.5:1; large text ≥ 3:1. Use the specified foreground/background
                pairs.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-ink">Touch with confidence</h3>
              <p className="mt-1.5 text-caption text-ink-muted">
                Targets ≥ 44 × 44 px; primary actions 52 px tall. Focus: 2 px olive outline with a
                2 px offset.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-ink">Let the city lead</h3>
              <p className="mt-1.5 text-caption text-ink-muted">
                Natural stone photography. No heavy shadows. Use clear labels, not color alone, for
                state.
              </p>
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-caption text-ink-muted">
          <span>MARDİN / TAŞIN SESİ</span>
          <span>FOUNDATIONS &amp; COMPONENTS · v1.0</span>
        </footer>
      </div>
    </div>
  );
}
