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
