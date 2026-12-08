import { qrSheetFilename, renderQrSheet } from "@/features/qr/sheet";
import { defaultLocale } from "@/lib/i18n/config";
import { withAdmin } from "@/server/auth";
import { getPublishedPlaces } from "@/server/places";

const noStore = { "Cache-Control": "private, no-store" };

export const GET = withAdmin(async () => {
  const places = await getPublishedPlaces(defaultLocale);
  if (!places.length) return Response.json({ error: "not_found" }, { status: 404, headers: noStore });

  const pdf = await renderQrSheet(places);
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...noStore,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${qrSheetFilename}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
