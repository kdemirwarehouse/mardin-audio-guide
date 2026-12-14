import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { EMPTY_STREET_VIEW, buildStreetViewAndroidIntentUrl } from "@/lib/street-view";
import { getStreetViewCopy } from "./copy";
import { INITIAL_STREET_VIEW_STATE, streetViewReducer } from "./state";
import { StreetViewSection } from "./StreetViewSection";
import { StreetViewMapsLinkView } from "./StreetViewMapsLinkView";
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

const MAPS = `https://www.google.com/maps/@?api=1&map_action=pano&pano=${PANO}&viewpoint=37.311248,40.734311&heading=262.35&pitch=-0.28&fov=75`;
const MAPS_IN_HTML = MAPS.replaceAll("&", "&amp;");
const ANDROID_INTENT = buildStreetViewAndroidIntentUrl(POINT) as string;
const ANDROID_INTENT_IN_HTML = ANDROID_INTENT.replaceAll("&", "&amp;");

describe("StreetViewMapsLinkView (no key): a real link to Google Maps", () => {
  const link = (online: boolean, locale: "tr" | "en" = "tr", opensInAndroidApp = false) =>
    renderToStaticMarkup(
      <StreetViewMapsLinkView
        copy={getStreetViewCopy(locale)}
        href={opensInAndroidApp ? ANDROID_INTENT : MAPS}
        online={online}
        opensInAndroidApp={opensInAndroidApp}
      />,
    );

  test("online: an <a> with the address, opening in a new tab, safely", () => {
    const html = link(true);
    expect(html).toMatch(/^<a /);
    expect(html).toContain(`href="${MAPS_IN_HTML}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<iframe");
  });

  test("the text says Google Maps; a hidden text says it opens in a new tab; the arrow icon is decorative", () => {
    const html = link(true);
    expect(html).toContain("Google Haritalar&#x27;da sokak görünümü");
    expect(html).toContain('<span class="sr-only">(yeni sekmede açılır)</span>');
    expect(html).toContain('aria-hidden="true"'); // the arrow icon
  });

  test("English texts", () => {
    const html = link(true, "en");
    expect(html).toContain("Street view in Google Maps");
    expect(html).toContain('<span class="sr-only">(opens in a new tab)</span>');
  });

  test("Android app intent: still a real <a>, no target=_blank, and app-specific screen-reader text in TR/EN (T33c)", () => {
    const tr = link(true, "tr", true);
    expect(tr).toMatch(/^<a /);
    expect(tr).toContain(`href="${ANDROID_INTENT_IN_HTML}"`);
    expect(tr).not.toContain('target="_blank"');
    expect(tr).not.toContain("<button");
    expect(tr).not.toContain("<iframe");
    expect(tr).toContain("Google Haritalar&#x27;da sokak görünümü");
    expect(tr).toContain('<span class="sr-only">(Google Haritalar uygulamasında açılır)</span>');

    const en = link(true, "en", true);
    expect(en).toMatch(/^<a /);
    expect(en).toContain(`href="${ANDROID_INTENT_IN_HTML}"`);
    expect(en).not.toContain('target="_blank"');
    expect(en).toContain("Street view in Google Maps");
    expect(en).toContain('<span class="sr-only">(opens in the Google Maps app)</span>');
  });

  test("offline: the 'needs internet' message instead of the link, in both languages (including Android)", () => {
    const tr = link(false);
    expect(tr).not.toContain("<a ");
    expect(tr).not.toContain("google.com");
    expect(tr).toContain('role="status"');
    expect(tr).toContain("Sokak görünümü için internet gerekiyor.");
    const en = link(false, "en");
    expect(en).not.toContain("<a ");
    expect(en).toContain("Street view needs an internet connection.");
    const androidOffline = link(false, "tr", true);
    expect(androidOffline).not.toContain("<a ");
    expect(androidOffline).not.toContain("intent:");
    expect(androidOffline).toContain("Sokak görünümü için internet gerekiyor.");
  });

  test("the address has no key in it", () => {
    expect(link(true)).not.toMatch(/key=/i);
    expect(link(true, "tr", true)).not.toMatch(/key=/i);
  });
});

describe("StreetViewSection: which Street View there is", () => {
  const render = (props: Partial<Parameters<typeof StreetViewSection>[0]>) =>
    renderToStaticMarkup(<StreetViewSection streetView={POINT} placeTitle="Ulu Cami" locale="tr" embedKey={KEY} {...props} />);

  test("point and key: the closed in-page button and no iframe (T33)", () => {
    const html = render({});
    expect(html).toContain("Sokak görünümü");
    expect(html).toContain("<button");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("<a ");
  });

  test("point, no key (missing, empty, blank): the link to Google Maps, with the same point (T33b)", () => {
    for (const embedKey of [null, "", "  "]) {
      const html = render({ embedKey });
      expect(html, String(embedKey)).toContain(`href="${MAPS_IN_HTML}"`);
      expect(html).toContain('target="_blank"');
      // Server render stays device-neutral (no intent: in SSR HTML; Android upgrades after hydration).
      expect(html).not.toContain("intent:");
      expect(html).not.toContain("<button");
      expect(html).not.toContain("<iframe");
      expect(html).not.toContain(KEY);
    }
  });

  test("no point: nothing at all, with or without a key", () => {
    for (const embedKey of [KEY, null]) {
      expect(render({ streetView: null, embedKey })).toBe("");
      expect(render({ streetView: EMPTY_STREET_VIEW, embedKey })).toBe("");
      // Angles without a position cannot show anything either.
      expect(render({ streetView: { ...EMPTY_STREET_VIEW, heading: 10, fov: 80 }, embedKey })).toBe("");
    }
  });

  test("a point with only coordinates, and one with only a panorama id, both get a link without a key", () => {
    expect(render({ streetView: { ...EMPTY_STREET_VIEW, latitude: 37.3, longitude: 40.7 }, embedKey: null })).toContain("viewpoint=37.3,40.7");
    expect(render({ streetView: { ...EMPTY_STREET_VIEW, panoId: PANO }, embedKey: null })).toContain(`pano=${PANO}`);
  });

  describe("the key comes from NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY when none is passed in", () => {
    afterEach(() => vi.unstubAllEnvs());
    const fromEnv = () => renderToStaticMarkup(<StreetViewSection streetView={POINT} placeTitle="Ulu Cami" locale="en" />);

    test("variable missing or blank: the Google Maps link, nothing fails", () => {
      for (const value of ["", "   "]) {
        vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", value);
        const html = fromEnv();
        expect(html).toContain("Street view in Google Maps");
        expect(html).toContain("<a ");
        expect(html).not.toContain("<iframe");
      }
    });

    test("variable set: the in-page button, still without an iframe", () => {
      vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", KEY);
      const html = fromEnv();
      expect(html).toContain(">Street view<");
      expect(html).not.toContain("<iframe");
      expect(html).not.toContain("Google Maps");
    });
  });
});
