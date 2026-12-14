"use client";

// "Sokak görünümü" section of the place edit screen (T33, ADR-029). The main path: paste the long Google Maps Street View link
// and the fields fill themselves; every field can still be corrected by hand, and a small preview shows what visitors will get
// before anything is saved. The server validates the fields again on save (`parseStreetViewForm`); this form is a convenience.
//
// A client component because the pasted link, the six fields and the preview depend on each other while the admin types.
import { useId, useState } from "react";
import {
  buildStreetViewEmbedUrl,
  buildStreetViewMapsUrl,
  EMPTY_FIELDS,
  fieldsFromPoint,
  getStreetViewEmbedKey,
  isEmptyStreetView,
  pointFromFields,
  readPastedLink,
  type StreetViewFields,
  type StreetViewPoint,
} from "@/lib/street-view";
import { ActionForm, useFormState } from "../../_components/form";
import { removeStreetViewAction, saveStreetViewAction } from "../actions";

const controlClass = "w-full rounded border bg-transparent px-3 py-2 text-sm";
const buttonClass = "rounded border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

interface LinkMessage {
  ok: boolean;
  text: string;
}

export function StreetViewPanel({ placeId, saved }: { placeId: string; saved: StreetViewPoint }) {
  const hasSaved = !isEmptyStreetView(saved);
  const embedKey = getStreetViewEmbedKey();

  return (
    <section aria-labelledby="street-view-heading" className="mt-12 border-t pt-8">
      <h2 id="street-view-heading" className="text-lg font-semibold">
        Sokak görünümü
      </h2>
      <p className="mt-1 text-sm opacity-70">
        İsteğe bağlı. Doluysa (ve yapı yayındaysa) yapı sayfasında Street View için bir düğme çıkar. Site için bir Maps Embed anahtarı ayarlıysa
        &quot;Sokak görünümü&quot; düğmesi görüntüyü Google&apos;dan sayfanın içinde, ziyaretçi bastığında yükler; anahtar yoksa
        &quot;Google Haritalar&apos;da sokak görünümü&quot; bağlantısı Google Haritalar&apos;ı yeni sekmede açar (telefonda çoğunlukla uygulamada). Görüntü
        hiçbir zaman kaydedilmez ve çevrimdışı çalışmaz.
      </p>
      <p className="mt-2 text-sm">
        Durum: <strong>{hasSaved ? "Bu yapı için Street View noktası kayıtlı." : "Street View noktası yok."}</strong>
      </p>
      {embedKey === null && (
        <p className="mt-3 rounded border px-4 py-3 text-sm">
          Maps Embed anahtarı ayarlı değil (<code>NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY</code>), bu yüzden görüntü sayfaya gömülmez: aşağıdaki önizleme
          ve ziyaretçilerin gördüğü düğme Google Haritalar&apos;ı yeni sekmede açan bir bağlantıdır. Anahtar isteğe bağlıdır; eklenirse görüntü
          sayfa içinde açılır (<code>docs/deploy.md</code>).
        </p>
      )}

      <div className="mt-6">
        <ActionForm action={saveStreetViewAction} submitLabel="Kaydet" pendingLabel="Kaydediliyor…" className="grid gap-5">
          <input type="hidden" name="placeId" value={placeId} />
          <StreetViewFormFields saved={saved} embedKey={embedKey} />
        </ActionForm>
      </div>

      {hasSaved && (
        <ActionForm
          action={removeStreetViewAction}
          submitLabel="Street View'ı kaldır"
          pendingLabel="Kaldırılıyor…"
          variant="danger"
          confirmMessage="Bu yapının Street View noktası silinecek; sayfadaki düğme kaybolacak. Devam edilsin mi?"
          className="mt-6 grid gap-2"
        >
          <input type="hidden" name="placeId" value={placeId} />
        </ActionForm>
      )}
    </section>
  );
}

function StreetViewFormFields({ saved, embedKey }: { saved: StreetViewPoint; embedKey: string | null }) {
  const state = useFormState();
  const linkId = useId();
  const [link, setLink] = useState("");
  const [linkMessage, setLinkMessage] = useState<LinkMessage | null>(null);
  const [fields, setFields] = useState<StreetViewFields>(() => fieldsFromPoint(saved));
  // The address the preview shows. Set when a link is read or the admin asks for it, never on every keystroke.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewNote, setPreviewNote] = useState<string | null>(null);

  // After the page reloads with a different stored value (a removal, or a save that stored it in a normalised form) the form starts
  // again from what is stored. Done while rendering, not in an effect: React then re-renders at once, with no flash of the old values.
  const storedKey = JSON.stringify(saved);
  const [seenStoredKey, setSeenStoredKey] = useState(storedKey);
  if (seenStoredKey !== storedKey) {
    setSeenStoredKey(storedKey);
    setFields(fieldsFromPoint(saved));
    setLink("");
    setLinkMessage(null);
  }

  // With a key the preview is the in-page iframe; without one it is a link to Google Maps, worked out from the fields as they are now.
  const mapsPreviewUrl = embedKey === null ? buildStreetViewMapsUrl(pointFromFields(fields)) : null;

  function showPreview(next: StreetViewFields): void {
    if (embedKey === null) return;
    const url = buildStreetViewEmbedUrl(pointFromFields(next), embedKey);
    setPreviewUrl(url);
    setPreviewNote(url ? null : "Önizleme için panorama kimliği ya da enlem ve boylam girin.");
  }

  function onLinkChange(value: string): void {
    setLink(value);
    const reading = readPastedLink(value);
    if (reading.kind === "empty") {
      setLinkMessage(null);
    } else if (reading.kind === "problem") {
      setLinkMessage({ ok: false, text: reading.message });
    } else {
      setFields(reading.fields);
      setLinkMessage({ ok: true, text: "Bağlantı okundu, alanlar dolduruldu. Önizlemeye bakıp Kaydet'e basın." });
      showPreview(reading.fields);
    }
  }

  function setField(name: keyof StreetViewFields, value: string): void {
    setFields((current) => ({ ...current, [name]: value }));
  }

  const errors = state?.fieldErrors ?? {};

  return (
    <>
      <div className="grid gap-1">
        <label htmlFor={linkId} className="text-sm font-medium">
          Google Haritalar Street View bağlantısını yapıştırın
        </label>
        <input
          id={linkId}
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={link}
          onChange={(event) => onLinkChange(event.target.value)}
          placeholder="https://www.google.com/maps/@37.31,40.73,3a,75y,262h,90t/data=…"
          aria-describedby={`${linkId}-hint ${linkId}-message`}
          aria-invalid={linkMessage && !linkMessage.ok ? true : undefined}
          className={controlClass}
        />
        <p id={`${linkId}-hint`} className="text-xs opacity-70">
          Google Haritalar&apos;da Street View&apos;ı açın, adres çubuğundaki uzun bağlantıyı kopyalayın. Kısaltılmış (maps.app.goo.gl) bağlantılar
          açılmaz.
        </p>
        <p
          id={`${linkId}-message`}
          role={linkMessage?.ok === false ? "alert" : "status"}
          className={`text-sm ${linkMessage?.ok === false ? "text-red-700 dark:text-red-400" : ""}`}
        >
          {linkMessage?.text}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="panoId"
          label="Panorama kimliği (isteğe bağlı)"
          hint="Bağlantıdaki !1s… kısmı. Doluysa önce bu görüntü denenir; Google kimlikleri kalıcı saymaz, bu yüzden kimlik bulunamazsa enlem/boylama en yakın görüntü açılır. Boşsa doğrudan enlem/boylam kullanılır."
          value={fields.panoId}
          error={errors.panoId}
          onChange={(value) => setField("panoId", value)}
          className="sm:col-span-2"
        />
        <Field
          name="latitude"
          label="Enlem"
          hint="Kameranın durduğu nokta; yapının kendi koordinatından farklı olabilir."
          inputMode="decimal"
          value={fields.latitude}
          error={errors.latitude}
          onChange={(value) => setField("latitude", value)}
        />
        <Field name="longitude" label="Boylam" inputMode="decimal" value={fields.longitude} error={errors.longitude} onChange={(value) => setField("longitude", value)} />
        <Field
          name="heading"
          label="Yön (derece)"
          hint="Kameranın baktığı yön: 0 kuzey, 90 doğu, 180 güney. −180 ile 360 arası."
          inputMode="decimal"
          value={fields.heading}
          error={errors.heading}
          onChange={(value) => setField("heading", value)}
        />
        <Field
          name="pitch"
          label="Eğim (derece)"
          hint="0 ufuk çizgisi; artı yukarı, eksi aşağı. −90 ile 90 arası."
          inputMode="decimal"
          value={fields.pitch}
          error={errors.pitch}
          onChange={(value) => setField("pitch", value)}
        />
        <Field
          name="fov"
          label="Görüş açısı (derece)"
          hint="10 ile 100 arası; küçük sayı yakınlaştırır. Boşsa Google 90 kullanır."
          inputMode="decimal"
          value={fields.fov}
          error={errors.fov}
          onChange={(value) => setField("fov", value)}
        />
        <div className="flex items-end">
          <button type="button" onClick={() => setFields(EMPTY_FIELDS)} className={buttonClass}>
            Alanları temizle
          </button>
        </div>
      </div>

      {embedKey === null ? (
        <MapsPreview url={mapsPreviewUrl} />
      ) : (
        <EmbedPreview
          url={previewUrl}
          note={previewNote}
          onShow={() => showPreview(fields)}
        />
      )}
    </>
  );
}

/** With an Embed key: the in-page iframe preview, loaded only when asked for (and right after a link was read). */
function EmbedPreview({ url, note, onShow }: { url: string | null; note: string | null; onShow: () => void }) {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onShow} className={buttonClass}>
          {url ? "Önizlemeyi güncelle" : "Önizlemeyi göster"}
        </button>
        <p className="text-xs opacity-70">Önizleme kaydetmeden önce görüntüyü gösterir; görüntü Google&apos;dan yüklenir.</p>
      </div>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
      {url && (
        <iframe
          title="Street View önizlemesi"
          src={url}
          width="600"
          height="300"
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-72 w-full max-w-xl rounded border"
        />
      )}
    </div>
  );
}

/** Without an Embed key: no iframe, a link that opens the point in Google Maps (what visitors get too), so it can be checked before saving. */
function MapsPreview({ url }: { url: string | null }) {
  return (
    <div className="grid gap-2">
      {url ? (
        <p>
          <a href={url} target="_blank" rel="noopener noreferrer" className={`${buttonClass} inline-block`}>
            Google Haritalar&apos;da önizle<span className="sr-only"> (yeni sekmede açılır)</span>
          </a>
        </p>
      ) : (
        <p role="status" className="text-sm">
          Önizleme için panorama kimliği ya da enlem ve boylam girin.
        </p>
      )}
      <p className="text-xs opacity-70">
        Bağlantı, alanlardaki güncel değerlerle (kaydetmeden) noktayı ve açıyı Google Haritalar&apos;da yeni sekmede açar. Görüntü bu sayfaya gömülmez.
      </p>
    </div>
  );
}

function Field({
  name,
  label,
  hint,
  value,
  error,
  inputMode,
  className = "",
  onChange,
}: {
  name: keyof StreetViewFields;
  label: string;
  hint?: string;
  value: string;
  error?: string;
  inputMode?: "decimal";
  className?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`grid gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={controlClass}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs opacity-70">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
