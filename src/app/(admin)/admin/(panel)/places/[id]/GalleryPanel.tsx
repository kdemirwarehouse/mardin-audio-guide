// Photos of a place on the edit screen (T27, ADR-027): up to five, the first is the cover. Add by file or by Wikimedia Commons
// link, edit alt text / credit, reorder, remove, and see the card visitors get. A server component: the forms are ActionForms
// bound to the server actions, which check the admin themselves.
import Image from "next/image";
import { PlaceCard } from "@/components/PlaceCard";
import type { PlaceCategory } from "@/generated/prisma/enums";
import type { CoverStorageKind } from "@/lib/images";
import { MAX_GALLERY_IMAGES, type GalleryItem } from "@/server/gallery";
import { ActionForm, TextArea, TextField } from "../../_components/form";
import { addImageAction, moveImageAction, removeImageAction, updateImageAction } from "../actions";

const inputClass = "w-full rounded border bg-transparent px-3 py-2 text-sm";
const ALT_HINT = "Fotoğrafta ne göründüğünü bir iki cümleyle yazın; görmeyen ziyaretçiler bunu dinler. İngilizcesi otomatik çevrilir.";

export function GalleryPanel({
  placeId,
  items,
  storage,
  preview,
}: {
  placeId: string;
  items: GalleryItem[];
  storage: CoverStorageKind;
  /** What the card shows: the Turkish text of the place. */
  preview: { title: string; summary: string | null; period: string | null; category: PlaceCategory };
}) {
  const canWrite = storage !== "unconfigured";
  const full = items.length >= MAX_GALLERY_IMAGES;

  return (
    <section aria-labelledby="gallery-heading" className="mt-12 border-t pt-8">
      <h2 id="gallery-heading" className="text-lg font-semibold">
        Fotoğraflar ({items.length}/{MAX_GALLERY_IMAGES})
      </h2>
      <p className="mt-1 text-sm opacity-70">
        1 ile {MAX_GALLERY_IMAGES} arası fotoğraf; ilki kapaktır (kartta ve sayfanın üstünde ilk görünen). Ziyaretçi yapıyı ilk fotoğraftan
        tanımazsa kaydırıp diğerlerine bakar. Fotoğraf yoksa kemer simgesi gösterilir. Yüklenen dosya 1600 piksel genişliğe küçültülür,
        WebP&apos;e çevrilir ve konum dahil tüm EXIF bilgisi silinir.
      </p>
      {storage === "unconfigured" && (
        <p role="alert" className="mt-3 rounded border border-red-700/50 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          Fotoğraf deposu yapılandırılmamış (<code>BLOB_READ_WRITE_TOKEN</code> eksik): fotoğraf eklenemez.
        </p>
      )}
      {storage === "local" && (
        <p className="mt-3 rounded border border-amber-600/50 px-4 py-3 text-sm">
          Geliştirme modu: fotoğraflar yerel <code>.local-covers/</code> klasörüne yazılır (Vercel Blob kullanılmıyor).
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div>
          <p className="mb-2 text-sm font-medium">Kart önizlemesi (Türkçe)</p>
          <PlaceCard
            title={preview.title}
            summary={preview.summary}
            period={preview.period}
            category={preview.category}
            locale="tr"
            images={items.map((item) => ({ url: item.url, alt: item.altTr, credit: item.credit, sourceUrl: item.sourceUrl }))}
            hasAudio={false}
          />
          {items.length === 0 && <p className="mt-2 text-xs opacity-70">Henüz fotoğraf yok.</p>}
        </div>

        <div className="grid content-start gap-8">
          {items.length > 0 && (
            <ol className="grid gap-6">
              {items.map((item, index) => (
                <PhotoItem key={item.id} placeId={placeId} item={item} first={index === 0} last={index === items.length - 1} canWrite={canWrite} />
              ))}
            </ol>
          )}

          {canWrite && !full && <AddPhoto placeId={placeId} first={items.length === 0} />}
          {full && <p className="rounded border border-amber-600/50 px-4 py-3 text-sm">En fazla {MAX_GALLERY_IMAGES} fotoğraf eklenebilir; yenisi için önce birini kaldırın.</p>}
        </div>
      </div>
    </section>
  );
}

function PhotoItem({ placeId, item, first, last, canWrite }: { placeId: string; item: GalleryItem; first: boolean; last: boolean; canWrite: boolean }) {
  const label = `${item.position + 1}. fotoğraf${first ? " (kapak)" : ""}`;
  return (
    <li className="rounded border p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-semibold">{label}</h3>
        {canWrite && (
          <div className="ml-auto flex flex-wrap gap-2">
            {!first && <MoveButton placeId={placeId} imageId={item.id} direction="up" />}
            {!last && <MoveButton placeId={placeId} imageId={item.id} direction="down" />}
          </div>
        )}
      </div>

      <div className="mt-3 grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded border">
          <Image src={item.url} alt={item.altTr || label} fill sizes="160px" unoptimized className="object-cover" />
        </div>
        {canWrite && (
          <ActionForm action={updateImageAction} submitLabel="Kaydet" pendingLabel="Kaydediliyor…" variant="secondary" className="grid gap-3">
            <input type="hidden" name="placeId" value={placeId} />
            <input type="hidden" name="imageId" value={item.id} />
            <TextArea name="altTr" label="Alt metin (Türkçe)" required rows={2} defaultValue={item.altTr} hint={ALT_HINT} />
            <TextField name="credit" label="Künye" required defaultValue={item.credit} />
            <TextField name="sourceUrl" label="Kaynak bağlantısı (isteğe bağlı)" type="url" defaultValue={item.sourceUrl} hint="Yalnızca https://." />
          </ActionForm>
        )}
      </div>

      {canWrite && (
        <ActionForm
          action={removeImageAction}
          submitLabel="Fotoğrafı kaldır"
          pendingLabel="Kaldırılıyor…"
          variant="danger"
          confirmMessage={
            first
              ? "Bu kapak fotoğrafı silinecek; sıradaki fotoğraf kapak olur. Devam edilsin mi?"
              : "Fotoğraf ve künyesi silinecek. Devam edilsin mi?"
          }
          className="mt-4 grid gap-2"
        >
          <input type="hidden" name="placeId" value={placeId} />
          <input type="hidden" name="imageId" value={item.id} />
        </ActionForm>
      )}
    </li>
  );
}

function MoveButton({ placeId, imageId, direction }: { placeId: string; imageId: string; direction: "up" | "down" }) {
  return (
    <ActionForm
      action={moveImageAction}
      submitLabel={direction === "up" ? "↑ Yukarı" : "↓ Aşağı"}
      pendingLabel="Taşınıyor…"
      variant="secondary"
      className="grid"
    >
      <input type="hidden" name="placeId" value={placeId} />
      <input type="hidden" name="imageId" value={imageId} />
      <input type="hidden" name="direction" value={direction} />
    </ActionForm>
  );
}

function AddPhoto({ placeId, first }: { placeId: string; first: boolean }) {
  return (
    <div className="rounded border p-4">
      <h3 className="font-semibold">{first ? "İlk fotoğrafı (kapak) ekle" : "Fotoğraf ekle"}</h3>
      <ActionForm action={addImageAction} submitLabel="Fotoğrafı ekle" pendingLabel="Ekleniyor…" className="mt-3 grid gap-4">
        <input type="hidden" name="placeId" value={placeId} />

        <fieldset className="grid gap-3 rounded border p-3">
          <legend className="px-1 text-sm font-medium">Fotoğraf: dosya yükleyin veya Commons bağlantısı girin</legend>
          <div className="grid gap-1">
            <label htmlFor="photo-file" className="text-sm font-medium">
              Dosya
            </label>
            <input id="photo-file" name="file" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-file-hint" className={inputClass} />
            <p id="photo-file-hint" className="text-xs opacity-70">
              JPEG, PNG veya WebP, en fazla 4 MB. Kendi çektiğiniz ya da lisansı uygun bir fotoğraf olmalı; künye zorunludur.
            </p>
          </div>
          <TextField
            name="commonsUrl"
            label="Wikimedia Commons dosya sayfası bağlantısı"
            type="url"
            hint="Örn. https://commons.wikimedia.org/wiki/File:… Yalnızca CC0, kamu malı, CC BY ve CC BY-SA kabul edilir; künye ve kaynak bağlantısı Commons'tan otomatik dolar."
          />
        </fieldset>

        <TextArea name="altTr" label="Alt metin (Türkçe)" required rows={2} hint={ALT_HINT} />
        <TextField
          name="credit"
          label="Künye (dosya yüklerken zorunlu)"
          hint='Örn. "Foto: Ad Soyad, CC BY-SA 4.0" veya kendi fotoğrafınız için "Foto: Ad Soyad". Commons bağlantısında boş bırakın.'
        />
        <TextField name="sourceUrl" label="Kaynak bağlantısı (isteğe bağlı)" type="url" hint="Dosya yüklerken: fotoğrafın sayfası veya lisans bağlantısı; yalnızca https://." />
      </ActionForm>
    </div>
  );
}
