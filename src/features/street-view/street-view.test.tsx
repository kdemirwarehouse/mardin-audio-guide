import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { EMPTY_STREET_VIEW } from "@/lib/street-view";
import { getStreetViewCopy } from "./copy";
import { INITIAL_STREET_VIEW_STATE, streetViewReducer } from "./state";
import { StreetViewSection } from "./StreetViewSection";
import { StreetViewView, type StreetViewViewProps } from "./StreetViewView";

const KEY = "test-embed-key"; // a placeholder, not a real key
const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const POINT = { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 };
const EMBED = `https://www.google.com/maps/embed/v1/streetview?key=${KEY}&pano=${PANO}&location=37.311248,40.734311&heading=262.35&pitch=-0.28&fov=75`;
const EMBED_IN_HTML = EMBED.replaceAll("&", "&amp;");

function view(overrides: Partial<StreetViewViewProps> = {}, locale: "tr" | "en" = "tr"): string {
  return renderToStaticMarkup(
    <StreetViewView
      copy={getStreetViewCopy(locale)}
      placeTitle="Mardin Ulu Camii"
      embedUrl={EMBED}
      open={false}
      online
      triggerId="t"
      panelId="p"
      {...overrides}
    />,
  );
}

describe("the panel state", () => {
  test("starts closed: nothing is loaded until the visitor asks", () => {
    expect(INITIAL_STREET_VIEW_STATE).toEqual({ open: false });
  });

  test("the button opens it and closes it again", () => {
    const opened = streetViewReducer(INITIAL_STREET_VIEW_STATE, { type: "toggle" });
    expect(opened).toEqual({ open: true });
    expect(streetViewReducer(opened, { type: "toggle" })).toEqual({ open: false });
  });

  test("Escape closes an open view; other keys and Escape while closed change nothing", () => {
    const open = { open: true };
    expect(streetViewReducer(open, { type: "key", key: "Escape" })).toEqual({ open: false });
    expect(streetViewReducer(open, { type: "key", key: "Enter" })).toBe(open);
    expect(streetViewReducer(open, { type: "key", key: "ArrowLeft" })).toBe(open);
    expect(streetViewReducer(INITIAL_STREET_VIEW_STATE, { type: "key", key: "Escape" })).toBe(INITIAL_STREET_VIEW_STATE);
  });
});

describe("StreetViewView: closed", () => {
  test("a button and the note, and NO iframe and no Google address in the page", () => {
    const html = view();
    expect(html).toContain("Sokak görünümü");
    expect(html).toContain("Görüntü Google Street View&#x27;dan yüklenecek.");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="p"');
    expect(html).toContain('id="p"');
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("google.com");
    expect(html).not.toContain(KEY);
  });

  test("English texts", () => {
    const html = view({}, "en");
    expect(html).toContain("Street view");
    expect(html).toContain("The image will load from Google Street View.");
    expect(html).not.toContain("<iframe");
  });

  test("closed looks the same online or offline (the offline message comes only after the click)", () => {
    expect(view({ online: false })).toBe(view({ online: true }));
  });
});

describe("StreetViewView: open", () => {
  test("online: the iframe, with a title naming the place, the embed address and a safe referrer policy", () => {
    const html = view({ open: true });
    expect(html).toContain("<iframe");
    expect(html).toContain(`src="${EMBED_IN_HTML}"`);
    expect(html).toContain('title="Mardin Ulu Camii için sokak görünümü (Google Street View)"');
    expect(html).toContain('referrerPolicy="strict-origin-when-cross-origin"'); // Google's advice, so that the key's referrer restriction works
    expect(html).toContain("allowFullScreen");
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain("Sokak görünümünü kapat");
    // The note is for before the click.
    expect(html).not.toContain("yüklenecek");
  });

  test("English title of the iframe", () => {
    expect(view({ open: true }, "en")).toContain('title="Street view of Mardin Ulu Camii (Google Street View)"');
  });

  test("offline: a message instead of the iframe, in both languages", () => {
    const tr = view({ open: true, online: false });
    expect(tr).not.toContain("<iframe");
    expect(tr).not.toContain("google.com");
    expect(tr).toContain('role="status"');
    expect(tr).toContain("Sokak görünümü için internet gerekiyor.");
    expect(tr).toContain("Sokak görünümünü kapat"); // it can still be closed

    const en = view({ open: true, online: false }, "en");
    expect(en).not.toContain("<iframe");
    expect(en).toContain("Street view needs an internet connection.");
  });

  test("the place title in the iframe title is escaped (it is text, not markup)", () => {
    const html = view({ open: true, placeTitle: 'Kapı "A" <b>' });
    expect(html).not.toContain("<b>");
    expect(html).toContain("&lt;b&gt;");
  });
});

describe("StreetViewSection: when there is nothing to show, nothing is rendered", () => {
  const render = (props: Partial<Parameters<typeof StreetViewSection>[0]>) =>
    renderToStaticMarkup(<StreetViewSection streetView={POINT} placeTitle="Ulu Cami" locale="tr" embedKey={KEY} {...props} />);

  test("with a point and a key: the closed button and no iframe", () => {
    const html = render({});
    expect(html).toContain("Sokak görünümü");
    expect(html).toContain("<button");
    expect(html).not.toContain("<iframe");
  });

  test("no key: no button, no markup at all", () => {
    for (const embedKey of [null, "", "  "]) expect(render({ embedKey }), String(embedKey)).toBe("");
  });

  describe("the key comes from NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY when none is passed in", () => {
    afterEach(() => vi.unstubAllEnvs());
    const fromEnv = () => renderToStaticMarkup(<StreetViewSection streetView={POINT} placeTitle="Ulu Cami" locale="en" />);

    test("variable missing or blank: nothing is rendered and nothing fails", () => {
      vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "");
      expect(fromEnv()).toBe("");
      vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "   ");
      expect(fromEnv()).toBe("");
    });

    test("variable set: the button, still without an iframe", () => {
      vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", KEY);
      const html = fromEnv();
      expect(html).toContain("Street view");
      expect(html).not.toContain("<iframe");
    });
  });

  test("no point: no button", () => {
    expect(render({ streetView: null })).toBe("");
    expect(render({ streetView: EMPTY_STREET_VIEW })).toBe("");
    // Angles without a position cannot show anything either.
    expect(render({ streetView: { ...EMPTY_STREET_VIEW, heading: 10, fov: 80 } })).toBe("");
  });
});
