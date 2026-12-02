import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/server/auth";
import { ActionForm } from "../../_components/form";
import { SourceFields } from "../../_components/SourceFields";
import { PageLoading, linkClass } from "../../_components/ui";
import { createSourceAction } from "../actions";

export default function NewSourcePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <NewSourceForm />
      </Suspense>
    </main>
  );
}

async function NewSourceForm() {
  await requireAdmin();
  return (
    <>
      <p className="text-sm">
        <Link href="/admin/sources" className={linkClass}>
          ← Kaynaklar
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Yeni kaynak</h1>
      <div className="mt-6">
        <ActionForm action={createSourceAction} submitLabel="Kaydet">
          <SourceFields />
        </ActionForm>
      </div>
    </>
  );
}
