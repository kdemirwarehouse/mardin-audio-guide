import { strToU8, zipSync, type Zippable } from "fflate";
import { isQrSlug, renderPlaceQr, renderPlaceQrSvg } from "@/features/qr";
import { defaultLocale } from "@/lib/i18n/config";
import { withAdmin } from "@/server/auth";
import { getPlaceBySlug, getPublishedPlaces } from "@/server/places";

const noStore = { "Cache-Control": "private, no-store" };

function fileResponse(body: BodyInit, contentType: string, filename?: string) {
  const headers = new Headers({
    ...noStore,
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
  });
  if (filename) headers.set("Content-Disposition", `attachment; filename="${filename}"`);
  if (contentType === "image/svg+xml") headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  return new Response(body, { headers });
}

function errorResponse(error: string, status: number) {
  return Response.json({ error }, { status, headers: noStore });
}

export const GET = withAdmin(async (request) => {
  const { searchParams } = request.nextUrl;
  const format = searchParams.get("format");
  const slug = searchParams.get("slug");

  if (format === "zip" && slug === null) {
    const places = await getPublishedPlaces(defaultLocale);
    if (places.length === 0) return errorResponse("not_found", 404);

    const files: Zippable = {};
    for (const place of places) {
      const { svg, png } = await renderPlaceQr({ slug: place.slug, title: place.title });
      files[`${place.slug}.svg`] = strToU8(svg);
      files[`${place.slug}.png`] = [png, { level: 0 }];
    }

    return fileResponse(new Uint8Array(zipSync(files)), "application/zip", "mardin-qr-kodlari.zip");
  }

  if (!slug || !isQrSlug(slug) || (format !== "svg" && format !== "png" && format !== "preview")) {
    return errorResponse("invalid_request", 400);
  }

  const place = await getPlaceBySlug(slug, defaultLocale);
  if (!place) return errorResponse("not_found", 404);

  if (format === "png") {
    const { png } = await renderPlaceQr(place);
    return fileResponse(new Uint8Array(png), "image/png", `${slug}.png`);
  }
  const { svg } = renderPlaceQrSvg(place);
  return fileResponse(svg, "image/svg+xml", format === "svg" ? `${slug}.svg` : undefined);
});
