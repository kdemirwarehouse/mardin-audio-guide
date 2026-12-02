import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/server/auth";
import { ActionForm } from "../../_components/form";
import { PlaceFields } from "../../_components/PlaceFields";
import { PageLoading, linkClass } from "../../_components/ui";
import { createPlaceAction } from "../actions";

export default function NewPlacePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <NewPlaceForm />
      </Suspense>
    </main>
  );
}

async function NewPlaceForm() {
  await requireAdmin();
  return (
    <>
      <p className="text-sm">
        <Link href="/admin/places" className={linkClass}>
          ← Yapılar
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Yeni yapı</h1>
      <p className="mt-2 text-sm opacity-70">
        Yapı taslak olarak kaydedilir. Kaynak bağlayıp incelemeye gönderdikten sonra yayınlayabilirsiniz.
      </p>
      <div className="mt-6">
        <ActionForm action={createPlaceAction} submitLabel="Taslak olarak kaydet" className="grid gap-8">
          <PlaceFields />
        </ActionForm>
      </div>
    </>
  );
}
