import { describe, expect, test, vi } from "vitest";
import { cleanArtistHtml, evaluateLicense, importFromCommons, parseCommonsFileUrl } from "./commons";
import { ImageError } from "./types";
import { MAX_IMAGE_BYTES } from "./validate";

const FILE_URL = "https://commons.wikimedia.org/wiki/File:Mardin_Ulu_Camii.jpg";
const PICTURE = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Mardin_Ulu_Camii.jpg/1600px-Mardin_Ulu_Camii.jpg";
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 1, 2, 3]);

// A real answer of the Commons API (action=query, prop=imageinfo, iiurlwidth=1600) for File:Mardin_Ulu_Cami_DSCF0534.jpg,
// fetched 2026-12-10. The resized copy (`thumburl`) is on thumb.wikimedia.org, the original (`url`) on upload.wikimedia.org.
const REAL_ANSWER = {
  "batchcomplete": true,
  "query": {
    "normalized": [
      {
        "fromencoded": false,
        "from": "File:Mardin_Ulu_Cami_DSCF0534.jpg",
        "to": "File:Mardin Ulu Cami DSCF0534.jpg"
      }
    ],
    "pages": [
      {
        "pageid": 114363334,
        "ns": 6,
        "title": "File:Mardin Ulu Cami DSCF0534.jpg",
        "imagerepository": "local",
        "imageinfo": [
          {
            "thumburl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Mardin_Ulu_Cami_DSCF0534.jpg/1920px-Mardin_Ulu_Cami_DSCF0534.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "thumbwidth": 1600,
            "thumbheight": 1200,
            "responsiveUrls": {
              "2": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Mardin_Ulu_Cami_DSCF0534.jpg/3840px-Mardin_Ulu_Cami_DSCF0534.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"
            },
            "thumbattribs": {
              "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Mardin_Ulu_Cami_DSCF0534.jpg/1920px-Mardin_Ulu_Cami_DSCF0534.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
              "decoding": "async",
              "loading": "lazy",
              "width": 1600,
              "height": 1200,
              "srcset": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Mardin_Ulu_Cami_DSCF0534.jpg/3840px-Mardin_Ulu_Cami_DSCF0534.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail 2x"
            },
            "url": "https://upload.wikimedia.org/wikipedia/commons/6/60/Mardin_Ulu_Cami_DSCF0534.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
            "descriptionurl": "https://commons.wikimedia.org/wiki/File:Mardin_Ulu_Cami_DSCF0534.jpg",
            "descriptionshorturl": "https://commons.wikimedia.org/wiki/Special:Redirect/page/114363334",
            "extmetadata": {
              "Artist": {
                "value": "<a href=\"//commons.wikimedia.org/wiki/User:R_Prazeres\" title=\"User:R Prazeres\">R Prazeres</a>",
                "source": "commons-desc-page"
              },
              "LicenseShortName": {
                "value": "CC BY-SA 4.0",
                "source": "commons-desc-page",
                "hidden": ""
              },
              "License": {
                "value": "cc-by-sa-4.0",
                "source": "commons-templates",
                "hidden": ""
              }
            },
            "mime": "image/jpeg"
          }
        ]
      }
    ]
  }
};

function meta(over: { artist?: string; short?: string; license?: string } = {}) {
  return {
    Artist: { value: over.artist ?? '<a href="//commons.wikimedia.org/wiki/User:Ayse">Ayşe &amp; Co</a>' },
    LicenseShortName: { value: over.short ?? "CC BY-SA 4.0" },
    License: { value: over.license ?? "cc-by-sa-4.0" },
  };
}
function apiAnswer(info: Record<string, unknown> | null, page: Record<string, unknown> = {}) {
  const imageinfo = info === null ? undefined : [{ mime: "image/jpeg", thumburl: PICTURE, url: PICTURE, extmetadata: meta(), ...info }];
  return Response.json({ query: { pages: [{ title: "File:Mardin Ulu Camii.jpg", imageinfo, ...page }] } });
}
function server(routes: { api?: () => Response; picture?: () => Response } = {}) {
  const calls: string[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.startsWith("https://commons.wikimedia.org/w/api.php")) return (routes.api ?? (() => apiAnswer({})))();
    if (url === PICTURE) return (routes.picture ?? (() => new Response(JPEG, { headers: { "Content-Type": "image/jpeg" } })))();
    return new Response("unexpected host", { status: 200 });
  });
  return { calls, fetchImpl: fetchImpl as unknown as typeof fetch };
}
async function refusal(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ImageError);
    return (error as ImageError).message;
  }
  throw new Error("expected a refusal");
}

describe("parseCommonsFileUrl", () => {
  test("takes the file title from a file page link", () => {
    expect(parseCommonsFileUrl(FILE_URL)).toBe("File:Mardin Ulu Camii.jpg");
    expect(parseCommonsFileUrl("  https://commons.wikimedia.org/wiki/File:Kasimiye_%C5%9Fehir.jpg ")).toBe("File:Kasimiye şehir.jpg");
    expect(parseCommonsFileUrl("https://commons.wikimedia.org/w/index.php?title=File:A_b.png")).toBe("File:A b.png");
  });

  test.each([
    ["http (not https)", "http://commons.wikimedia.org/wiki/File:A.jpg"],
    ["another host", "https://example.org/wiki/File:A.jpg"],
    ["a look-alike suffix", "https://commons.wikimedia.org.evil.example/wiki/File:A.jpg"],
    ["a look-alike prefix", "https://evilcommons.wikimedia.org/wiki/File:A.jpg"],
    ["the host in the path", "https://evil.example/commons.wikimedia.org/wiki/File:A.jpg"],
    ["credentials trick", "https://commons.wikimedia.org@evil.example/wiki/File:A.jpg"],
    ["a port", "https://commons.wikimedia.org:8443/wiki/File:A.jpg"],
    ["an IP address", "https://127.0.0.1/wiki/File:A.jpg"],
    ["the mobile host", "https://commons.m.wikimedia.org/wiki/File:A.jpg"],
    ["upload host", "https://upload.wikimedia.org/wikipedia/commons/a/ab/A.jpg"],
    ["a page that is not a file", "https://commons.wikimedia.org/wiki/Category:Mardin"],
    ["no title", "https://commons.wikimedia.org/wiki/"],
    ["not a URL", "Mardin Ulu Camii"],
    ["empty", ""],
  ])("refuses %s", (_name, link) => {
    expect(() => parseCommonsFileUrl(link)).toThrow(ImageError);
  });
});

describe("cleanArtistHtml", () => {
  test("removes tags, decodes entities, keeps one short line", () => {
    expect(cleanArtistHtml('<a href="//x">Ayşe &amp; Co</a>')).toBe("Ayşe & Co");
    expect(cleanArtistHtml("<span>Ali</span><br/>\n  <b>Veli</b>")).toBe("Ali Veli");
    expect(cleanArtistHtml("Ça&#287;r&#x131; &nbsp;Y.")).toBe("Çağrı Y.");
  });

  test("scripts and markup that was escaped are not left as markup", () => {
    expect(cleanArtistHtml("Ali<script>alert(1)</script>")).toBe("Ali");
    const escaped = cleanArtistHtml("&lt;img src=x onerror=alert(1)&gt;Ali");
    expect(escaped).not.toMatch(/[<>]/);
    expect(cleanArtistHtml("a".repeat(400)).length).toBeLessThanOrEqual(100);
    expect(cleanArtistHtml("<div></div>")).toBe("");
  });
});

describe("evaluateLicense", () => {
  test.each([
    ["CC BY-SA 4.0", "cc-by-sa-4.0", "CC BY-SA 4.0", true],
    ["CC BY 3.0", "cc-by-3.0", "CC BY 3.0", true],
    ["CC BY-SA 2.5 it", "cc-by-sa-2.5-it", "CC BY-SA 2.5 IT", true],
    ["CC0", "cc0", "CC0", false],
    ["Public domain", "pd", "Kamu malı", false],
    ["PD-old-70", "pd-old-70", "Kamu malı", false],
  ])("accepts %s", (short, code, label, needsAuthor) => {
    expect(evaluateLicense(short, code)).toEqual({ label, needsAuthor });
  });

  test("refuses NC and ND with a message that names the reason", () => {
    expect(() => evaluateLicense("CC BY-NC 4.0", "cc-by-nc-4.0")).toThrow(/ticari kullanımı yasaklıyor \(NC\)/);
    expect(() => evaluateLicense("CC BY-NC-SA 3.0", "cc-by-nc-sa-3.0")).toThrow(/\(NC\)/);
    expect(() => evaluateLicense("CC BY-ND 2.0", "cc-by-nd-2.0")).toThrow(/değişiklik yapmayı yasaklıyor \(ND\)/);
    expect(() => evaluateLicense("CC BY-NC-ND 4.0", "")).toThrow(ImageError);
  });

  test("refuses everything else", () => {
    for (const [short, code] of [["GFDL", "gfd"], ["Fair use", "fair-use"], ["", ""], ["Attribution", "attribution"], ["CC BY-SA 4.0 <script>", ""]]) {
      expect(() => evaluateLicense(short!, code!)).toThrow(/kabul edilen listede değil/);
    }
    expect(() => evaluateLicense("Some <b>license</b>", "")).toThrow(expect.objectContaining({ message: expect.not.stringMatching(/[<>]/) }));
  });
});

describe("importFromCommons", () => {
  test("returns the picture, an automatic credit and the file page as source", async () => {
    const { fetchImpl, calls } = server();
    const result = await importFromCommons(FILE_URL, fetchImpl);
    expect(result.credit).toBe("Foto: Ayşe & Co, CC BY-SA 4.0, Wikimedia Commons");
    expect(result.sourceUrl).toBe("https://commons.wikimedia.org/wiki/File:Mardin_Ulu_Camii.jpg");
    expect(result.file).toMatchObject({ type: "image/jpeg", name: "Mardin Ulu Camii.jpg", size: JPEG.length });
    expect([...result.file.bytes]).toEqual([...JPEG]);
    expect(calls).toHaveLength(2);
    const api = new URL(calls[0]!);
    expect(api.searchParams.get("titles")).toBe("File:Mardin Ulu Camii.jpg");
    expect(api.searchParams.get("iiurlwidth")).toBe("1600");
  });

  test("never sends the pasted text anywhere: only the title travels, to the fixed API address", async () => {
    const { fetchImpl, calls } = server();
    await importFromCommons("https://commons.wikimedia.org/wiki/File:Mardin_Ulu_Camii.jpg?utm=x#top", fetchImpl);
    expect(calls.every((url) => url.startsWith("https://commons.wikimedia.org/w/api.php") || url === PICTURE)).toBe(true);
    expect(calls[0]).not.toContain("utm=x");
  });

  test("public domain and CC0 without an author are accepted; the credit has no author", async () => {
    const pd = server({ api: () => apiAnswer({ extmetadata: meta({ artist: "", short: "Public domain", license: "pd" }) }) });
    expect((await importFromCommons(FILE_URL, pd.fetchImpl)).credit).toBe("Foto: Wikimedia Commons, Kamu malı");
  });

  test("CC BY without a readable author is refused", async () => {
    const { fetchImpl } = server({ api: () => apiAnswer({ extmetadata: meta({ artist: "<span></span>" }) }) });
    expect(await refusal(importFromCommons(FILE_URL, fetchImpl))).toMatch(/Fotoğrafçının adı/);
  });

  test("the author's HTML never reaches the credit", async () => {
    const { fetchImpl } = server({ api: () => apiAnswer({ extmetadata: meta({ artist: '<img src=x onerror="alert(1)">Ali <b>Veli</b>' }) }) });
    const { credit } = await importFromCommons(FILE_URL, fetchImpl);
    expect(credit).toBe("Foto: Ali Veli, CC BY-SA 4.0, Wikimedia Commons");
  });

  test("NC and ND are refused before the picture is downloaded", async () => {
    for (const [short, license, text] of [["CC BY-NC 4.0", "cc-by-nc-4.0", /NC/], ["CC BY-ND 4.0", "cc-by-nd-4.0", /ND/]] as const) {
      const { fetchImpl, calls } = server({ api: () => apiAnswer({ extmetadata: meta({ short, license }) }) });
      expect(await refusal(importFromCommons(FILE_URL, fetchImpl))).toMatch(text);
      expect(calls).toHaveLength(1);
    }
  });

  test("a missing file, a non-photo type and a bad answer are refused", async () => {
    expect(await refusal(importFromCommons(FILE_URL, server({ api: () => apiAnswer(null, { missing: true }) }).fetchImpl))).toMatch(/bulunamadı/);
    expect(await refusal(importFromCommons(FILE_URL, server({ api: () => apiAnswer({ mime: "image/svg+xml" }) }).fetchImpl))).toMatch(/JPEG, PNG veya WebP/);
    expect(await refusal(importFromCommons(FILE_URL, server({ api: () => new Response("<html>", { status: 200 }) }).fetchImpl))).toMatch(/okunamadı/);
    expect(await refusal(importFromCommons(FILE_URL, server({ api: () => new Response("x", { status: 503 }) }).fetchImpl))).toMatch(/HTTP 503/);
  });

  test("a picture address on a foreign host is never requested", async () => {
    for (const evil of ["https://evil.example/x.jpg", "http://upload.wikimedia.org/x.jpg", "https://upload.wikimedia.org.evil.example/x.jpg", "https://127.0.0.1/x.jpg", "https://169.254.169.254/latest/meta-data", "https://upload.wikimedia.org:8080/x.jpg", "file:///etc/passwd"]) {
      const { fetchImpl, calls } = server({ api: () => apiAnswer({ thumburl: evil, url: evil }) });
      await refusal(importFromCommons(FILE_URL, fetchImpl));
      expect(calls).toHaveLength(1); // only the API call
    }
  });

  test("works with a real API answer: the resized copy comes from thumb.wikimedia.org", async () => {
    const thumb = REAL_ANSWER.query.pages[0]!.imageinfo[0]!.thumburl;
    expect(new URL(thumb).hostname).toBe("thumb.wikimedia.org");
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input));
      if (String(input).startsWith("https://commons.wikimedia.org/w/api.php")) return Response.json(REAL_ANSWER);
      return new Response(JPEG, { headers: { "Content-Type": "image/jpeg" } });
    }) as unknown as typeof fetch;
    const result = await importFromCommons("https://commons.wikimedia.org/wiki/File:Mardin_Ulu_Cami_DSCF0534.jpg", fetchImpl);
    expect(calls[1]).toBe(thumb);
    expect(result.credit).toBe("Foto: R Prazeres, CC BY-SA 4.0, Wikimedia Commons");
    expect(result.sourceUrl).toBe("https://commons.wikimedia.org/wiki/File:Mardin_Ulu_Cami_DSCF0534.jpg");
  });

  test("a refusal logs only the domain on the server and keeps it out of the user's message", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const evil = "https://evil.example/secret/path.jpg?token=abc";
      const { fetchImpl } = server({ api: () => apiAnswer({ thumburl: evil, url: evil }) });
      const message = await refusal(importFromCommons(FILE_URL, fetchImpl));
      expect(message).not.toContain("evil.example");
      const logged = warn.mock.calls.map((call) => call.join(" ")).join("\n");
      expect(logged).toContain("evil.example");
      expect(logged).not.toMatch(/secret|token/);
    } finally {
      warn.mockRestore();
    }
  });

  test("other Wikimedia hosts are still refused", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      for (const evil of ["https://thumb.wikimedia.org.evil.example/x.jpg", "https://maps.wikimedia.org/x.jpg", "https://thumb.wikimedia.org:8443/x.jpg", "http://thumb.wikimedia.org/x.jpg"]) {
        const { fetchImpl, calls } = server({ api: () => apiAnswer({ thumburl: evil, url: evil }) });
        await refusal(importFromCommons(FILE_URL, fetchImpl));
        expect(calls).toHaveLength(1);
      }
    } finally {
      warn.mockRestore();
    }
  });

  test("a redirect is refused, from the API and from the picture host", async () => {
    const toEvil = () => new Response(null, { status: 302, headers: { Location: "https://evil.example/x" } });
    expect(await refusal(importFromCommons(FILE_URL, server({ api: toEvil }).fetchImpl))).toMatch(/yönlendirdi/);
    expect(await refusal(importFromCommons(FILE_URL, server({ picture: toEvil }).fetchImpl))).toMatch(/yönlendirdi/);
  });

  test("a picture over 4 MB is refused, by its declared size and by its real size", async () => {
    const declared = server({ picture: () => new Response(JPEG, { headers: { "Content-Type": "image/jpeg", "Content-Length": String(MAX_IMAGE_BYTES + 1) } }) });
    expect(await refusal(importFromCommons(FILE_URL, declared.fetchImpl))).toMatch(/çok büyük/);
    const streamed = server({ picture: () => new Response(new Uint8Array(MAX_IMAGE_BYTES + 10), { headers: { "Content-Type": "image/jpeg" } }) });
    expect(await refusal(importFromCommons(FILE_URL, streamed.fetchImpl))).toMatch(/çok büyük/);
  });

  test("the request is made without cookies, with a generic client name and no redirect following", async () => {
    const { fetchImpl } = server();
    await importFromCommons(FILE_URL, fetchImpl);
    const init = vi.mocked(fetchImpl).mock.calls[0]![1] as RequestInit;
    expect(init.redirect).toBe("manual");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>)["User-Agent"]).toBe("MardinAudioGuide/1.0 (photo import)");
  });

  test("a network failure becomes a clear message without internals", async () => {
    const failing = vi.fn(async () => {
      throw new Error("getaddrinfo ENOTFOUND secret-internal-host");
    }) as unknown as typeof fetch;
    const message = await refusal(importFromCommons(FILE_URL, failing));
    expect(message).toMatch(/ulaşılamadı/);
    expect(message).not.toContain("secret-internal-host");
  });
});
