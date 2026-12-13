import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { EMPTY_STREET_VIEW, type StreetViewPoint } from "@/lib/street-view";
import { StreetViewPanel } from "./StreetViewPanel";

// The server actions pull in the session and the cache; the panel only needs something to bind its forms to.
vi.mock("../actions", () => ({
  saveStreetViewAction: vi.fn(),
  removeStreetViewAction: vi.fn(),
}));

const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const SAVED: StreetViewPoint = { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 };

function render(saved: StreetViewPoint): string {
  return renderToStaticMarkup(<StreetViewPanel placeId="place-1" saved={saved} />);
}

afterEach(() => vi.unstubAllEnvs());

describe("StreetViewPanel", () => {
  test("a place without a point: empty fields, nothing to remove", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "test-embed-key");
    const html = render(EMPTY_STREET_VIEW);
    expect(html).toContain("Street View noktası yok.");
    expect(html).not.toContain("kaldır");
    expect(html).toContain('value="place-1"'); // the hidden place id of the save form
    expect(html).toContain("Google Haritalar Street View bağlantısını yapıştırın");
    for (const name of ["panoId", "latitude", "longitude", "heading", "pitch", "fov"]) expect(html).toContain(`name="${name}"`);
  });

  test("a stored point fills the fields and offers the remove button", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "test-embed-key");
    const html = render(SAVED);
    expect(html).toContain("Bu yapı için Street View noktası kayıtlı.");
    for (const value of [PANO, "37.311248", "40.734311", "262.35", "-0.28", "75"]) expect(html).toContain(`value="${value}"`);
    expect(html).toContain("Street View&#x27;ı kaldır");
    // Two forms with the place id: save and remove.
    expect(html.match(/name="placeId"/g)).toHaveLength(2);
  });

  test("the preview iframe is not there before it is asked for (no request to Google when the screen opens)", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "test-embed-key");
    const html = render(SAVED);
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("google.com/maps/embed");
    expect(html).toContain("Önizlemeyi göster");
    expect(html).not.toContain("anahtarı ayarlı değil");
  });

  test("without a key the screen says so, and shows no address with a key in it", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "");
    const html = render(SAVED);
    expect(html).toContain("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY");
    expect(html).toContain("anahtarı ayarlı değil");
    expect(html).not.toContain("<iframe");
  });

  test("the hint tells that shortened links are not opened", () => {
    expect(render(EMPTY_STREET_VIEW)).toContain("maps.app.goo.gl");
  });
});
