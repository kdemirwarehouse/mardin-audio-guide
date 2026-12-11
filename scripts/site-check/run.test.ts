import { mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { runSiteCheck } from "./run";

const site = "https://preview.example.test";
const slug = "ornek-yapi";

function mockSite({
  enTitle = "Example Site (Örnek Camii)",
  enPeriod = "Example period",
  sitemapSlugs = [slug],
  homeSlugs = [slug],
} = {}) {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    expect(url.origin).toBe(site);
    expect(init?.redirect).toBe("manual");

    if (url.pathname === "/sitemap.xml") {
      return new Response(`<urlset>${sitemapSlugs.map((slug) =>
        `<url><loc>https://canonical.example.test/tr/places/${slug}</loc></url>`,
      ).join("")}</urlset>`);
    }
    if (url.pathname === "/tr") {
      return new Response(`<main>
        <a href="/tr/places/disaridaki-baglanti">TODO</a>
        <section aria-labelledby="home-places-heading">
          <a href="https://external.example.test/tr/places/baska-site">TODO</a>
          ${homeSlugs.map((slug) => `<a href="/tr/places/${slug}">TODO</a>`).join("")}
        </section>
      </main>`);
    }
    if (url.pathname.startsWith("/p/")) {
      const locale = new Headers(init?.headers).get("accept-language");
      return new Response(null, {
        status: 307,
        headers: { Location: `/${locale}/places/${url.pathname.slice(3)}` },
      });
    }

    const [, locale] = url.pathname.split("/");
    const isEnglish = locale === "en";
    return new Response(`<html lang="${locale}"><main><article>
      <header>
        <p class="text-sm leading-5 text-ink-muted">${isEnglish ? `Period: ${enPeriod}` : "Dönem: Örnek dönem"}</p>
        <h1>${isEnglish ? enTitle : "Örnek Camii"}</h1>
      </header>
      <div class="space-y-4 text-body text-ink"><p>${isEnglish ? "English placeholder." : "Türkçe yer tutucu."}</p></div>
      <section aria-labelledby="place-sources-heading"><ol><li>TODO</li></ol></section>
    </article></main></html>`);
  });
}

async function runWithMock(fetcher: typeof fetch) {
  const directory = await mkdtemp(join(tmpdir(), "mag-site-check-v2-"));
  const path = join(directory, "site-check.md");
  try {
    const code = await runSiteCheck({ siteUrl: site, fetcher, path, log: vi.fn() });
    return { code, report: await readFile(path, "utf8") };
  } finally {
    await rm(path, { force: true });
    await rmdir(directory);
  }
}

describe("site:check title, period and discovery", () => {
  it.each([
    { enTitle: "Örnek Camii", expected: "Hata (Türkçe) | İngilizce" },
    { enPeriod: "Örnek dönem", expected: "İngilizce | Hata (Türkçe)" },
  ])("reports the Turkish field with $expected", async ({ expected, ...options }) => {
    const { code, report } = await runWithMock(mockSite(options));

    expect(code).toBe(1);
    expect(report).toContain(`| ${slug} | EN | 200 | ${expected} | İngilizce | yok | Uyarı (yok) |`);
    expect(report).toContain("1 hata, 2 uyarı.");
  });

  it("audits both lists, deduplicates their overlap and exits zero for warnings", async () => {
    const fetcher = mockSite({
      sitemapSlugs: [slug, "site-haritasindaki-yapi"],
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
});
