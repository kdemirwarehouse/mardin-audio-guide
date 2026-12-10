// Import of a photo from Wikimedia Commons (T27, ADR-027): the admin pastes a file page link, the server reads the author
// and the licence from the Commons API, accepts only licences that allow our use, and downloads the picture itself.
//
// Safety rules, because the server fetches a URL the admin typed:
//  - requests go ONLY to commons.wikimedia.org (the API) and Wikimedia's own photo hosts (the picture), over https, no port,
//    no credentials in the URL, host compared exactly (not "ends with");
//  - redirects are never followed (`redirect: "manual"`): a redirect to another host is a refusal;
//  - the pasted text is never used as a URL for a request: only the file TITLE is taken from it, and the request URL is built here;
//  - the picture URL comes from the API answer and is checked against the same host rule before it is fetched;
//  - time limit and size limit on every request; the file then goes through the same validation and sharp pipeline as an upload.
import { ImageError, type UploadedImage } from "./types";
import { MAX_IMAGE_BYTES } from "./validate";

export const COMMONS_HOST = "commons.wikimedia.org";
export const UPLOAD_HOST = "upload.wikimedia.org";
/**
 * Wikimedia serves resized copies (the API's `thumburl`, which we ask for with `iiurlwidth`) from thumb.wikimedia.org, no longer
 * from upload.wikimedia.org (seen in a live API answer, Dec 2026). It is Wikimedia's own photo host, same operator, https only;
 * the exact-host, no-redirect and size rules apply to it as to the others. The original (`url`) stays on upload.wikimedia.org.
 */
export const THUMB_HOST = "thumb.wikimedia.org";
const PICTURE_HOSTS: readonly string[] = [UPLOAD_HOST, THUMB_HOST];
/** A generic client name, as Wikimedia asks for; it carries no personal data. */
const USER_AGENT = "MardinAudioGuide/1.0 (photo import)";
const TIMEOUT_MS = 15_000;
const API_MAX_BYTES = 256 * 1024;
const TITLE_MAX = 300;
const ARTIST_MAX = 100;
const WIDTH = 1600;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

type FetchLike = typeof fetch;

const fail = (message: string): ImageError => new ImageError("COMMONS", message);

function isHost(url: URL, host: string): boolean {
  return url.protocol === "https:" && url.hostname === host && url.port === "" && url.username === "" && url.password === "";
}

/** The file title (`File:Name.jpg`) from a Commons file page link. Anything else is refused. */
export function parseCommonsFileUrl(input: string): string {
  const message = "Bağlantı https://commons.wikimedia.org/wiki/File:… biçiminde bir Wikimedia Commons dosya sayfası olmalı.";
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw fail(message);
  }
  if (!isHost(url, COMMONS_HOST)) throw fail(message);

  let title: string | null = null;
  if (url.pathname.startsWith("/wiki/")) {
    try {
      title = decodeURIComponent(url.pathname.slice("/wiki/".length));
    } catch {
      title = null;
    }
  } else if (url.pathname === "/w/index.php") {
    title = url.searchParams.get("title");
  }
  title = title?.replace(/_/g, " ").trim() ?? null;
  if (!title || !/^File:.+/i.test(title) || title.length > TITLE_MAX || /[|\n\r<>]/.test(title)) throw fail(message);
  return `File:${title.slice("File:".length).trim()}`;
}

/** Plain text from the HTML Commons returns for the author: tags removed, entities decoded, one line, short. */
export function cleanArtistHtml(html: string): string {
  const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] === "#") {
        const point = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(point) && point > 0 && point < 0x110000 ? String.fromCodePoint(point) : " ";
      }
      return entities[code.toLowerCase()] ?? whole;
    })
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ARTIST_MAX)
    .trim();
}

export interface AcceptedLicense {
  /** As written in the credit, e.g. "CC BY-SA 4.0" or "Kamu malı". */
  label: string;
  /** CC BY and CC BY-SA need the author's name; CC0 and public domain do not. */
  needsAuthor: boolean;
}

/** Only CC0, public domain, CC BY and CC BY-SA. NC and ND are named in the message; anything unknown is refused. */
export function evaluateLicense(shortName: string, licenseCode: string): AcceptedLicense {
  const short = shortName.replace(/\s+/g, " ").trim();
  const code = licenseCode.trim();
  const both = `${short} ${code}`;

  if (/(^|[\s-])NC([\s-]|$)|non-?commercial/i.test(both)) {
    throw fail("Bu fotoğrafın lisansı ticari kullanımı yasaklıyor (NC); kullanılamaz. CC0, kamu malı, CC BY veya CC BY-SA lisanslı bir fotoğraf seçin.");
  }
  if (/(^|[\s-])ND([\s-]|$)|no-?derivs|no derivative/i.test(both)) {
    throw fail("Bu fotoğrafın lisansı değişiklik yapmayı yasaklıyor (ND); fotoğraf küçültülüp dönüştürüldüğü için kullanılamaz. CC0, kamu malı, CC BY veya CC BY-SA lisanslı bir fotoğraf seçin.");
  }
  if (/^CC0/i.test(short) || /^cc0|^cc-zero/i.test(code)) return { label: "CC0", needsAuthor: false };
  if (/^public domain/i.test(short) || /^PD(\s|$|-)/i.test(short) || /^pd(-|$)/i.test(code)) return { label: "Kamu malı", needsAuthor: false };
  const cc = /^CC[ -]BY(-SA)? (\d\.\d)( [A-Za-z]{2,3})?$/i.exec(short);
  if (cc) return { label: `CC BY${cc[1] ? "-SA" : ""} ${cc[2]}${cc[3] ? cc[3].toUpperCase() : ""}`, needsAuthor: true };

  const shown = short.replace(/[<>]/g, "").slice(0, 60) || "bilinmiyor";
  throw fail(`Bu fotoğrafın lisansı kabul edilen listede değil (${shown}). Yalnızca CC0, kamu malı, CC BY ve CC BY-SA kullanılabilir.`);
}

interface ExtMetadata {
  [key: string]: { value?: unknown } | undefined;
}
interface ImageInfo {
  url?: unknown;
  thumburl?: unknown;
  mime?: unknown;
  extmetadata?: ExtMetadata;
}

/** One request with a time limit; a redirect is a refusal, never followed. */
async function getSafely(fetchImpl: FetchLike, url: URL, hosts: readonly string[], accept: string): Promise<Response> {
  if (!hosts.some((host) => isHost(url, host))) {
    // Only the domain goes to the server log (never the path or query, never to the user), so a refusal can be diagnosed.
    console.warn(`[commons] refused request to host "${url.hostname}"; allowed: ${hosts.join(", ")}`);
    throw fail("Beklenmeyen bir adrese istek yapılamaz; yalnızca Wikimedia Commons kullanılabilir.");
  }
  let response: Response;
  try {
    response = await fetchImpl(url.href, {
      redirect: "manual",
      credentials: "omit",
      headers: { "User-Agent": USER_AGENT, Accept: accept },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw fail("Wikimedia Commons'a ulaşılamadı veya zaman aşımına uğradı. Biraz sonra yeniden deneyin.");
  }
  if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
    throw fail("Wikimedia Commons başka bir adrese yönlendirdi; güvenlik nedeniyle izlenmedi.");
  }
  if (response.status !== 200) throw fail(`Wikimedia Commons hata döndürdü (HTTP ${response.status}).`);
  return response;
}

async function readLimited(response: Response, limit: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) throw new ImageError("TOO_LARGE", "Dosya çok büyük: en fazla 4 MB yüklenebilir.");
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(await response.arrayBuffer());
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel().catch(() => undefined);
      throw new ImageError("TOO_LARGE", "Dosya çok büyük: en fazla 4 MB yüklenebilir.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

const text = (meta: ExtMetadata | undefined, key: string): string => {
  const value = meta?.[key]?.value;
  return typeof value === "string" ? value : "";
};

export interface CommonsPhoto {
  /** The downloaded picture, not yet validated: the caller runs the normal upload validation and processing. */
  file: UploadedImage;
  /** "Foto: <author>, <licence>, Wikimedia Commons" */
  credit: string;
  /** The Commons file page. */
  sourceUrl: string;
}

/** Reads author and licence from the Commons API, refuses unsuitable licences, downloads the picture (about 1600 px wide). */
export async function importFromCommons(link: string, fetchImpl: FetchLike = fetch): Promise<CommonsPhoto> {
  const title = parseCommonsFileUrl(link);

  const api = new URL(`https://${COMMONS_HOST}/w/api.php`);
  api.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    redirects: "1",
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: String(WIDTH),
    iiextmetadatafilter: "Artist|LicenseShortName|License",
    titles: title,
  }).toString();

  const apiResponse = await getSafely(fetchImpl, api, [COMMONS_HOST], "application/json");
  let page: { title?: unknown; missing?: unknown; imageinfo?: ImageInfo[] } | undefined;
  try {
    const bytes = await readLimited(apiResponse, API_MAX_BYTES);
    const data = JSON.parse(new TextDecoder().decode(bytes)) as { query?: { pages?: (typeof page)[] } };
    page = data.query?.pages?.[0];
  } catch (error) {
    if (error instanceof ImageError) throw error;
    throw fail("Wikimedia Commons yanıtı okunamadı.");
  }
  const info = page?.imageinfo?.[0];
  if (!page || page.missing || !info) throw fail("Bu adreste bir Commons dosyası bulunamadı.");

  const mime = typeof info.mime === "string" ? info.mime : "";
  if (!IMAGE_TYPES.has(mime)) throw fail("Yalnızca JPEG, PNG veya WebP fotoğraf kullanılabilir.");

  const license = evaluateLicense(text(info.extmetadata, "LicenseShortName"), text(info.extmetadata, "License"));
  const artist = cleanArtistHtml(text(info.extmetadata, "Artist"));
  if (!artist && license.needsAuthor) {
    throw fail("Fotoğrafçının adı Commons'tan okunamadı; bu lisans ad zorunlu kıldığı için fotoğraf kullanılamaz.");
  }
  const credit = artist ? `Foto: ${artist}, ${license.label}, Wikimedia Commons` : `Foto: Wikimedia Commons, ${license.label}`;

  const pictureLink = typeof info.thumburl === "string" ? info.thumburl : typeof info.url === "string" ? info.url : "";
  let pictureUrl: URL;
  try {
    pictureUrl = new URL(pictureLink);
  } catch {
    throw fail("Commons fotoğraf adresini vermedi.");
  }
  const pictureResponse = await getSafely(fetchImpl, pictureUrl, PICTURE_HOSTS, "image/*");
  const type = (pictureResponse.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  const bytes = await readLimited(pictureResponse, MAX_IMAGE_BYTES);

  const canonical = typeof page.title === "string" && /^File:/i.test(page.title) ? page.title : title;
  return {
    file: { name: canonical.slice("File:".length), type, size: bytes.length, bytes },
    credit,
    sourceUrl: `https://${COMMONS_HOST}/wiki/${encodeURIComponent(canonical.replace(/ /g, "_")).replace(/%3A/gi, ":")}`,
  };
}
