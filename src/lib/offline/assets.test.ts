import { describe, expect, it } from "vitest";
import { collectStaticClosure, extractCssUrls, extractStaticUrls, normalizeStaticPath, unreferencedStatic } from "./assets";

const HTML = `<!DOCTYPE html><html lang="tr"><head>
<link rel="preload" href="/_next/static/media/8a1b2c3d-s.p.woff2" as="font" crossorigin="" type="font/woff2"/>
<link rel="stylesheet" href="/_next/static/chunks/0f1e2d3c4b5a.css?dpl=dpl_123" data-precedence="next"/>
<script src="/_next/static/chunks/aa11bb22cc33.js?dpl=dpl_123" async=""></script>
<script src="/_next/static/chunks/aa11bb22cc33.js?dpl=dpl_123" async=""></script>
<link rel="icon" href="/icons/icon-192.png"/>
</head><body>
<script>self.__next_f.push([1,"5:I[\\"1234\\",[\\"static/chunks/dd44ee55.js\\",\\"static/chunks/ff66.js\\"],\\"AudioPlayer\\"]\n"])</script>
<script>self.__next_f.push([1,"later \\"/_next/static/chunks/ab12.js\\" and static/css/page-ab12.css here"])</script>
</body></html>`;

describe("extractStaticUrls", () => {
  it("finds scripts, stylesheets and fonts, without the query string and without duplicates", () => {
    const found = extractStaticUrls(HTML);
    expect(found).toContain("/_next/static/media/8a1b2c3d-s.p.woff2");
    expect(found).toContain("/_next/static/chunks/0f1e2d3c4b5a.css");
    expect(found.filter((p) => p === "/_next/static/chunks/aa11bb22cc33.js")).toHaveLength(1);
  });

  it("finds chunk names inside the page's data stream and makes them absolute", () => {
    const found = extractStaticUrls(HTML);
    expect(found).toContain("/_next/static/chunks/dd44ee55.js");
    expect(found).toContain("/_next/static/chunks/ff66.js");
    expect(found).toContain("/_next/static/chunks/ab12.js");
    expect(found).toContain("/_next/static/css/page-ab12.css");
  });

  it("does not list the tail of an absolute path a second time, and ignores other files", () => {
    const found = extractStaticUrls(HTML);
    expect(found.some((p) => p.startsWith("/_next/static/static/"))).toBe(false);
    expect(found).not.toContain("/icons/icon-192.png");
    expect(found.every((p) => p.startsWith("/_next/static/"))).toBe(true);
  });

  it("reads font urls out of a stylesheet", () => {
    const css = `@font-face{font-family:Lora;src:url(/_next/static/media/lora-latin.woff2) format("woff2")}
@font-face{font-family:Inter;src:url("/_next/static/media/inter-latin-ext.woff2")}`;
    expect(extractStaticUrls(css)).toEqual(["/_next/static/media/lora-latin.woff2", "/_next/static/media/inter-latin-ext.woff2"]);
  });

  it("is empty for text with no static files", () => {
    expect(extractStaticUrls("")).toEqual([]);
    expect(extractStaticUrls("<p>/_next/ is a folder and static/ is a word</p>")).toEqual([]);
  });
});

describe("extractStaticUrls: Google addresses (T33)", () => {
  it("the Street View embed address in a page's data is never taken for a file to save", () => {
    const html = [
      '<script src="/_next/static/chunks/app-1a2b.js" async></script>',
      // The server component hands this address to the client component, so it appears in the page's data stream.
      '<script>self.__next_f.push([1,"{\\"embedUrl\\":\\"https://www.google.com/maps/embed/v1/streetview?key=test-embed-key&pano=7NhGKbSm5N2tGJ5Sx2SKRg&heading=1\\"}"])</script>',
    ].join("");
    expect(extractStaticUrls(html)).toEqual(["/_next/static/chunks/app-1a2b.js"]);
  });
});

describe("normalizeStaticPath", () => {
  it("drops query and hash", () => {
    expect(normalizeStaticPath("/_next/static/a.js?dpl=1")).toBe("/_next/static/a.js");
    expect(normalizeStaticPath("/_next/static/a.js#x")).toBe("/_next/static/a.js");
    expect(normalizeStaticPath("/_next/static/a.js")).toBe("/_next/static/a.js");
  });
});

describe("unreferencedStatic", () => {
  it("returns the cached static files nothing refers to", () => {
    const cached = ["/_next/static/chunks/old.js", "/_next/static/chunks/new.js", "/_next/static/media/f.woff2"];
    expect(unreferencedStatic(cached, ["/_next/static/chunks/new.js", "/_next/static/media/f.woff2"])).toEqual(["/_next/static/chunks/old.js"]);
  });

  it("compares without query strings", () => {
    expect(unreferencedStatic(["/_next/static/a.js?dpl=1"], ["/_next/static/a.js"])).toEqual([]);
  });

  it("never lists something that is not a static file (icons, the manifest)", () => {
    expect(unreferencedStatic(["/icons/icon-192.png", "/manifest.webmanifest"], [])).toEqual([]);
  });

  it("with nothing referenced, every static file is unreferenced", () => {
    expect(unreferencedStatic(["/_next/static/a.js"], [])).toEqual(["/_next/static/a.js"]);
  });
});

describe("extractStaticUrls: exact matching", () => {
  it("does not take a comma-separated neighbour as part of the path", () => {
    expect(extractStaticUrls('["/_next/static/chunks/a.js","/_next/static/chunks/b.js"]')).toEqual([
      "/_next/static/chunks/a.js",
      "/_next/static/chunks/b.js",
    ]);
    expect(extractStaticUrls("/_next/static/chunks/a.js,/_next/static/chunks/b.js")).toEqual([
      "/_next/static/chunks/a.js",
      "/_next/static/chunks/b.js",
    ]);
  });

  it("needs a real dot before the extension", () => {
    expect(extractStaticUrls("/_next/static/chunks/abcXjs and /_next/static/chunks/ab-c.js")).toEqual(["/_next/static/chunks/ab-c.js"]);
  });
});

describe("extractCssUrls", () => {
  const CSS_URL = "https://mag.example/_next/static/chunks/app.css";

  it("resolves absolute and relative references against the stylesheet", () => {
    const css = `@font-face{src:url(/_next/static/media/a.woff2) format("woff2")}
      .x{background:url("../media/b.png?v=1")} .y{background:url('./c.svg')}`;
    expect(extractCssUrls(css, CSS_URL)).toEqual([
      "/_next/static/media/a.woff2",
      "/_next/static/media/b.png",
      "/_next/static/chunks/c.svg",
    ]);
  });

  it("skips data URLs, fragments, other origins and files outside the static folder", () => {
    const css = `a{background:url(data:image/png;base64,AAAA)} b{filter:url(#blur)}
      c{background:url(https://cdn.example/x.png)} d{background:url(/icons/icon-192.png)}`;
    expect(extractCssUrls(css, CSS_URL)).toEqual([]);
  });

  it("de-duplicates and survives a bad stylesheet URL", () => {
    expect(extractCssUrls("a{b:url(/_next/static/media/a.woff2)} c{d:url(/_next/static/media/a.woff2)}", CSS_URL)).toHaveLength(1);
    expect(extractCssUrls("a{b:url(/_next/static/media/a.woff2)}", "not a url")).toEqual([]);
  });
});

describe("collectStaticClosure", () => {
  const files: Record<string, string> = {
    "/_next/static/chunks/main.js": 'load("static/chunks/map.js"); other("/_next/static/css/app.css")',
    "/_next/static/chunks/map.js": 'import("static/chunks/leaflet.js")',
    "/_next/static/chunks/leaflet.js": "// no more references",
    "/_next/static/css/app.css": "@font-face{src:url(../media/font.woff2)}",
  };
  const read = async (path: string): Promise<string | null> => files[path] ?? null;

  it("follows references from script to script and from a stylesheet to its fonts", async () => {
    const all = await collectStaticClosure(["/_next/static/chunks/main.js?dpl=1"], read);
    expect(all.sort()).toEqual(
      [
        "/_next/static/chunks/main.js",
        "/_next/static/chunks/map.js",
        "/_next/static/chunks/leaflet.js",
        "/_next/static/css/app.css",
        "/_next/static/media/font.woff2",
      ].sort(),
    );
  });

  it("lists a file it cannot read but does not fail", async () => {
    const all = await collectStaticClosure(["/_next/static/chunks/missing.js"], read);
    expect(all).toEqual(["/_next/static/chunks/missing.js"]);
  });

  it("survives a reader that throws and reference cycles", async () => {
    const cyclic: Record<string, string> = {
      "/_next/static/chunks/a.js": 'x("static/chunks/b.js")',
      "/_next/static/chunks/b.js": 'x("static/chunks/a.js")',
    };
    const all = await collectStaticClosure(["/_next/static/chunks/a.js", "/_next/static/chunks/boom.js"], async (path) => {
      if (path.endsWith("boom.js")) throw new Error("network");
      return cyclic[path] ?? null;
    });
    expect(all.sort()).toEqual(["/_next/static/chunks/a.js", "/_next/static/chunks/b.js", "/_next/static/chunks/boom.js"]);
  });

  it("stops at the limit", async () => {
    const many = Array.from({ length: 50 }, (_, i) => `/_next/static/chunks/c${i}.js`);
    expect(await collectStaticClosure(many, read, 10)).toHaveLength(10);
  });

  it("ignores anything outside the static folder", async () => {
    expect(await collectStaticClosure(["/icons/icon-192.png", "/api/offline/manifest"], read)).toEqual([]);
  });
});
