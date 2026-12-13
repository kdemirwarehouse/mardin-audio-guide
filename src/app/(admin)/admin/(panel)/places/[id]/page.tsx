import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPlaceForAdmin, listSources, type AdminLinkedSource, type AdminPlaceDetail, type AdminSourceListItem } from "@/server/admin";
import { coverStorageKind } from "@/lib/images";
import { requireAdmin } from "@/server/auth";
import { getGalleryForAdmin } from "@/server/gallery";
import { ActionForm, SelectField, TextField } from "../../_components/form";
import { PlaceFields } from "../../_components/PlaceFields";
import { SourceFields } from "../../_components/SourceFields";
import { GalleryPanel } from "./GalleryPanel";
import { StreetViewPanel } from "./StreetViewPanel";
import { NoDatabase, PageLoading, StatusBadge, linkClass } from "../../_components/ui";
import { adminDb } from "../../_lib/db";
import { SOURCE_TYPE_LABELS } from "../../_lib/labels";
import {
  createAndLinkSourceAction,
  linkSourceAction,
  unlinkSourceAction,
  updatePlaceAction,
} from "../actions";

// Saving the Turkish text can translate it (ADR-018, up to 60 s per call), so this page's Server Actions get the Hobby maximum (ADR-021).
export const maxDuration = 300;

export default function EditPlacePage({ params }: PageProps<"/admin/places/[id]">) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <EditPlace params={params} />
      </Suspense>
    </main>
  );
}

async function EditPlace({ params }: { params: PageProps<"/admin/places/[id]">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const db = adminDb();
  if (!db) return <NoDatabase />;

  const place = await getPlaceForAdmin(db, id);
  if (!place) notFound();
  const allSources = await listSources(db);
  const gallery = await getGalleryForAdmin(db, place.id);
  const linkedIds = new Set(place.sources.map((link) => link.sourceId));
  const available = allSources.filter((source) => !linkedIds.has(source.id));

  const status = place.translation?.status ?? null;
  const slugLocked = status === "PUBLISHED" || place.translation?.publishedAt != null;

  return (
    <>
      <p className="text-sm">
        <Link href="/admin/places" className={linkClass}>
          ← Yapılar
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{place.translation?.title ?? place.slug}</h1>
        <StatusBadge status={status} />
      </div>
      <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <Link href={`/admin/places/${place.id}/review`} className={linkClass}>
          İnceleme ve yayın ekranı →
        </Link>
      </p>
      {status === "PUBLISHED" && (
        <p className="mt-4 rounded border border-amber-600/50 px-3 py-2 text-sm">
          Bu metin yayında. Kaydettiğiniz değişiklik hemen sitede görünür ve inceleyen kişi olarak sizin adınızla yeniden damgalanır.
        </p>
      )}

      <div className="mt-8">
        <ActionForm action={updatePlaceAction} submitLabel="Kaydet" className="grid gap-8">
          <PlaceFields place={place} slugLocked={slugLocked} />
        </ActionForm>
      </div>

      <SourcesSection place={place} available={available} />

      {place.translation && (
        <GalleryPanel
          placeId={place.id}
          items={gallery}
          storage={coverStorageKind()}
          preview={{
            title: place.translation.title,
            summary: place.translation.summary,
            period: place.translation.period,
            category: place.category,
          }}
        />
      )}

      <StreetViewPanel placeId={place.id} saved={place.streetView} />
    </>
  );
}

function SourcesSection({ place, available }: { place: AdminPlaceDetail; available: AdminSourceListItem[] }) {
  return (
    <section aria-labelledby="sources-heading" className="mt-12 border-t pt-8">
      <h2 id="sources-heading" className="text-lg font-semibold">
        Kaynaklar ({place.sources.length})
      </h2>
      <p className="mt-1 text-sm opacity-70">Kaynağı olmayan yapı yayınlanamaz. Yayındaki bir yapının son kaynağı çözülemez.</p>

      {place.sources.length === 0 ? (
        <p className="mt-4 rounded border border-amber-600/50 px-3 py-2 text-sm">Henüz kaynak bağlı değil.</p>
      ) : (
        <ul className="mt-4 grid gap-4">
          {place.sources.map((link) => (
            <LinkedSource key={link.sourceId} placeId={place.id} link={link} />
          ))}
        </ul>
      )}

      <details className="mt-8 rounded border px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium">Mevcut bir kaynağı bağla</summary>
        <div className="mt-4">
          {available.length === 0 ? (
            <p className="text-sm opacity-70">Bağlanabilecek başka kaynak yok. Aşağıdan yeni kaynak oluşturun.</p>
          ) : (
            <ActionForm action={linkSourceAction} submitLabel="Bağla" pendingLabel="Bağlanıyor…">
              <input type="hidden" name="placeId" value={place.id} />
              <SelectField
                name="sourceId"
                label="Kaynak"
                required
                placeholder="Seçin…"
                options={available.map((s) => ({ value: s.id, label: `${s.title}${s.author ? ` — ${s.author}` : ""}${s.year ? ` (${s.year})` : ""}` }))}
              />
              <TextField name="locator" label="Sayfa / bölüm" hint="Örn. s. 112–118" />
              <TextField name="note" label="Not" />
            </ActionForm>
          )}
        </div>
      </details>

      <details className="mt-4 rounded border px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium">Yeni kaynak oluştur ve bağla</summary>
        <div className="mt-4">
          <ActionForm action={createAndLinkSourceAction} submitLabel="Oluştur ve bağla" pendingLabel="Kaydediliyor…">
            <input type="hidden" name="placeId" value={place.id} />
            <SourceFields />
            <TextField name="locator" label="Sayfa / bölüm" hint="Bu yapı için: örn. s. 112–118" />
            <TextField name="note" label="Not (bu yapı için)" />
          </ActionForm>
        </div>
      </details>
    </section>
  );
}

function LinkedSource({ placeId, link }: { placeId: string; link: AdminLinkedSource }) {
  const { source } = link;
  return (
    <li className="rounded border px-4 py-3">
      <p className="font-medium">
        <Link href={`/admin/sources/${source.id}`} className={linkClass}>
          {source.title}
        </Link>
      </p>
      <p className="text-sm opacity-70">
        {SOURCE_TYPE_LABELS[source.type]}
        {source.author ? ` · ${source.author}` : ""}
        {source.year ? ` · ${source.year}` : ""}
      </p>
      {source.url && (
        <p className="mt-1 text-sm break-all">
          <a href={source.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {source.url}
          </a>
        </p>
      )}

      <div className="mt-4 grid gap-6 sm:grid-cols-[1fr_auto]">
        <ActionForm action={linkSourceAction} submitLabel="Alıntı bilgisini kaydet" variant="secondary" className="grid gap-3">
          <input type="hidden" name="placeId" value={placeId} />
          <input type="hidden" name="sourceId" value={source.id} />
          <TextField name="locator" label="Sayfa / bölüm" defaultValue={link.locator} />
          <TextField name="note" label="Not" defaultValue={link.note} />
        </ActionForm>
        <ActionForm
          action={unlinkSourceAction}
          submitLabel="Bağlantıyı çöz"
          pendingLabel="Çözülüyor…"
          variant="danger"
          confirmMessage="Bu kaynağın bu yapıyla bağlantısı çözülsün mü? (Kaynak silinmez.)"
        >
          <input type="hidden" name="placeId" value={placeId} />
          <input type="hidden" name="sourceId" value={source.id} />
        </ActionForm>
      </div>
    </li>
  );
}
