// Cover photo on the place edit screen (T26, ADR-026): upload / replace, alt text, credit, remove, and a preview of the
// card visitors will see. A server component: the forms are ActionForms bound to the server actions, which check the admin themselves.
import { PlaceCard } from "@/components/PlaceCard";
import type { CoverStorageKind } from "@/lib/images";
import type { PlaceCategory } from "@/generated/prisma/enums";
import type { AdminCover } from "@/server/covers";
import { ActionForm, TextArea, TextField } from "../../_components/form";
import { removeCoverAction, saveCoverAction } from "../actions";

const inputClass = "w-full rounded border bg-transparent px-3 py-2 text-sm";

export function CoverImagePanel({
  placeId,
  cover,
  storage,
  preview,
}: {
  placeId: string;
  cover: AdminCover | null;
  storage: CoverStorageKind;
  /** What the card shows: the Turkish text of the place. */
  preview: { title: string; summary: string | null; period: string | null; category: PlaceCategory };
}) {
  const canWrite = storage !== "unconfigured";

  return (
    <section aria-labelledby="cover-heading" className="mt-12 border-t pt-8">
      <h2 id="cover-heading" className="text-lg font-semibold">
        Kapak fotoğrafı
      </h2>
      <p className="mt-1 text-sm opacity-70">
        Yapı kartında ve yapı sayfasının üstünde görünür. Fotoğraf yoksa kemer simgesi gösterilir. Yüklenen dosya 1600 piksel
        genişliğe küçültülür, WebP&apos;e çevrilir ve konum dahil tüm EXIF bilgisi silinir.
      </p>
      {storage === "unconfigured" && (
        <p role="alert" className="mt-3 rounded border border-red-700/50 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          Fotoğraf deposu yapılandırılmamış (<code>BLOB_READ_WRITE_TOKEN</code> eksik): fotoğraf yüklenemez.
        </p>
      )}
      {storage === "local" && (
        <p className="mt-3 rounded border border-amber-600/50 px-4 py-3 text-sm">
          Geliştirme modu: fotoğraflar yerel <code>.local-covers/</code> klasörüne yazılır (Vercel Blob kullanılmıyor).
        </p>
      )}

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr]">
        <div>
          <p className="mb-2 text-sm font-medium">Kart önizlemesi (Türkçe)</p>
          <PlaceCard
            title={preview.title}
            summary={preview.summary}
            period={preview.period}
            category={preview.category}
            locale="tr"
            coverImageUrl={cover?.url ?? null}
            coverImageAlt={cover?.altTr}
            coverImageCredit={cover?.credit}
            hasAudio={false}
          />
          {!cover && <p className="mt-2 text-xs opacity-70">Henüz fotoğraf yok.</p>}
        </div>

        {canWrite && (
          <div className="grid content-start gap-6">
            <ActionForm
              action={saveCoverAction}
              submitLabel={cover ? "Kaydet" : "Fotoğrafı yükle"}
              pendingLabel="Kaydediliyor…"
              className="grid gap-4"
            >
              <input type="hidden" name="placeId" value={placeId} />
              <div className="grid gap-1">
                <label htmlFor="cover-file" className="text-sm font-medium">
                  {cover ? "Yeni fotoğraf (değiştirmek için)" : "Fotoğraf"}
                  {!cover && <span aria-hidden="true"> *</span>}
                </label>
                <input
                  id="cover-file"
                  name="file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required={!cover}
                  aria-describedby="cover-file-hint"
                  className={inputClass}
                />
                <p id="cover-file-hint" className="text-xs opacity-70">
                  JPEG, PNG veya WebP, en fazla 4 MB. Kendi çektiğiniz ya da lisansı uygun bir fotoğraf olmalı; künye zorunludur.
                </p>
              </div>
              <TextArea
                name="altTr"
                label="Alt metin (Türkçe)"
                required
                rows={3}
                defaultValue={cover?.altTr}
                hint="Fotoğrafta ne göründüğünü bir iki cümleyle yazın; görmeyen ziyaretçiler bunu dinler. İngilizcesi otomatik çevrilir."
              />
              <TextField
                name="credit"
                label="Künye"
                required
                defaultValue={cover?.credit}
                hint='Örn. "Foto: Ad Soyad, CC BY-SA 4.0" veya kendi fotoğrafınız için "Foto: Ad Soyad".'
              />
              <TextField
                name="sourceUrl"
                label="Kaynak bağlantısı (isteğe bağlı)"
                type="url"
                defaultValue={cover?.sourceUrl}
                hint="Fotoğrafın sayfası veya lisans bağlantısı; yalnızca https://. Doluysa künye bu adrese bağlanır."
              />
            </ActionForm>

            {cover && (
              <ActionForm
                action={removeCoverAction}
                submitLabel="Fotoğrafı kaldır"
                pendingLabel="Kaldırılıyor…"
                variant="danger"
                confirmMessage="Fotoğraf ve künyesi silinecek; yapı kartında yeniden kemer simgesi görünür. Devam edilsin mi?"
              >
                <input type="hidden" name="placeId" value={placeId} />
              </ActionForm>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
