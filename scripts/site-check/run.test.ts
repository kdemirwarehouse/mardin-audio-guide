import { mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { runSiteCheck } from "./run";

const site = "https://preview.example.test";
const slug = "ornek-yapi";
const turkishBody = "Bu örnek, bir dil testi için hazırlanmış geçici bir metindir ve gerçek bilgi içermez.";
const englishBody = "The example from Şar Mahallesi contains placeholder text &amp; an ordinary sample sentence.";
const turkishSummary = "Bu özet bir dil testi için hazırlanmıştır.";
const englishSummary = "This short summary introduces the example.";

function placeHtml(locale: "tr" | "en", {
  title = locale === "tr" ? "Örnek Camii" : "Example Mosque (Örnek Camii)",
  period = locale === "tr" ? "Örnek dönem" : "Example period",
  body = locale === "tr" ? turkishBody : englishBody,
  summary = locale === "tr" ? turkishSummary : englishSummary,
  audio = locale === "tr"
    ? '<audio src="/audio/tr.mp3"></audio>'
    : '<audio><source src="/audio/en.mp3" type="audio/mpeg"></audio>',
  sources = '<ol><li><a href="https://reference.example.test">TODO</a></li></ol>',
  cover = '<svg role="img"></svg>',
} = {}) {
  return `<!doctype html><html lang="${locale}"><body><main><article>
    <div class="sm:px-6"><div>${cover}<nav>TODO</nav></div></div>
    <div>
      <header>
        <p class="text-sm leading-5 text-ink-muted">${locale === "tr" ? "Dönem:" : "Period:"} ${period}</p>
        <h1>${title}</h1>
      </header>
      ${audio}
      ${summary ? `<p class="text-[17px] leading-[28px] text-ink-muted">${summary}</p>` : ""}
      <div class="space-y-4 text-body text-ink"><p>${body}</p></div>
      <section aria-labelledby="place-sources-heading">${sources}</section>
    </div>
  </article></main>
  <script type="application/json">"${turkishBody}"</script>
  </body></html>`;
}

function mockSite({
  trPage = placeHtml("tr"),
  enPage = placeHtml("en"),
  enAudioStatus = 200,
  enQrLocale = "en",
  sitemapPaths = ["/tr", `/tr/places/${slug}`, `/en/places/${slug}`],
  homeSlugs = [slug],
} = {}) {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    expect(url.origin).toBe(site);
    const headers = new Headers(init?.headers);
    expect(headers.has("authorization")).toBe(false);
    expect(headers.has("cookie")).toBe(false);

    switch (url.pathname) {
      case "/sitemap.xml":
        return new Response(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          ${sitemapPaths.map((path) => `<url><loc>https://canonical.example.test${path}</loc></url>`).join("")}
        </urlset>`);
      case "/tr":
        return new Response(`<main>
          <a href="/tr/places/disaridaki-baglanti">TODO</a>
          <section aria-labelledby="home-places-heading">
            <a href="https://external.example.test/tr/places/baska-site">TODO</a>
            ${homeSlugs.map((slug) => `<a href="/tr/places/${slug}">TODO</a>`).join("")}
          </section>
        </main>`);
      case "/audio/tr.mp3":
      case "/audio/en.mp3":
        expect(init?.method ?? "GET").toBe("GET");
        expect(headers.has("range")).toBe(false);
        return new Response("audio fixture", {
          status: url.pathname === "/audio/en.mp3" ? enAudioStatus : 200,
          headers: { "Content-Type": "audio/mpeg" },
        });
    }

    if (url.pathname.startsWith("/p/")) {
      expect(init?.redirect).toBe("manual");
      const locale = headers.get("accept-language");
      expect(["tr", "en"]).toContain(locale);
      const placeSlug = url.pathname.slice(3);
      const location = locale === "en" ? `/${enQrLocale}/places/${placeSlug}` : `${site}/tr/places/${placeSlug}`;
      return new Response(null, { status: 307, headers: { Location: location } });
    }
    if (url.pathname.startsWith("/tr/places/")) return new Response(trPage);
    if (url.pathname.startsWith("/en/places/")) return new Response(enPage);
    throw new Error(`Unexpected request for ${url.href}`);
  });
}

async function runWithMock(fetcher: typeof fetch) {
  const directory = await mkdtemp(join(tmpdir(), "mag-site-check-"));
  const path = join(directory, "site-check.md");
  const log = vi.fn();
  try {
    const code = await runSiteCheck({ siteUrl: site, fetcher, path, log });
    return { code, report: await readFile(path, "utf8"), log };
  } finally {
    await rm(path, { force: true });
    await rmdir(directory);
  }
}

describe("site:check", () => {
  it("audits both languages with an optional cover and logs the report totals", async () => {
    const fetcher = mockSite({ trPage: placeHtml("tr", { cover: '<img src="/cover.jpg">' }) });
    const { code, report, log } = await runWithMock(fetcher);

    expect(code).toBe(0);
    expect(fetcher).toHaveBeenCalledTimes(8);
    expect(report).toContain(`| ${slug} | TR | 200 | var | var | var | var | var (200) | var | var | 307 |`);
    expect(report).toContain(`| ${slug} | EN | 200 | İngilizce | İngilizce | İngilizce | İngilizce | var (200) | yok | var | 307 |`);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("1 yapı, 2 dil sayfası denetlendi. 0 hata, 0 uyarı."));
  });

  it.each([
    { field: "title", options: { title: "Örnek Camii" }, cells: "Hata (Türkçe) | İngilizce | İngilizce | İngilizce" },
    { field: "period", options: { period: "Örnek dönem" }, cells: "İngilizce | Hata (Türkçe) | İngilizce | İngilizce" },
    { field: "body", options: { body: `[EN] ${turkishBody}` }, cells: "İngilizce | İngilizce | Hata (Türkçe) | İngilizce" },
    { field: "summary", options: { summary: turkishSummary }, cells: "İngilizce | İngilizce | İngilizce | Hata (Türkçe)" },
  ])("identifies a Turkish EN $field", async ({ options, cells }) => {
    const { code, report } = await runWithMock(mockSite({ enPage: placeHtml("en", options) }));

    expect(code).toBe(1);
    expect(report).toContain(`| ${slug} | EN | 200 | ${cells} | var (200) |`);
    expect(report).toContain("1 hata, 0 uyarı.");
  });

  it("reports non-200 audio, hidden sources and the wrong QR target as errors", async () => {
    const fetcher = mockSite({
      enPage: placeHtml("en", { sources: "<ol hidden><li>TODO</li></ol>" }),
      enAudioStatus: 404,
      enQrLocale: "tr",
    });
    const { code, report } = await runWithMock(fetcher);

    expect(code).toBe(1);
    expect(report).toContain("| Hata (var (HTTP 404)) | yok | Hata (yok) | Hata (Yanlış hedef) |");
    expect(report).toContain("3 hata, 0 uyarı.");
  });

  it("reports a missing EN summary as an error and missing audio as a warning", async () => {
    const fetcher = mockSite({ enPage: placeHtml("en", { summary: "", audio: "" }) });
    const { code, report } = await runWithMock(fetcher);

    expect(code).toBe(1);
    expect(report).toContain(`| ${slug} | EN | 200 | İngilizce | İngilizce | İngilizce | Hata (yok) | Uyarı (yok) |`);
    expect(report).toContain("1 hata, 1 uyarı.");
  });

  it("audits the union of both lists in both languages and exits zero for warnings", async () => {
    const fetcher = mockSite({
      trPage: placeHtml("tr", { audio: "" }),
      enPage: placeHtml("en", { audio: "" }),
      sitemapPaths: [`/tr/places/${slug}`, "/tr/places/site-haritasindaki-yapi"],
      homeSlugs: [slug, "ana-sayfadaki-yapi"],
    });
    const { code, report } = await runWithMock(fetcher);

    expect(code).toBe(0);
    expect(fetcher).toHaveBeenCalledTimes(14);
    expect(report).toContain("Yalnızca sitemap.xml: site-haritasindaki-yapi. Yalnızca ana sayfa: ana-sayfadaki-yapi.");
    expect(report).toContain("| ana-sayfadaki-yapi | EN | 200 | İngilizce | İngilizce |");
    expect(report).toContain("| site-haritasindaki-yapi | EN | 200 | İngilizce | İngilizce |");
    expect(report).toContain("3 yapı, 6 dil sayfası denetlendi. 0 hata, 7 uyarı.");
  });

  it("checks both discovery sources and fails when neither lists a place", async () => {
    const fetcher = mockSite({ sitemapPaths: ["/tr", "/en"], homeSlugs: [] });
    const { code, report } = await runWithMock(fetcher);

    expect(code).toBe(1);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(report).toContain("Hata: sitemap.xml ve ana sayfa listesinde yayımlanmış yapı bulunamadı.");
    expect(report).toContain("0 yapı, 0 dil sayfası denetlendi. 1 hata, 0 uyarı.");
  });
});
