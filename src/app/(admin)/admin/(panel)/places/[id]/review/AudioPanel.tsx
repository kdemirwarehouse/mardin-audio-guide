// Audio per language on the review screen (T15a/T15b, ADR-019, ADR-020): status, preview, generate, upload, remove.
// A server component: the forms are ActionForms bound to the server actions, which check the admin themselves.
import type { AudioStorageKind, TtsProviderInfo } from "@/lib/tts";
import type { AdminAudioView } from "@/server/tts";
import { ActionForm } from "../../../_components/form";
import { StatusBadge } from "../../../_components/ui";
import { AUDIO_LOCALE_TITLES, formatDuration } from "../../../_lib/labels";
import { generateAudioAction, removeAudioAction, uploadAudioAction } from "../../actions";

const inputClass = "w-full rounded border bg-transparent px-3 py-2 text-sm";

export function AudioPanel({
  placeId,
  views,
  provider,
  storage,
}: {
  placeId: string;
  views: AdminAudioView[];
  provider: TtsProviderInfo;
  storage: AudioStorageKind;
}) {
  return (
    <section aria-labelledby="audio-heading" className="mt-10 border-t pt-6">
      <h2 id="audio-heading" className="text-lg font-semibold">
        Sesli anlatım
      </h2>
      <p className="mt-1 text-sm opacity-70">
        Her dil için ses bir kez üretilir veya yüklenir. Metin değişirse ses &ldquo;güncel değil&rdquo; olur ve ziyaretçilere
        gösterilmez; yeni ses hazırlanana kadar sayfa sessiz kalır.
      </p>
      {storage === "unconfigured" && (
        <p role="alert" className="mt-3 rounded border border-red-700/50 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          Ses deposu yapılandırılmamış (<code>BLOB_READ_WRITE_TOKEN</code> eksik): ses yüklenemez ve üretilemez.
        </p>
      )}
      {storage === "local" && (
        <p className="mt-3 rounded border border-amber-600/50 px-4 py-3 text-sm">
          Geliştirme modu: ses dosyaları yerel <code>.local-audio/</code> klasörüne yazılır (Vercel Blob kullanılmıyor).
        </p>
      )}
      {provider.kind === "unconfigured" ? (
        // Misconfigured on purpose-set TTS_PROVIDER = red alert; simply not set (e.g. production) = a plain note (ADR-020 §5).
        <p
          role={provider.requested ? "alert" : undefined}
          className={`mt-3 rounded border px-4 py-3 text-sm ${provider.requested ? "border-red-700/50 text-red-700 dark:text-red-400" : "border-current/30"}`}
        >
          <strong>Ses sağlayıcısı yapılandırılmamış.</strong> {provider.problem} Otomatik ses üretilemez; MP3&apos;ü dışarıda hazırlayıp
          yükleyebilirsiniz.
        </p>
      ) : (
        <p className="mt-3 text-xs opacity-70">Ses sağlayıcısı: {provider.label}</p>
      )}
      <div className="mt-4 grid gap-8">
        {views.map((view) => (
          <LocaleAudio key={view.locale} placeId={placeId} view={view} provider={provider} storage={storage} />
        ))}
      </div>
    </section>
  );
}

function LocaleAudio({
  placeId,
  view,
  provider,
  storage,
}: {
  placeId: string;
  view: AdminAudioView;
  provider: TtsProviderInfo;
  storage: AudioStorageKind;
}) {
  const title = AUDIO_LOCALE_TITLES[view.locale] ?? view.locale;
  const { translation } = view;
  if (!translation) {
    return (
      <article aria-label={title} className="rounded border px-4 py-4">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-2 text-sm opacity-70">Bu dilde henüz metin yok; önce metin (veya çeviri) oluşmalı.</p>
      </article>
    );
  }

  const { audio } = translation;
  const duration = audio ? formatDuration(audio.durationMs) : null;
  const canWrite = storage !== "unconfigured";
  // Generating is offered only when it can change something: no audio yet, or the audio no longer matches the text.
  const canGenerate = provider.canGenerate && canWrite && (!audio || audio.isStale);

  return (
    <article aria-label={title} className="rounded border px-4 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-semibold">{title}</h3>
        <StatusBadge status={translation.status} />
        <AudioBadge audio={audio} />
      </div>

      {audio ? (
        <div className="mt-3">
          {audio.isStale && (
            <p role="alert" className="mb-2 text-sm text-amber-700 dark:text-amber-400">
              Güncel değil: bu ses metnin eski hâli için hazırlandı, ziyaretçilere gösterilmiyor. Yeni ses üretin veya yükleyin.
            </p>
          )}
          {audio.isMock && !audio.isStale && (
            <p className="mb-2 text-sm text-amber-700 dark:text-amber-400">
              Bu bir deneme sesidir (sessiz). Gerçek anlatım için MP3 yükleyin.
            </p>
          )}
          <audio controls preload="none" src={audio.url} className="w-full max-w-xl">
            Tarayıcınız ses oynatmayı desteklemiyor.
          </audio>
          <p className="mt-1 text-xs opacity-70">
            Ses: {audio.voice ?? "—"}
            {duration ? ` · süre ${duration}` : ""}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm opacity-70">Bu dil için ses yok.</p>
      )}

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium">Seslendirme metni ({translation.script.length} karakter)</summary>
        <p className="mt-2 text-xs opacity-70">
          Sesin okuyacağı düz metin (Markdown işaretleri çıkarılmış). Dışarıda ses üretirken bunu kullanın.
        </p>
        <pre lang={view.locale} className="mt-2 max-h-72 overflow-auto rounded border p-3 text-sm whitespace-pre-wrap">
          {translation.script}
        </pre>
      </details>

      <div className="mt-4 flex flex-wrap items-start gap-6">
        {canGenerate && (
          <ActionForm
            action={generateAudioAction}
            submitLabel={provider.kind === "mock" ? "Mock ses üret" : "Ses üret"}
            pendingLabel="Üretiliyor…"
            variant="secondary"
            className="grid gap-2"
          >
            <input type="hidden" name="placeId" value={placeId} />
            <input type="hidden" name="locale" value={view.locale} />
          </ActionForm>
        )}
        {audio && (
          <ActionForm
            action={removeAudioAction}
            submitLabel="Sesi kaldır"
            pendingLabel="Kaldırılıyor…"
            variant="danger"
            confirmMessage="Ses silinecek; bu dilde ziyaretçiler yeni bir ses eklenene kadar anlatımı dinleyemez. Devam edilsin mi?"
            className="grid gap-2"
          >
            <input type="hidden" name="placeId" value={placeId} />
            <input type="hidden" name="locale" value={view.locale} />
          </ActionForm>
        )}
      </div>

      {canWrite && (
        <ActionForm
          action={uploadAudioAction}
          submitLabel="MP3 yükle"
          pendingLabel="Yükleniyor…"
          variant="primary"
          className="mt-6 grid max-w-xl gap-3"
        >
          <input type="hidden" name="placeId" value={placeId} />
          <input type="hidden" name="locale" value={view.locale} />
          {/* The hash of the text shown on this page: the upload is saved for exactly this text, or not at all. */}
          <input type="hidden" name="textHash" value={translation.textHash} />
          <div className="grid gap-1">
            <label htmlFor={`audio-file-${view.locale}`} className="text-sm font-medium">
              MP3 dosyası ({title})
            </label>
            <input
              id={`audio-file-${view.locale}`}
              name="file"
              type="file"
              accept="audio/mpeg,.mp3"
              required
              aria-describedby={`audio-file-hint-${view.locale}`}
              className={inputClass}
            />
            <p id={`audio-file-hint-${view.locale}`} className="text-xs opacity-70">
              Yalnızca MP3, en fazla 4 MB.
            </p>
          </div>
          <div className="grid gap-1">
            <label htmlFor={`audio-note-${view.locale}`} className="text-sm font-medium">
              Not (isteğe bağlı)
            </label>
            <input
              id={`audio-note-${view.locale}`}
              name="note"
              type="text"
              maxLength={80}
              placeholder="ör. VoxCPM2, Colab"
              className={inputClass}
            />
          </div>
        </ActionForm>
      )}
    </article>
  );
}

function AudioBadge({ audio }: { audio: NonNullable<AdminAudioView["translation"]>["audio"] }) {
  const [label, tone] = !audio
    ? ["Ses yok", "border-zinc-500/60"]
    : audio.isStale
      ? ["Güncel değil", "border-amber-600/70 bg-amber-500/10"]
      : audio.isMock
        ? ["Deneme sesi", "border-amber-600/70 bg-amber-500/10"]
        : ["Ses güncel", "border-green-700/70 bg-green-600/10"];
  return <span className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}
