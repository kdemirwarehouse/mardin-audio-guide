import Link from "next/link";
import { Suspense } from "react";
import { listPlaces } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { NoDatabase, PageLoading, StatusBadge, linkClass } from "../_components/ui";
import { adminDb } from "../_lib/db";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_ORDER, formatDateTime, isContentStatus } from "../_lib/labels";

export default function PlacesPage({ searchParams }: PageProps<"/admin/places">) {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <PlaceList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PlaceList({ searchParams }: { searchParams: PageProps<"/admin/places">["searchParams"] }) {
  await requireAdmin();
  const query = await searchParams;
  const status = isContentStatus(query.status) ? query.status : undefined;

  const db = adminDb();
  const places = db ? await listPlaces(db, { status }) : [];

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold">Yapılar</h1>
        <Link href="/admin/places/new" className={linkClass}>
          Yeni yapı ekle
        </Link>
      </div>

      <nav aria-label="Duruma göre filtrele" className="mt-4 flex flex-wrap gap-2 text-sm">
        <FilterLink href="/admin/places" active={!status} label="Tümü" />
        {STATUS_ORDER.map((s) => (
          <FilterLink key={s} href={`/admin/places?status=${s}`} active={status === s} label={STATUS_LABELS[s]} />
        ))}
      </nav>

      {!db ? (
        <div className="mt-6">
          <NoDatabase />
        </div>
      ) : places.length === 0 ? (
        <p className="mt-6 opacity-70">
          {status ? "Bu durumda yapı yok." : "Henüz yapı yok. Yeni ekleyin ya da `npm run import` ile taslak içe aktarın."}
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Yapılar</caption>
            <thead>
              <tr className="border-b">
                <th scope="col" className="py-2 pr-4 font-medium">Başlık</th>
                <th scope="col" className="py-2 pr-4 font-medium">Slug</th>
                <th scope="col" className="py-2 pr-4 font-medium">Kategori</th>
                <th scope="col" className="py-2 pr-4 font-medium">Durum</th>
                <th scope="col" className="py-2 pr-4 font-medium">Kaynak</th>
                <th scope="col" className="py-2 pr-4 font-medium">Güncelleme</th>
                <th scope="col" className="py-2 font-medium">İnceleme</th>
              </tr>
            </thead>
            <tbody>
              {places.map((place) => (
                <tr key={place.id} className="border-b align-top">
                  <td className="py-2 pr-4">
                    <Link href={`/admin/places/${place.id}`} className={linkClass}>
                      {place.title ?? "(başlıksız)"}
                    </Link>
                  </td>
                  <td className="py-2 pr-4 font-mono text-xs">{place.slug}</td>
                  <td className="py-2 pr-4">{CATEGORY_LABELS[place.category]}</td>
                  <td className="py-2 pr-4">
                    <StatusBadge status={place.status} />
                    {place.translationFailed && (
                      <span className="ml-2 inline-block rounded border border-red-700/60 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">
                        çeviri hatası
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4">{place.sourceCount === 0 ? <span className="text-amber-700 dark:text-amber-400">yok</span> : place.sourceCount}</td>
                  <td className="py-2 pr-4">{formatDateTime(place.updatedAt)}</td>
                  <td className="py-2">
                    <Link href={`/admin/places/${place.id}/review`} className={linkClass}>
                      İncele
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function FilterLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded border px-3 py-1 ${active ? "bg-foreground text-background" : ""}`}
    >
      {label}
    </Link>
  );
}
