import Image from "next/image";
import { Suspense } from "react";
import { PrintSheetDownload } from "@/features/qr/PrintSheetDownload";
import { defaultLocale } from "@/lib/i18n/config";
import { requireAdmin } from "@/server/auth";
import { getPublishedPlaces } from "@/server/places";

const downloadPath = "/api/admin/qr";
const linkStyle = "underline underline-offset-4";

export default function AdminQrPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Suspense fallback={<p>QR kodları yükleniyor…</p>}>
        <PublishedPlaceQrCodes />
      </Suspense>
    </main>
  );
}

async function PublishedPlaceQrCodes() {
  await requireAdmin();
  const places = await getPublishedPlaces(defaultLocale);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Yapı QR kodları</h1>
        {places.length > 0 && (
          <a className="rounded-md border px-4 py-2 font-medium" href={`${downloadPath}?format=zip`}>
            Tümünü indir (ZIP)
          </a>
        )}
        {places.length > 0 && <PrintSheetDownload />}
      </div>
      {places.length === 0 ? (
        <p className="mt-4 opacity-70">Henüz yayınlanmış yapı yok.</p>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {places.map(({ slug, title }) => {
            const placeDownload = `${downloadPath}?slug=${encodeURIComponent(slug)}&format=`;

            return (
              <li key={slug} className="flex items-center gap-4 rounded-md border p-4">
                <Image
                  src={`${placeDownload}preview`}
                  alt={`${title} QR kodu`}
                  width={128}
                  height={128}
                  unoptimized
                  className="h-24 w-24 rounded border bg-white sm:h-32 sm:w-32"
                />
                <div className="min-w-0">
                  <h2 className="break-words font-semibold">{title}</h2>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                    <a className={linkStyle} href={`${placeDownload}svg`} aria-label={`${title} SVG indir`}>
                      SVG indir
                    </a>
                    <a className={linkStyle} href={`${placeDownload}png`} aria-label={`${title} PNG indir`}>
                      PNG indir
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
