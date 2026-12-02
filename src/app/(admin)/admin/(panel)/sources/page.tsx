import Link from "next/link";
import { Suspense } from "react";
import { listSources } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { NoDatabase, PageLoading, linkClass } from "../_components/ui";
import { adminDb } from "../_lib/db";
import { SOURCE_TYPE_LABELS } from "../_lib/labels";

export default function SourcesPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <SourceList />
      </Suspense>
    </main>
  );
}

async function SourceList() {
  await requireAdmin();
  const db = adminDb();
  const sources = db ? await listSources(db) : [];

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold">Kaynaklar</h1>
        <Link href="/admin/sources/new" className={linkClass}>
          Yeni kaynak ekle
        </Link>
      </div>

      {!db ? (
        <div className="mt-6">
          <NoDatabase />
        </div>
      ) : sources.length === 0 ? (
        <p className="mt-6 opacity-70">Henüz kaynak yok.</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Kaynaklar</caption>
            <thead>
              <tr className="border-b">
                <th scope="col" className="py-2 pr-4 font-medium">Başlık</th>
                <th scope="col" className="py-2 pr-4 font-medium">Tür</th>
                <th scope="col" className="py-2 pr-4 font-medium">Yazar</th>
                <th scope="col" className="py-2 pr-4 font-medium">Yıl</th>
                <th scope="col" className="py-2 font-medium">Bağlı yapı</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((source) => (
                <tr key={source.id} className="border-b align-top">
                  <td className="py-2 pr-4">
                    <Link href={`/admin/sources/${source.id}`} className={linkClass}>
                      {source.title}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">{SOURCE_TYPE_LABELS[source.type]}</td>
                  <td className="py-2 pr-4">{source.author ?? "—"}</td>
                  <td className="py-2 pr-4">{source.year ?? "—"}</td>
                  <td className="py-2">{source.placeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
