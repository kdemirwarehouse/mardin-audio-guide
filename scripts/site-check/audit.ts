import { load } from "cheerio";

import { getSiteCopy } from "../../src/app/(site)/[locale]/_lib/copy";
import { defaultLocale, isLocale, locales, type Locale } from "../../src/lib/i18n/config";
import { assertEnglishOutput } from "../../src/lib/translation/language-guard";
import { TranslationError, type TranslatableText } from "../../src/lib/translation/types";

export const liveSite = "https://mardin-audio-guide.vercel.app";

interface Check {
  label: string;
  level: "ok" | "warning" | "error";
}

interface PlacePage {
  status: Check;
  content?: TranslatableText & {
    audio: string | undefined;
    cover: boolean;
    sources: boolean;
  };
}

interface AuditRow {
  slug: string;
  locale: Locale;
  checks: (Check | null)[];
}

export interface SiteAudit {
  site?: string;
  slugs: string[];
  rows: AuditRow[];
  problem?: string;
  warnings?: string[];
}

type Get = (url: URL, init?: RequestInit) => Promise<Response>;

const ok = (label: string): Check => ({ label, level: "ok" });
const warn = (label: string): Check => ({ label, level: "warning" });
const fail = (label: string): Check => ({ label, level: "error" });
const presence = (present: boolean): Check => ok(present ? "var" : "yok");
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

async function discardBody(response: Response): Promise<Response> {
  await response.body?.cancel().catch(() => {});
  return response;
}

function siteOrigin(value: string): string | undefined {
  if (!URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return;
  return url.origin;
}

function collectSlugs(hrefs: string[], base: URL, allowOtherOrigin = false): Set<string> {
  const slugs = new Set<string>();
  for (const href of hrefs) {
    if (!URL.canParse(href, base)) continue;
    const url = new URL(href, base);
    if (!allowOtherOrigin && url.origin !== base.origin) continue;
    const match = url.pathname.match(/^\/([^/]+)\/places\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
    if (match && isLocale(match[1])) slugs.add(match[2]);
  }
  return slugs;
}

async function readDiscoverySource(
  get: Get,
  url: URL,
  label: string,
  read: (html: string) => Set<string> | undefined,
): Promise<{ slugs: Set<string> } | { warning: string }> {
  try {
    const response = await get(url);
    if (response.status !== 200) {
      await discardBody(response);
      return { warning: `${label} HTTP ${response.status} döndü.` };
    }
    const slugs = read(await response.text());
    return slugs ? { slugs } : { warning: `${label} içindeki yapı listesi okunamadı.` };
  } catch {
    return { warning: `${label} okunamadı.` };
  }
}

async function discoverSlugs(get: Get, site: string) {
  const sitemapUrl = new URL("/sitemap.xml", site);
  const homeUrl = new URL(`/${defaultLocale}`, site);
  const [sitemap, home] = await Promise.all([
    readDiscoverySource(get, sitemapUrl, "sitemap.xml", (xml) => {
      const $ = load(xml, { xml: true });
      const urlset = $("urlset");
      if (!urlset.length) return;
      const hrefs = urlset.find("url > loc").map((_, loc) => $(loc).text().trim()).get();
      // Preview sitemaps can use the production hostname. Probe each path on the selected site.
      return collectSlugs(hrefs, sitemapUrl, true);
    }),
    readDiscoverySource(get, homeUrl, "Ana sayfa", (html) => {
      const $ = load(html);
      const catalog = $('main section[aria-labelledby="home-places-heading"]').first();
      if (!catalog.length) return;
      const hrefs = catalog.find("a[href]").map((_, link) => $(link).attr("href")).get();
      return collectSlugs(hrefs, homeUrl);
    }),
  ]);

  const warnings: string[] = [];
  if ("warning" in sitemap) warnings.push(sitemap.warning);
  if ("warning" in home) warnings.push(home.warning);
  if ("slugs" in sitemap && "slugs" in home) {
    const sitemapOnly = [...sitemap.slugs].filter((slug) => !home.slugs.has(slug)).sort();
    const homeOnly = [...home.slugs].filter((slug) => !sitemap.slugs.has(slug)).sort();
    if (sitemapOnly.length || homeOnly.length) {
      warnings.push(
        `Yapı listeleri farklı. Yalnızca sitemap.xml: ${sitemapOnly.join(", ") || "yok"}. ` +
        `Yalnızca ana sayfa: ${homeOnly.join(", ") || "yok"}.`,
      );
    }
  }

  const slugs = [...new Set([
    ...("slugs" in sitemap ? sitemap.slugs : []),
    ...("slugs" in home ? home.slugs : []),
  ])].sort();
  const problem = slugs.length ? undefined : "sitemap.xml ve ana sayfa listesinde yayımlanmış yapı bulunamadı.";
  return { slugs, problem, warnings };
}

function readPlace(html: string, locale: Locale): PlacePage {
  const $ = load(html);
  const article = $("main article").first();
  if ($("html").attr("lang") !== locale || !article.find("h1").length) {
    return { status: fail("Yapı sayfası bulunamadı") };
  }

  article.find('script, style, template, [hidden], [aria-hidden="true"], .hidden, .sr-only').remove();
  // Match PlaceDetailView's rendered summary and MarkdownContent within the article.
  const body = article.find("div.space-y-4.text-body.text-ink").first();
  const summary = normalize(article.find('p[class~="text-[17px]"]').first().text()) || null;
  const periodLine = normalize(article.find("header p.text-sm.leading-5.text-ink-muted").first().text());
  const periodPrefix = getSiteCopy(locale).place.periodPrefix;
  const period = periodLine.startsWith(periodPrefix) ? periodLine.slice(periodPrefix.length).trim() : periodLine;
  body.find("p, li, h2, h3, h4, br").after(" ");
  return {
    status: ok("200"),
    content: {
      title: normalize(article.find("h1").first().text()),
      period: period || null,
      body: normalize(body.text()),
      summary,
      audio: article.find("audio[src], audio source[src]").first().attr("src")?.trim(),
      cover: Boolean(article.children("div").first().find("img[src]").first().attr("src")?.trim()),
      sources: article.find('section[aria-labelledby="place-sources-heading"] ol > li')
        .toArray().some((item) => normalize($(item).text()).length > 0),
    },
  };
}

async function checkPage(get: Get, url: URL, locale: Locale): Promise<PlacePage> {
  try {
    const response = await get(url, { headers: { Accept: "text/html" } });
    if (response.status !== 200) {
      await discardBody(response);
      return { status: fail(`HTTP ${response.status}`) };
    }
    return readPlace(await response.text(), locale);
  } catch {
    return { status: fail("Sayfa okunamadı") };
  }
}

async function checkAudio(get: Get, pageUrl: URL, src: string | undefined): Promise<Check> {
  if (!src) return warn("yok");
  try {
    const audioUrl = new URL(src, pageUrl);
    if (audioUrl.protocol !== "https:" && audioUrl.protocol !== "http:") return fail("Geçersiz adres");
    // A normal GET checks what the player requests. Discard the body after reading the headers.
    const response = await get(audioUrl, { redirect: "follow" }).then(discardBody);
    return response.status === 200 ? ok("var (200)") : fail(`var (HTTP ${response.status})`);
  } catch {
    return fail("var (erişilemedi)");
  }
}

async function checkQr(get: Get, qrUrl: URL, expected: URL, locale: Locale): Promise<Check> {
  try {
    const response = await get(qrUrl, { headers: { "Accept-Language": locale } }).then(discardBody);
    if (![301, 302, 303, 307, 308].includes(response.status)) return fail(`HTTP ${response.status}`);
    const location = response.headers.get("location");
    return location && new URL(location, qrUrl).href === expected.href
      ? ok(String(response.status))
      : fail("Yanlış hedef");
  } catch {
    return fail("Yönlendirme okunamadı");
  }
}

type TextField = "title" | "period" | "body" | "summary";

function checkEnglish(field: TextField, text: string | null, turkish: string | null, required: boolean): Check {
  if (!text) return required ? fail("yok") : ok("yok");
  const empty: TranslatableText = { title: "", period: null, body: "", summary: null };
  try {
    // Apply the guard separately so the report identifies which field still reads as Turkish.
    assertEnglishOutput({ ...empty, [field]: turkish ?? empty[field] }, { ...empty, [field]: text });
    return ok("İngilizce");
  } catch (error) {
    if (error instanceof TranslationError && error.code === "BAD_OUTPUT") return fail("Türkçe");
    throw error;
  }
}

export async function auditSite(siteUrl: string, fetcher: typeof fetch): Promise<SiteAudit> {
  const site = siteOrigin(siteUrl);
  if (!site) return { slugs: [], rows: [], problem: "SITE_URL bir HTTP(S) site adresi olmalı." };

  const get: Get = (url, init) => fetcher(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    ...init,
  });
  const { slugs, problem, warnings } = await discoverSlugs(get, site);
  const rows: AuditRow[] = [];
  for (const slug of slugs) {
    const pages = await Promise.all(locales.map(async (locale) => {
      const url = new URL(`/${locale}/places/${slug}`, site);
      return { locale, url, page: await checkPage(get, url, locale) };
    }));
    const turkish = pages.find(({ locale }) => locale === "tr")?.page.content;
    const qrUrl = new URL(`/p/${slug}`, site);

    const placeRows = await Promise.all(pages.map(async ({ locale, url, page }): Promise<AuditRow> => {
      const { status, content } = page;
      const [qr, audio] = await Promise.all([
        checkQr(get, qrUrl, url, locale),
        content ? checkAudio(get, url, content.audio) : null,
      ]);
      if (!content) return { slug, locale, checks: [status, null, null, null, null, null, null, null, qr] };

      const title = locale === "en"
        ? checkEnglish("title", content.title, turkish?.title ?? null, true)
        : content.title ? ok("var") : fail("yok");
      const period = locale === "en"
        ? checkEnglish("period", content.period, turkish?.period ?? null, Boolean(turkish?.period))
        : presence(Boolean(content.period));
      const body = locale === "en"
        ? checkEnglish("body", content.body, turkish?.body ?? null, true)
        : content.body ? ok("var") : fail("yok");
      const summary = locale === "en"
        ? checkEnglish("summary", content.summary, turkish?.summary ?? null, Boolean(turkish?.summary))
        : presence(Boolean(content.summary));
      const sources = content.sources ? ok("var") : fail("yok");
      return { slug, locale, checks: [status, title, period, body, summary, audio, presence(content.cover), sources, qr] };
    }));
    rows.push(...placeRows);
  }
  return { site, slugs, rows, problem, warnings };
}
