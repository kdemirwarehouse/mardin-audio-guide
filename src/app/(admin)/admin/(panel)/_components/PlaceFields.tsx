import type { AdminPlaceDetail } from "@/server/admin";
import { CATEGORY_OPTIONS } from "../_lib/labels";
import { SelectField, TextArea, TextField } from "./form";

/**
 * Fields of the place form: language-neutral data first, then the canonical (Turkish) text.
 * `slugLocked` = the place was published once; its slug is shown but cannot change (printed QR codes use it, ADR-008).
 */
export function PlaceFields({ place, slugLocked = false }: { place?: AdminPlaceDetail; slugLocked?: boolean }) {
  const text = place?.translation;
  return (
    <>
      {place && <input type="hidden" name="placeId" value={place.id} />}

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold">Yapı bilgileri</legend>
        {slugLocked ? (
          <div className="grid gap-1">
            <span className="text-sm font-medium">Slug</span>
            <code className="text-sm">{place?.slug}</code>
            <input type="hidden" name="slug" value={place?.slug} />
            <p className="text-xs opacity-70">Yayınlanmış yapının slug&apos;ı değiştirilemez; basılı QR kodları bu adrese gider.</p>
          </div>
        ) : (
          <TextField
            name="slug"
            label="Slug"
            required
            defaultValue={place?.slug}
            hint="Küçük harf, rakam ve tire (örn. ulu-cami). QR adresi /p/slug olur; ilk yayından sonra değiştirilemez."
          />
        )}
        <SelectField name="category" label="Kategori" required defaultValue={place?.category ?? "OTHER"} options={CATEGORY_OPTIONS} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="latitude" label="Enlem" inputMode="decimal" defaultValue={place?.latitude} hint="Örn. 37.3128" />
          <TextField name="longitude" label="Boylam" inputMode="decimal" defaultValue={place?.longitude} hint="Örn. 40.7357" />
          <TextField name="builtYearFrom" label="Yapım yılı (başlangıç)" inputMode="numeric" defaultValue={place?.builtYearFrom} />
          <TextField name="builtYearTo" label="Yapım yılı (bitiş)" inputMode="numeric" defaultValue={place?.builtYearTo} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold">Türkçe metin (ana metin)</legend>
        <TextField name="title" label="Başlık" required defaultValue={text?.title} />
        <TextField name="period" label="Dönem" defaultValue={text?.period} hint="Örn. 12. yüzyıl" />
        <TextArea name="summary" label="Özet" rows={3} defaultValue={text?.summary} hint="Kartlarda ve arama sonuçlarında görünen kısa tanıtım." />
        <TextArea name="body" label="Hikâye" required rows={14} defaultValue={text?.body} hint="Kaynaklarla doğrulanamayan bilgi yazmayın; yayından önce İnceleme ekranında kaynaklarla karşılaştırın." />
      </fieldset>
    </>
  );
}
