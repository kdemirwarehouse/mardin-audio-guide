import { mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runSiteCheck } from "../scripts/site-check/run";

const site = "https://preview.example.test";
const slug = "ornek-yapi";
const turkishBody = "Bu örnek, bir dil testi için hazırlanmış geçici bir metindir ve gerçek bilgi içermez.";
const englishBody = "The example from Şar Mahallesi contains placeholder text &amp; an ordinary sample sentence.";
const turkishSummary = "Bu özet bir dil testi için hazırlanmıştır.";
const englishSummary = "This short summary introduces the example.";

function placeHtml(locale: "tr" | "en", {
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
      <header><h1>Örnek Yapı</h1></header>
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
  enQrPath = `/en/places/${slug}`,
  sitemapPaths = ["/tr", `/tr/places/${slug}`, `/en/places/${slug}`],
} = {}) {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    expect(url.origin).toBe(site);
    const headers = new Headers(init?.headers);
    expect(headers.has("authorization")).toBe(false);
    expect(headers.has("cookie")).toBe(false);

    switch (url.pathname) {
      case "/sitemap.xml":
        // A preview can advertise its canonical production domain in the sitemap.
        return new Response(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          ${sitemapPaths.map((path) => `<url><loc>https://canonical.example.test${path}</loc></url>`).join("")}
        </urlset>`);
      case `/tr/places/${slug}`:
        return new Response(trPage);
      case `/en/places/${slug}`:
        return new Response(enPage);
      case "/audio/tr.mp3":
      case "/audio/en.mp3":
        expect(init?.method ?? "GET").toBe("GET");
        expect(headers.has("range")).toBe(false);
        return new Response("audio fixture", {
          status: url.pathname === "/audio/en.mp3" ? enAudioStatus : 200,
          headers: { "Content-Type": "audio/mpeg" },
        });
      case `/p/${slug}`: {
        expect(init?.redirect).toBe("manual");
        const locale = headers.get("accept-language");
        expect(["tr", "en"]).toContain(locale);
        const location = locale === "en" ? enQrPath : `${site}/tr/places/${slug}`;
        return new Response(null, { status: 307, headers: { Location: location } });
      }
      default:
        throw new Error(`Unexpected request for ${url.href}`);
    }
  });
}

describe("site:check", () => {
  let directory: string;
  let path: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "mag-site-check-"));
    path = join(directory, "site-check.md");
  });

  afterEach(async () => {
    await rm(path, { force: true });
    await rmdir(directory);
  });

  it("checks both languages, deduplicates the slug and passes with a missing cover", async () => {
    const fetcher = mockSite({ trPage: placeHtml("tr", { cover: '<img src="/cover.jpg">' }) });
    const log = vi.fn();
    const code = await runSiteCheck({ siteUrl: site, fetcher, path, log });

    expect(code).toBe(0);
    expect(fetcher).toHaveBeenCalledTimes(7);
    const report = await readFile(path, "utf8");
    expect(report).toContain(`| ${slug} | TR | 200 | var | var | var (200) | var | var | 307 |`);
    expect(report).toContain(`| ${slug} | EN | 200 | İngilizce | İngilizce | var (200) | yok | var | 307 |`);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("1 yapı, 2 dil sayfası denetlendi. 0 hata."));
  });

  it("flags a Turkish EN body while the English summary still passes", async () => {
    const fetcher = mockSite({ enPage: placeHtml("en", { body: `[EN] ${turkishBody}` }) });
    expect(await runSiteCheck({ siteUrl: site, fetcher, path, log: vi.fn() })).toBe(1);
    expect(await readFile(path, "utf8")).toContain(
      `| ${slug} | EN | 200 | Hata (Türkçe) | İngilizce | var (200) | yok | var | 307 |`,
    );
  });

  it("reports a Turkish EN summary, non-200 audio, hidden sources and wrong QR target", async () => {
    const fetcher = mockSite({
      enPage: placeHtml("en", { summary: turkishSummary, sources: "<ol hidden><li>TODO</li></ol>" }),
      enAudioStatus: 404,
      enQrPath: `/tr/places/${slug}`,
    });
    expect(await runSiteCheck({ siteUrl: site, fetcher, path, log: vi.fn() })).toBe(1);
    expect(await readFile(path, "utf8")).toContain(
      `| ${slug} | EN | 200 | İngilizce | Hata (Türkçe) | Hata (var (HTTP 404)) | yok | Hata (yok) | Hata (Yanlış hedef) |`,
    );
  });

  it("opens EN even when the sitemap only lists the TR page", async () => {
    const fetcher = mockSite({
      enPage: placeHtml("en", { summary: "", audio: "" }),
      sitemapPaths: [`/tr/places/${slug}`],
    });
    expect(await runSiteCheck({ siteUrl: site, fetcher, path, log: vi.fn() })).toBe(1);
    expect(await readFile(path, "utf8")).toContain(
      `| ${slug} | EN | 200 | İngilizce | Hata (yok) | Hata (yok) | yok | var | 307 |`,
    );
  });

  it("records a discovery error and fails when the sitemap contains no places", async () => {
    const fetcher = mockSite({ sitemapPaths: ["/tr", "/en"] });
    expect(await runSiteCheck({ siteUrl: site, fetcher, path, log: vi.fn() })).toBe(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await readFile(path, "utf8")).toContain("sitemap.xml dosyasında yayımlanmış yapı bulunamadı.");
  });
});
