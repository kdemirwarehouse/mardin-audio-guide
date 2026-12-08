import { Resvg } from "@resvg/resvg-js";
import { strFromU8, unzipSync } from "fflate";
import jsQR from "jsqr";
import { NextRequest } from "next/server";
import { PNG } from "pngjs";
import { PDFDocument } from "pdf-lib";
import { renderToReadableStream } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminQrPage from "@/app/(admin)/admin/(panel)/qr/page";
import { GET } from "@/app/api/admin/qr/route";
import { GET as downloadSheet } from "@/app/api/admin/qr/sheet/route";
import { defaultLocale } from "@/lib/i18n/config";
import { requireAdmin } from "@/server/auth";
import type { SessionLike } from "@/server/auth/check";
import { getPlaceBySlug, getPublishedPlaces, type PlaceSummaryDTO } from "@/server/places";

const { mockSession } = vi.hoisted(() => ({
  mockSession: vi.fn<() => Promise<SessionLike>>(),
}));

vi.mock("@/lib/auth", () => ({
  auth: mockSession,
  FORBIDDEN_PATH: "/admin/forbidden",
  LOGIN_PATH: "/admin/login",
}));
vi.mock("@/server/auth", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/auth")>();
  return { ...original, requireAdmin: vi.fn(original.requireAdmin) };
});
vi.mock("@/server/places", () => ({
  getPlaceBySlug: vi.fn(),
  getPublishedPlaces: vi.fn(),
}));

const adminEmail = "admin@example.org";
const siteUrl = "https://guide.example.org";
const places: PlaceSummaryDTO[] = [
  {
    slug: "ornek-yapi",
    title: "Örnek Yapı",
    locale: defaultLocale,
    category: "OTHER",
    summary: null,
    period: null,
    coverImageUrl: null,
    location: null,
    isMachineTranslated: false,
  },
  {
    slug: "diger-yapi",
    title: "Diğer Yapı",
    locale: defaultLocale,
    category: "OTHER",
    summary: null,
    period: null,
    coverImageUrl: null,
    location: null,
    isMachineTranslated: false,
  },
];

function download(query: string) {
  return GET(new NextRequest(`${siteUrl}/api/admin/qr?${query}`), {});
}

function sheet() {
  return downloadSheet(new NextRequest(`${siteUrl}/api/admin/qr/sheet`), {});
}

function decodePng(bytes: Buffer) {
  const { data, width, height } = PNG.sync.read(bytes);
  return jsQR(new Uint8ClampedArray(data), width, height)?.data;
}

function decodeSvg(svg: string) {
  return decodePng(new Resvg(svg, { fitTo: { mode: "width", value: 300 } }).render().asPng());
}

async function renderPage(onError = vi.fn()) {
  const stream = await renderToReadableStream(<AdminQrPage />, { onError });
  await stream.allReady;
  return new Response(stream).text();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ADMIN_EMAILS", adminEmail);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", siteUrl);
  mockSession.mockResolvedValue({ user: { email: adminEmail } });
  vi.mocked(getPublishedPlaces).mockResolvedValue(places);
  vi.mocked(getPlaceBySlug).mockImplementation(async (slug) => {
    const place = places.find((item) => item.slug === slug);
    if (!place) return null;
    return {
      ...place,
      body: "TODO",
      builtYearFrom: null,
      builtYearTo: null,
      audio: null,
      sources: [],
      publishedAt: "2026-01-01T00:00:00.000Z",
    };
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("admin QR page", () => {
  it("lists previews and download links for the published places", async () => {
    const html = await renderPage();
    expect(requireAdmin).toHaveBeenCalledOnce();
    expect(getPublishedPlaces).toHaveBeenCalledWith(defaultLocale);
    expect(html).toContain("/api/admin/qr?format=zip");
    expect(html).toContain('href="/api/admin/qr/sheet"');
    expect(html).toContain("Baskı sayfasını indir");
    for (const { slug, title } of places) {
      expect(html).toContain(`alt="${title} QR kodu"`);
      expect(html).toContain(`/api/admin/qr?slug=${slug}&amp;format=preview`);
      expect(html).toContain(`/api/admin/qr?slug=${slug}&amp;format=svg`);
      expect(html).toContain(`/api/admin/qr?slug=${slug}&amp;format=png`);
    }
  });

  it("shows the empty state without a bulk download link", async () => {
    vi.mocked(getPublishedPlaces).mockResolvedValue([]);
    const html = await renderPage();
    expect(html).toContain("Henüz yayınlanmış yapı yok.");
    expect(html).not.toContain("format=zip");
    expect(html).not.toContain("/api/admin/qr/sheet");
  });

  it.each([
    { email: null, destination: "/admin/login" },
    { email: "visitor@example.org", destination: "/admin/forbidden" },
  ])("redirects to $destination before querying places", async ({ email, destination }) => {
    mockSession.mockResolvedValue(email ? { user: { email } } : null);
    const onError = vi.fn();
    const html = await renderPage(onError);
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ digest: expect.stringContaining(destination) });
    expect(getPublishedPlaces).not.toHaveBeenCalled();
    expect(html).not.toContain("format=zip");
  });
});

describe("admin QR downloads", () => {
  it.each([
    { email: null, status: 401 },
    { email: "visitor@example.org", status: 403 },
  ])("returns $status for unauthorised requests", async ({ email, status }) => {
    mockSession.mockResolvedValue(email ? { user: { email } } : null);
    expect((await download("format=zip")).status).toBe(status);
    const response = await sheet();
    expect(response.status).toBe(status);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    for (const format of ["preview", "svg", "png"]) {
      expect((await download(`slug=ornek-yapi&format=${format}`)).status).toBe(status);
    }
    expect(getPublishedPlaces).not.toHaveBeenCalled();
    expect(getPlaceBySlug).not.toHaveBeenCalled();
  });

  it.each(["preview", "svg", "png"])("encodes the canonical QR URL in %s", async (format) => {
    const response = await download(`slug=ornek-yapi&format=${format}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Type")).toBe(format === "png" ? "image/png" : "image/svg+xml");
    expect(response.headers.get("Content-Disposition")).toBe(
      format === "preview" ? null : `attachment; filename="ornek-yapi.${format}"`,
    );
    const decoded = format === "png"
      ? decodePng(Buffer.from(await response.arrayBuffer()))
      : decodeSvg(await response.text());
    expect(decoded).toBe(`${siteUrl}/p/ornek-yapi`);
  });

  it("bundles both label formats for every published place", async () => {
    const response = await download("format=zip");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/zip");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="mardin-qr-kodlari.zip"');
    const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(places.flatMap(({ slug }) => [`${slug}.png`, `${slug}.svg`]).sort());
    for (const { slug } of places) {
      const url = `${siteUrl}/p/${slug}`;
      expect(decodeSvg(strFromU8(files[`${slug}.svg`]))).toBe(url);
      expect(decodePng(Buffer.from(files[`${slug}.png`]))).toBe(url);
    }
  });

  it("serves the Turkish print sheet as a private PDF attachment", async () => {
    const response = await sheet();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="mardin-qr-baski-sayfasi.pdf"');
    expect((await PDFDocument.load(await response.arrayBuffer())).getPageCount()).toBe(1);
    expect(getPublishedPlaces).toHaveBeenCalledExactlyOnceWith(defaultLocale);
  });

  it("returns 404 for a print sheet with no published places", async () => {
    vi.mocked(getPublishedPlaces).mockResolvedValue([]);
    expect((await sheet()).status).toBe(404);
  });

  it("rejects invalid requests and slugs absent from the published places", async () => {
    expect((await download("slug=../ornek-yapi&format=svg")).status).toBe(400);
    expect((await download("slug=ornek-yapi&format=pdf")).status).toBe(400);
    expect((await download("slug=taslak&format=png")).status).toBe(404);
  });
});
