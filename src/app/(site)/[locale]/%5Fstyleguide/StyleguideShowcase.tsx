"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import {
  AudioPlayer,
  Badge,
  Button,
  CategoryFilterBar,
  CategoryTag,
  EmptyState,
  InstallPrompt,
  LanguageSwitcher,
  PlaceCard,
  PlaceImagePlaceholder,
  SiteShell,
  type CategoryFilterValue,
  type NavTab,
} from "@/components";

interface ThemeComponentsBlockProps {
  theme: "light" | "dark";
  locale: Locale;
}

function ThemeComponentsBlock({ theme, locale }: ThemeComponentsBlockProps) {
  const [previewLocale, setPreviewLocale] = useState<Locale>(locale);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterValue>("ALL");
  const [activeTab, setActiveTab] = useState<NavTab>("discover");

  const isTr = previewLocale === "tr";
  const themeHeading = theme === "light" ? "Daylight" : "After sunset";
  const themeSubtitle =
    theme === "light"
      ? isTr
        ? "Açık tema · varsayılan"
        : "Light theme · default"
      : isTr
        ? "Koyu tema · sıcak kahve, asla mavi değil"
        : "Dark theme · warm umber, never blue";

  return (
    <div
      data-theme={theme}
      className="overflow-x-clip rounded-[8px] border border-border bg-bg p-6 text-ink sm:p-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <h3 className="text-display-h2 text-ink">{themeHeading}</h3>
        <span className="text-caption text-ink-muted">{themeSubtitle}</span>
      </div>

      {/* 3-column component grid mirroring 01-style-sheet.png */}
      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        {/* Column 1: Place Card + Language Switcher + Translation Disclosure */}
        <div className="min-w-0 space-y-6">
          <div>
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              01 &nbsp; PLACE CARD
            </p>
            <PlaceCard
              variant="editorial"
              title={isTr ? "Örnek Yapı 1" : "Sample Place 1"}
              category="MADRASA"
              locale={previewLocale}
              period={isTr ? "Örnek dönem · Lorem ipsum" : "Sample period · Lorem ipsum"}
              audioLabel={isTr ? "6 dk sesli anlatım · TR / EN" : "6 min audio guide · TR / EN"}
              isMachineTranslated={!isTr}
            />
            <p className="mt-3 text-caption text-ink-muted">
              {isTr
                ? "Nötr taş yer tutucu → kategori → yapı → dönem."
                : "Neutral stone placeholder → category → place → period."}
            </p>
          </div>

          <div className="pt-2">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              LANGUAGE SWITCHER
            </p>
            <LanguageSwitcher locale={previewLocale} onSelect={setPreviewLocale} />
            <p className="mt-3 text-caption text-ink-muted">
              {isTr
                ? "Dolgulu segment seçili dili belirtir. Dil seçimi ses durumundan bağımsızdır."
                : "A filled segment identifies the selected language. Independent of audio state."}
            </p>
          </div>

          <div className="pt-2">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              TRANSLATION DISCLOSURE
            </p>
            <Badge variant="machine-translated" block />
            <p className="mt-3 text-caption text-ink-muted">
              {isTr
                ? "Yalnızca yapay zekâ çevirilerinde kullanılır; her iki dilde görünür kalır."
                : "Use only on machine-translated content. Visible in either language."}
            </p>
          </div>
        </div>

        {/* Column 2: Actions + Category Tags + Category Filter Bar */}
        <div className="min-w-0 space-y-6">
          <div>
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              02 &nbsp; ACTIONS &amp; CATEGORIES
            </p>

            <div className="space-y-3">
              <div>
                <Button variant="primary" fullWidth>
                  {isTr ? "Dinlemeye başla" : "Start listening"}
                </Button>
                <p className="mt-1.5 text-caption text-ink-muted">
                  {isTr
                    ? "Primary · 52 px · her ekranda tek ana eylem"
                    : "Primary · 52 px · one main action per view"}
                </p>
              </div>

              <div>
                <Button variant="secondary" fullWidth>
                  {isTr ? "Mekânı keşfet" : "Explore place"}
                </Button>
                <p className="mt-1.5 text-caption text-ink-muted">
                  {isTr
                    ? "Secondary · çerçeveli · rekabet etmeyen vurgu"
                    : "Secondary · outlined · no competing emphasis"}
                </p>
              </div>

              <div>
                <Button
                  variant="mapLink"
                  fullWidth
                  href="https://www.google.com/maps/dir/?api=1&destination=37.3129,40.7339"
                >
                  {isTr ? "Google Haritalar'da yol tarifi al" : "Get directions in Google Maps"}
                </Button>
                <p className="mt-1.5 text-caption text-ink-muted">
                  {isTr
                    ? "Dış bağlantı · Google Haritalar uygulamasını açar"
                    : "External destination · opens Google Maps"}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              CATEGORY TAGS
            </p>
            <div className="flex flex-wrap gap-2">
              <CategoryTag category="MADRASA" locale={previewLocale} />
              <CategoryTag category="MONASTERY" locale={previewLocale} />
              <CategoryTag category="MANSION" locale={previewLocale} />
            </div>
            <p className="mt-3 text-caption text-ink-muted">
              {isTr
                ? "Zeytin tonu kültürel kategorilere ayrılmıştır; etiket yalnızca tanımlar."
                : "Olive is reserved for cultural categories. A tag describes; it does not imply a filter."}
            </p>
          </div>

          <div className="pt-2">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              CATEGORY FILTERS · PLACECATEGORY
            </p>
            <CategoryFilterBar
              locale={previewLocale}
              selected={selectedCategory}
              onSelect={setSelectedCategory}
            />
            <p className="mt-2 text-caption text-ink-muted">
              {isTr
                ? "Telefonda tek satır yatay kaydırılabilir · prisma/schema.prisma PlaceCategory listesi."
                : "Single-row horizontal scroll on mobile · matches prisma/schema.prisma PlaceCategory."}
            </p>
          </div>
        </div>

        {/* Column 3: Audio Player (Playing & Paused visual states) */}
        <div className="min-w-0 space-y-6">
          <div>
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              03 &nbsp; AUDIO / PLAYING
            </p>
            <AudioPlayer
              title={isTr ? "Örnek Yapı 1" : "Sample Place 1"}
              subtitle={isTr ? "Lorem ipsum dolor sit amet" : "Lorem ipsum dolor sit amet"}
              locale={previewLocale}
              initialPlaying
              initialElapsedSeconds={84}
              durationSeconds={240}
            />
            <p className="mt-2 text-caption text-ink-muted">
              {isTr
                ? "Çalarken · duraklatma açık ve erişilebilir kalır."
                : "Playing · pause remains explicit and easy to reach."}
            </p>
          </div>

          <div>
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">
              AUDIO / PAUSED · SAMPLE MP3
            </p>
            <AudioPlayer
              title={isTr ? "Örnek Yapı 2" : "Sample Place 2"}
              subtitle={isTr ? "Lorem ipsum dolor sit amet" : "Lorem ipsum dolor sit amet"}
              locale={previewLocale}
              audioUrl="/audio/sample-guide.mp3"
              placeSlug={`styleguide-sample-${theme}`}
              durationSeconds={12}
            />
            <p className="mt-2 text-caption text-ink-muted">
              {isTr
                ? "Gerçek HTML5 oynatıcı · statik örnek MP3 ile oynat/duraklat, sarma, hız ve konum hafızası."
                : "Real HTML5 audio player · play/pause, scrub, speed, and saved position with sample MP3."}
            </p>
          </div>
        </div>
      </div>

      {/* Empty States */}
      <div className="mt-10 border-t border-border pt-8">
        <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-4">
          04 &nbsp; EMPTY STATES
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <EmptyState variant="no-places" locale={previewLocale} />
          <EmptyState
            variant="empty-category"
            locale={previewLocale}
            onAction={() => setSelectedCategory("ALL")}
          />
        </div>
      </div>

      {/* PWA Install Prompt */}
      <div className="mt-10 border-t border-border pt-8">
        <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-4">
          05 &nbsp; PWA INSTALL PROMPT (DISMISSIBLE · TR / EN)
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <InstallPrompt locale={previewLocale} previewVariant="prompt" />
            <p className="mt-2 text-caption text-ink-muted">
              {isTr
                ? "Destekleyen tarayıcılarda (beforeinstallprompt) · tek dokunuşla yükleme veya kapatma."
                : "Supported browsers (beforeinstallprompt) · one-tap install or dismiss."}
            </p>
          </div>
          <div>
            <InstallPrompt locale={previewLocale} previewVariant="ios" />
            <p className="mt-2 text-caption text-ink-muted">
              {isTr
                ? "iOS Safari ipucu · paylaşım menüsü üzerinden ana ekrana ekleme."
                : "iOS Safari hint · Add to Home Screen via the Share menu."}
            </p>
          </div>
        </div>
      </div>

      {/* Layout Shell + Bottom Nav mobile preview mirroring 02-home.png */}
      <div className="mt-10 border-t border-border pt-8">
        <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-4">
          06 &nbsp; LAYOUT SHELL &amp; BOTTOM NAVIGATION (02-HOME.PNG DIRECTION)
        </p>
        <div className="mx-auto max-w-[390px]">
          <SiteShell
            locale={previewLocale}
            activeTab={activeTab}
            previewMode
            onPreviewLocaleChange={setPreviewLocale}
            onPreviewTabSelect={setActiveTab}
          >
            <div className="space-y-5">
              <div>
                <h4 className="text-display-h1 text-ink">
                  {isTr ? "Mardin'in taşları konuşuyor" : "The stones of Mardin speak"}
                </h4>
                <p className="mt-2 text-base text-ink-muted">
                  {isTr
                    ? "Şehri dinle, taşın izini sür."
                    : "Listen to the city, follow the stone."}
                </p>
              </div>

              <div className="aspect-[16/9] overflow-hidden rounded-[8px] border border-border/70">
                <PlaceImagePlaceholder
                  label={isTr ? "Nötr şehir görseli yer tutucusu" : "Neutral city visual placeholder"}
                />
              </div>

              <CategoryFilterBar
                locale={previewLocale}
                selected={selectedCategory}
                onSelect={setSelectedCategory}
              />

              <div className="flex items-baseline justify-between">
                <h5 className="text-display-h3 text-ink">
                  {isTr ? "Yapıları keşfet" : "Explore places"}
                </h5>
                <span className="text-caption tabular-nums text-ink-muted">
                  {isTr ? "2 yapı" : "2 places"}
                </span>
              </div>

              <div className="space-y-4">
                <PlaceCard
                  title={isTr ? "Örnek Yapı 1" : "Sample Place 1"}
                  category="MADRASA"
                  locale={previewLocale}
                  period={isTr ? "Örnek dönem" : "Sample period"}
                />
                <PlaceCard
                  title={isTr ? "Örnek Yapı 2" : "Sample Place 2"}
                  category="MONASTERY"
                  locale={previewLocale}
                  period={isTr ? "Örnek dönem" : "Sample period"}
                  isMachineTranslated={!isTr}
                />
              </div>
            </div>
          </SiteShell>
        </div>
      </div>
    </div>
  );
}

export function StyleguideShowcase({ locale }: { locale: Locale }) {
  return (
    <div className="space-y-10">
      <ThemeComponentsBlock theme="light" locale={locale} />
      <ThemeComponentsBlock theme="dark" locale={locale} />
    </div>
  );
}
