// Reads a pasted Google Maps Street View link (T33, ADR-029). A pure function: text in, values out. No network access:
// a shortened link (maps.app.goo.gl) is never opened from the server (that would be an SSRF hole and a privacy leak), the
// admin is asked for the long link instead.
//
// Link shapes understood (every one is a real Google Maps format; see parse.test.ts for examples):
//   1. https://www.google.com/maps/@37.31,40.73,3a,75y,262.35h,90.28t/data=!3m7!1e1!3m5!1s<panoId>!2e0!7i16384!8i8192
//      also with `/maps/place/<name>/@…`, a country domain, and tracking parameters (`?entry=ttu`).
//      `@lat,lng,3a` marks Street View; `y` = field of view, `h` = heading, `t` = tilt (0 down, 90 horizon, 180 up); the panorama id follows `!1s`.
//   2. https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.31,40.73&heading=262&pitch=-4&fov=80&pano=<panoId>
//      (the documented "Maps URLs" format).
import { PANO_ID_PATTERN, STREET_VIEW_LIMITS, hasStreetView, type StreetViewPoint } from "./types";

export type StreetViewLinkProblem = "empty" | "short-link" | "not-google-maps" | "not-street-view";

export type ParsedStreetViewLink =
  | { ok: true; point: StreetViewPoint }
  | { ok: false; problem: StreetViewLinkProblem; message: string };

/** Turkish, because the admin screen is Turkish. */
export const STREET_VIEW_LINK_MESSAGES: Record<StreetViewLinkProblem, string> = {
  empty: "Önce bir Google Haritalar Street View bağlantısı yapıştırın.",
  "short-link":
    "Bu kısaltılmış bir bağlantı (maps.app.goo.gl gibi); kısa bağlantılar burada açılmaz. Bağlantıyı bir tarayıcıda açın, Street View görüntüsü yüklenince adres çubuğundaki uzun bağlantıyı (https://www.google.com/maps/@… ile başlayan) kopyalayıp buraya yapıştırın.",
  "not-google-maps": "Bu bir Google Haritalar bağlantısına benzemiyor. https://www.google.com/maps/@… biçiminde uzun bir bağlantı yapıştırın.",
  "not-street-view":
    "Bu bağlantıda Street View bilgisi yok (normal bir harita bağlantısı olabilir). Haritada sarı insan simgesini bir sokağa bırakın, Street View açılınca adres çubuğundaki bağlantıyı yapıştırın.",
};

function problem(kind: StreetViewLinkProblem): ParsedStreetViewLink {
  return { ok: false, problem: kind, message: STREET_VIEW_LINK_MESSAGES[kind] };
}

const NUMBER = /^-?\d+(?:\.\d+)?$/;

function toNumber(text: string | null | undefined): number | null {
  if (text === null || text === undefined) return null;
  const trimmed = text.trim();
  return NUMBER.test(trimmed) ? Number(trimmed) : null;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Hosts that only redirect to the real link. We refuse them instead of following them. */
function isShortLinkHost(hostname: string): boolean {
  return hostname === "goo.gl" || hostname.endsWith(".goo.gl") || hostname === "g.co";
}

/** google.com, www.google.com, maps.google.com and the country domains (google.com.tr, google.co.uk, google.de). */
const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/;

function parseUrl(input: string): URL | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/** The panorama id of a link's `data` part: the first `!1s<id>` that really is a panorama id (a place id is `0x…:0x…`). */
function panoIdFromData(decodedPath: string): string | null {
  for (const match of decodedPath.matchAll(/!1s([^!/?]+)/g)) {
    const id = match[1];
    if (!id.startsWith("0x") && PANO_ID_PATTERN.test(id)) return id;
  }
  return null;
}

/** Puts raw numbers into the ranges the embed accepts. Out-of-range coordinates mean "this is not a real point". */
function finish(raw: {
  panoId: string | null;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  pitch: number | null;
  fov: number | null;
}): ParsedStreetViewLink {
  const { latitude: lat, longitude: lng } = STREET_VIEW_LIMITS;
  const validCoordinates =
    raw.latitude !== null &&
    raw.longitude !== null &&
    raw.latitude >= lat.min &&
    raw.latitude <= lat.max &&
    raw.longitude >= lng.min &&
    raw.longitude <= lng.max;

  const point: StreetViewPoint = {
    panoId: raw.panoId,
    latitude: validCoordinates ? round(raw.latitude as number, 6) : null,
    longitude: validCoordinates ? round(raw.longitude as number, 6) : null,
    // A heading is a direction: 450° is 90°. Stored in 0..360 so the form shows what people expect.
    heading: raw.heading === null ? null : round(((raw.heading % 360) + 360) % 360, 2),
    pitch: raw.pitch === null ? null : round(clamp(raw.pitch, STREET_VIEW_LIMITS.pitch.min, STREET_VIEW_LIMITS.pitch.max), 2),
    fov: raw.fov === null ? null : round(clamp(raw.fov, STREET_VIEW_LIMITS.fov.min, STREET_VIEW_LIMITS.fov.max), 2),
  };
  return hasStreetView(point) ? { ok: true, point } : problem("not-street-view");
}

/** Format 2: the documented Maps URLs link (`map_action=pano`). Pitch is already in the Embed API's meaning. */
function fromMapsUrlsApi(params: URLSearchParams): ParsedStreetViewLink {
  const viewpoint = (params.get("viewpoint") ?? "").split(",");
  const pano = params.get("pano")?.trim() ?? "";
  return finish({
    panoId: PANO_ID_PATTERN.test(pano) ? pano : null,
    latitude: viewpoint.length === 2 ? toNumber(viewpoint[0]) : null,
    longitude: viewpoint.length === 2 ? toNumber(viewpoint[1]) : null,
    heading: toNumber(params.get("heading")),
    pitch: toNumber(params.get("pitch")),
    fov: toNumber(params.get("fov")),
  });
}

/** Format 1: `/@lat,lng,3a,<fov>y,<heading>h,<tilt>t/data=…!1s<panoId>…`. */
function fromAtSegment(decodedPath: string): ParsedStreetViewLink {
  const segment = /\/@([^/]+)/.exec(decodedPath)?.[1];
  if (!segment) return problem("not-street-view");

  const tokens = segment.split(",");
  const latitude = toNumber(tokens[0]);
  const longitude = toNumber(tokens[1]);
  const extras = tokens.slice(2);
  // `17z` is a map zoom; `3a` is Street View. A map link must not become a Street View point.
  if (latitude === null || longitude === null || !extras.some((token) => /^\d+(?:\.\d+)?a$/.test(token))) {
    return problem("not-street-view");
  }

  let fov: number | null = null;
  let heading: number | null = null;
  let tilt: number | null = null;
  for (const token of extras) {
    const value = toNumber(token.slice(0, -1));
    if (value === null) continue;
    if (token.endsWith("y")) fov = value;
    else if (token.endsWith("h")) heading = value;
    else if (token.endsWith("t")) tilt = value;
  }

  return finish({
    panoId: panoIdFromData(decodedPath),
    latitude,
    longitude,
    heading,
    // Google measures the tilt from the panorama's south pole: 0 is straight DOWN, 90 the horizon, 180 straight UP (the Street
    // View Tiles API describes it as "measured in degrees from the south pole of the panorama to the horizon", range 0..180).
    // The Embed API's pitch counts from the horizon instead: +90 up, 0 level, -90 down. Same direction, shifted by 90, so
    // pitch = tilt - 90 (110t looks 20 degrees up = pitch +20; 70t looks 20 degrees down = pitch -20).
    pitch: tilt === null ? null : tilt - 90,
    fov,
  });
}

export function parseStreetViewLink(input: string): ParsedStreetViewLink {
  const text = input.trim();
  if (text === "") return problem("empty");

  const url = parseUrl(text);
  if (!url) return problem("not-google-maps");

  const host = url.hostname.toLowerCase();
  if (isShortLinkHost(host)) return problem("short-link");
  if (!GOOGLE_HOST.test(host)) return problem("not-google-maps");
  if (!host.startsWith("maps.") && !(url.pathname === "/maps" || url.pathname.startsWith("/maps/"))) {
    return problem("not-google-maps");
  }

  if (url.searchParams.get("map_action") === "pano") return fromMapsUrlsApi(url.searchParams);
  return fromAtSegment(safeDecode(url.pathname));
}
