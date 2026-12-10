import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { PhotoCredit } from "./PhotoCredit";
import { PlaceCard } from "./PlaceCard";
import { PlaceHero } from "./PlaceHero";
import { resolveCoverAlt, safeCreditHref } from "./cover";

// The language switcher needs the Next.js app router, which does not exist in a plain render.
vi.mock("./LanguageSwitcher", () => ({ LanguageSwitcher: () => null }));

const PHOTO = "https://abc.public.blob.vercel-storage.com/covers/ulu-cami-x1.webp";

describe("cover photo rules", () => {
  test("alt text falls back to the title when empty", () => {
    expect(resolveCoverAlt("Taş cephe", "Ulu Cami")).toBe("Taş cephe");
    for (const empty of [null, undefined, "", "   "]) expect(resolveCoverAlt(empty, "Ulu Cami")).toBe("Ulu Cami");
  });

  test("only https links are links", () => {
    expect(safeCreditHref("https://commons.wikimedia.org/x")).toBe("https://commons.wikimedia.org/x");
    for (const bad of ["http://a.example", "javascript:alert(1)", "not a url", "", null, undefined]) expect(safeCreditHref(bad)).toBeNull();
  });
});

describe("PlaceCard", () => {
  const base = { title: "Ulu Cami", category: "MOSQUE" as const, locale: "tr" as const };

  test("with a photo: the image, its alt text and the credit", () => {
    const html = renderToStaticMarkup(
      <PlaceCard {...base} coverImageUrl={PHOTO} coverImageAlt="Taş cepheli cami" coverImageCredit="Foto: Ayşe Y., CC BY-SA 4.0" />,
    );
    expect(html).toContain("<img");
    expect(html).toContain(`src="${PHOTO}"`);
    expect(html).toContain('alt="Taş cepheli cami"');
    expect(html).toContain("Foto: Ayşe Y., CC BY-SA 4.0");
    expect(html).not.toContain('role="img"'); // not the placeholder
  });

  test("with a photo but no alt text: the title is the alt text", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} coverImageUrl={PHOTO} coverImageCredit="Foto: A" />);
    expect(html).toContain('alt="Ulu Cami"');
  });

  test("without a photo: the arch placeholder, no <img>, no credit", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} coverImageCredit="Foto: stale credit" />);
    expect(html).not.toContain("<img");
    expect(html).toContain('role="img"');
    expect(html).not.toContain("stale credit");
  });

  test("the credit inside a linked card is plain text (no nested link)", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} href="/tr/places/ulu-cami" coverImageUrl={PHOTO} coverImageCredit="Foto: A" />);
    expect(html.match(/<a /g)).toHaveLength(1);
  });
});

describe("PlaceHero", () => {
  const base = { title: "Ulu Cami", locale: "tr" as const, backHref: "/tr" };

  test("with a photo: alt text and a credit that links to the source", () => {
    const html = renderToStaticMarkup(
      <PlaceHero {...base} coverImageUrl={PHOTO} coverImageAlt="Taş cepheli cami" coverImageCredit="Foto: A" coverImageSourceUrl="https://example.org/foto" />,
    );
    expect(html).toContain('alt="Taş cepheli cami"');
    expect(html).toContain('<a href="https://example.org/foto" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("Foto: A");
  });

  test("without a photo: placeholder, no credit", () => {
    const html = renderToStaticMarkup(<PlaceHero {...base} coverImageCredit="Foto: A" />);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Foto: A");
  });
});

describe("PhotoCredit", () => {
  test("renders nothing without a credit, and never a non-https link", () => {
    expect(renderToStaticMarkup(<PhotoCredit credit="  " />)).toBe("");
    expect(renderToStaticMarkup(<PhotoCredit credit="Foto: A" sourceUrl="javascript:alert(1)" />)).not.toContain("<a ");
  });
});

// ---- Gallery (T27, ADR-027) -------------------------------------------------------------------------------------------

const photos = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    url: `https://abc.public.blob.vercel-storage.com/covers/ulu-cami-${index + 1}.webp`,
    alt: `Alt metin ${index + 1}`,
    credit: `Foto: Kişi ${index + 1}, CC BY 4.0`,
    sourceUrl: index === 0 ? "https://example.org/foto-1" : null,
  }));

describe("PlaceCard gallery", () => {
  const base = { title: "Ulu Cami", category: "MOSQUE" as const, locale: "tr" as const, href: "/tr/places/ulu-cami" };

  test("no photo: the arch placeholder, no gallery controls", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} images={[]} />);
    expect(html).toContain('role="img"');
    expect(html).not.toContain("carousel");
    expect(html).not.toContain("Sonraki fotoğraf");
  });

  test("one photo: the old single-photo card, no gallery controls", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} images={photos(1)} />);
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).toContain('alt="Alt metin 1"');
    expect(html).toContain("Foto: Kişi 1");
    expect(html).not.toContain("carousel");
    expect(html.match(/<a /g)).toHaveLength(1); // the whole card is the one link, as before
  });

  test("three photos: every photo, alt texts, previous / next buttons, counter and the first credit", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} images={photos(3)} />);
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html.match(/<img/g)).toHaveLength(3);
    for (const n of [1, 2, 3]) expect(html).toContain(`alt="Alt metin ${n}"`);
    expect(html).toContain('aria-label="Önceki fotoğraf"');
    expect(html).toContain('aria-label="Sonraki fotoğraf"');
    expect(html).toContain("1 / 3");
    expect(html).toContain("Foto: Kişi 1, CC BY 4.0");
    expect(html).not.toContain("Foto: Kişi 2");
    expect(html.match(/aria-roledescription="slide"/g)).toHaveLength(3);
  });

  test("the first photo loads at once, the others are lazy; none is optimised", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} images={photos(3)} priority />);
    const tags = html.match(/<img[^>]*>/g)!;
    expect(tags[0]).not.toContain('loading="lazy"');
    expect(tags[1]).toContain('loading="lazy"');
    expect(tags[2]).toContain('loading="lazy"');
    expect(html).not.toContain("/_next/image");
  });

  test("the card links to the place from the title and from the photos; the controls are not inside a link", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} images={photos(2)} />);
    expect(html).toContain('href="/tr/places/ulu-cami"');
    // 1 title link + 2 photo links, and no <button> sits inside an <a>
    expect(html.match(/<a /g)).toHaveLength(3);
    expect(/<a [^>]*>(?:(?!<\/a>)[\s\S])*<button/.test(html)).toBe(false);
  });

  test("the credit under the gallery is plain text inside a card (no nested link)", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} images={photos(2)} />);
    expect(html).not.toContain('href="https://example.org/foto-1"');
  });

  test("a card without a link still shows the gallery", () => {
    const html = renderToStaticMarkup(<PlaceCard title="Ulu Cami" category="MOSQUE" locale="en" images={photos(2)} />);
    expect(html).toContain("Next photo");
    expect(html).not.toContain("<a ");
  });

  test("the map list passes only cover fields and gets one photo", () => {
    const html = renderToStaticMarkup(<PlaceCard {...base} coverImageUrl={photos(3)[0]!.url} coverImageAlt="Alt metin 1" />);
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).not.toContain("carousel");
  });
});

describe("PlaceHero gallery", () => {
  const base = { title: "Ulu Cami", locale: "tr" as const, backHref: "/tr" };

  test("three photos: the gallery inside the hero frame, the back link stays, the credit of the first photo links to its source", () => {
    const html = renderToStaticMarkup(<PlaceHero {...base} images={photos(3)} />);
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html.match(/<img/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Yapı listesine dön"');
    expect(html).toContain('<a href="https://example.org/foto-1" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("1 / 3");
  });

  test("no photo and one photo behave as before", () => {
    expect(renderToStaticMarkup(<PlaceHero {...base} images={[]} />)).not.toContain("<img");
    const one = renderToStaticMarkup(<PlaceHero {...base} images={photos(1)} />);
    expect(one.match(/<img/g)).toHaveLength(1);
    expect(one).not.toContain("carousel");
    expect(one).toContain("Foto: Kişi 1");
  });
});

describe("credit label follows the page language (T28)", () => {
  const stored = "Foto: Ayşe Y., CC BY-SA 4.0";

  test("English pages show Photo:, Turkish pages keep Foto:, on card and hero", () => {
    const card = (locale: "tr" | "en") =>
      renderToStaticMarkup(<PlaceCard title="Ulu Cami" category="MOSQUE" locale={locale} coverImageUrl={PHOTO} coverImageCredit={stored} />);
    const hero = (locale: "tr" | "en") =>
      renderToStaticMarkup(<PlaceHero title="Ulu Cami" locale={locale} backHref="/x" coverImageUrl={PHOTO} coverImageCredit={stored} />);
    for (const render of [card, hero]) {
      expect(render("en")).toContain("Photo: Ayşe Y., CC BY-SA 4.0");
      expect(render("en")).not.toContain("Foto:");
      expect(render("tr")).toContain("Foto: Ayşe Y., CC BY-SA 4.0");
    }
  });

  test("the credit link keeps its target and only the text changes", () => {
    const html = renderToStaticMarkup(<PhotoCredit credit={stored} sourceUrl="https://example.org/f" locale="en" />);
    expect(html).toContain('href="https://example.org/f"');
    expect(html).toContain("Photo: Ayşe Y.");
  });

  test("without a locale the stored text is shown as it is", () => {
    expect(renderToStaticMarkup(<PhotoCredit credit={stored} />)).toContain("Foto: Ayşe Y.");
  });
});
