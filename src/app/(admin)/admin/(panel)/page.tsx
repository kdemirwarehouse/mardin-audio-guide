import Link from "next/link";
import { Suspense } from "react";
import { listPlaces } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { countFailedTranslations } from "@/server/translation";
import { NoDatabase, PageLoading, linkClass } from "./_components/ui";
import { adminDb } from "./_lib/db";
import { STATUS_LABELS, STATUS_ORDER } from "./_lib/labels";

export default function AdminHomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  // The page checks the session itself (second layer); it does not rely on the proxy or the layout.
  const admin = await requireAdmin();
  const db = adminDb();

  return (
    <>
      <h1 className="text-2xl font-semibold">Yönetim paneli</h1>
      <p className="mt-2 opacity-70">Hoş geldin, {admin.name ?? admin.email}.</p>
      {db ? <Counts /> : <div className="mt-6"><NoDatabase /></div>}
    </>
  );
}

async function Counts() {
  const db = adminDb();
  if (!db) return null;
  const places = await listPlaces(db);
  const failedTranslations = await countFailedTranslations(db);
  const counts = new Map<string, number>();
  for (const place of places) counts.set(place.status ?? "NONE", (counts.get(place.status ?? "NONE") ?? 0) + 1);
  const withoutSources = places.filter((place) => place.sourceCount === 0 && place.status !== "ARCHIVED").length;

  return (
    <>
      <h2 className="mt-8 text-lg font-semibold">Yapılar ({places.length})</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATUS_ORDER.map((status) => (
          <li key={status} className="rounded border px-4 py-3">
            <Link href={`/admin/places?status=${status}`} className={linkClass}>
              {STATUS_LABELS[status]}
            </Link>
            <p className="mt-1 text-2xl font-semibold">{counts.get(status) ?? 0}</p>
          </li>
        ))}
      </ul>
      {withoutSources > 0 && (
        <p className="mt-4 text-sm">
          {withoutSources} yapının kaynağı yok; kaynak bağlanmadan yayınlanamaz.{" "}
          <Link href="/admin/places" className={linkClass}>
            Listeye git
          </Link>
        </p>
      )}
      {failedTranslations > 0 && (
        <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">
          {failedTranslations} yapının İngilizce çevirisi başarısız oldu; yapının inceleme ekranından yeniden deneyin.
        </p>
      )}
      <p className="mt-8 flex gap-6 text-sm">
        <Link href="/admin/places/new" className={linkClass}>
          Yeni yapı
        </Link>
        <Link href="/admin/sources/new" className={linkClass}>
          Yeni kaynak
        </Link>
      </p>
    </>
  );
}
