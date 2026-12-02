import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSourceForAdmin } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { ActionForm } from "../../_components/form";
import { SourceFields } from "../../_components/SourceFields";
import { NoDatabase, PageLoading, linkClass } from "../../_components/ui";
import { adminDb } from "../../_lib/db";
import { updateSourceAction } from "../actions";

export default function EditSourcePage({ params }: PageProps<"/admin/sources/[id]">) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <EditSource params={params} />
      </Suspense>
    </main>
  );
}

async function EditSource({ params }: { params: PageProps<"/admin/sources/[id]">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const db = adminDb();
  if (!db) return <NoDatabase />;

  const source = await getSourceForAdmin(db, id);
  if (!source) notFound();

  return (
    <>
      <p className="text-sm">
        <Link href="/admin/sources" className={linkClass}>
          ← Kaynaklar
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{source.title}</h1>

      <div className="mt-6">
        <ActionForm action={updateSourceAction} submitLabel="Kaydet">
          <input type="hidden" name="sourceId" value={source.id} />
          <SourceFields source={source} />
        </ActionForm>
      </div>

      <section aria-labelledby="places-heading" className="mt-12 border-t pt-8">
        <h2 id="places-heading" className="text-lg font-semibold">
          Bu kaynağı kullanan yapılar ({source.places.length})
        </h2>
        {source.places.length === 0 ? (
          <p className="mt-2 text-sm opacity-70">Henüz hiçbir yapıya bağlı değil. Bağlamak için yapının düzenleme ekranını kullanın.</p>
        ) : (
          <ul className="mt-3 grid gap-2 text-sm">
            {source.places.map((place) => (
              <li key={place.placeId}>
                <Link href={`/admin/places/${place.placeId}`} className={linkClass}>
                  {place.title ?? place.slug}
                </Link>
                {place.locator && <span className="opacity-70"> · {place.locator}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
