import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";

import { getPlaceQrUrl, renderPlaceQr } from "../../src/features/qr";

const siteUrl = "https://guide.example.org/";
const input = { slug: "ornek-yapi", title: "Örnek Yapı & <TODO>", siteUrl };
const expectedUrl = "https://guide.example.org/p/ornek-yapi";

function decode(buffer: Buffer): string | undefined {
  const { data, width, height } = PNG.sync.read(buffer);
  return jsQR(new Uint8ClampedArray(data), width, height)?.data;
}

describe("place QR labels", () => {
  it("decodes the locale-neutral URL from the generated PNG and rasterized SVG", async () => {
    const { url, svg, png } = await renderPlaceQr(input);
    expect(url).toBe(expectedUrl);
    expect(svg).toContain('width="50mm" height="50mm"');
    expect(svg).toContain("Örnek Yapı &amp; &lt;TODO&gt;");
    expect(svg).toContain("guide.example.org/p/ornek-yapi");
    expect(decode(png)).toBe(expectedUrl);

    const printPreview = new Resvg(svg, { fitTo: { mode: "width", value: 300 } }).render().asPng();
    expect(decode(printPreview)).toBe(expectedUrl);
  });

  it("renders both lines below the QR in the PNG", async () => {
    const { png } = await renderPlaceQr(input);
    const { data, width, height } = PNG.sync.read(png);
    expect([width, height]).toEqual([600, 600]);
    for (const [top, bottom] of [[490, 530], [535, 565]]) {
      const redChannels = data.subarray(top * width * 4, bottom * width * 4);
      expect(redChannels.some((value, index) => index % 4 === 0 && value < 64)).toBe(true);
    }
  });

  it("adds the QR route to a site base path", () => {
    expect(getPlaceQrUrl("ornek-yapi", "https://guide.example.org/rehber/").href)
      .toBe("https://guide.example.org/rehber/p/ornek-yapi");
  });

  it("rejects a slug with path segments and a site URL with credentials", () => {
    expect(() => getPlaceQrUrl("../ornek-yapi", siteUrl)).toThrow(/slug/);
    expect(() => getPlaceQrUrl("ornek-yapi", "https://user:password@example.org")).toThrow(/credentials/);
  });
});
