import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { allowedTargets, getPlaceForAdmin, type AdminPlaceDetail } from "@/server/admin";
import { requireAdmin } from "@/server/auth";
import { audioStorageKind, ttsProviderInfo } from "@/lib/tts";
import { getTranslationsForAdmin, type AdminTranslationView } from "@/server/translation";
import { getAudioForAdmin } from "@/server/tts";
import type { ContentStatus } from "@/generated/prisma/enums";
import { ActionForm } from "../../../_components/form";
import { NoDatabase, PageLoading, StatusBadge, linkClass } from "../../../_components/ui";
import { adminDb } from "../../../_lib/db";
import {
  CATEGORY_LABELS,
  JOB_STATUS_LABELS,
  ORIGIN_LABELS,
  SOURCE_TYPE_LABELS,
  STATUS_LABELS,
  formatDateTime,
} from "../../../_lib/labels";
import { changeStatusAction, retryTranslationAction } from "../../actions";
import { AudioPanel } from "./AudioPanel";

// Publish / retry translation (ADR-018) and generate audio (ADR-020: pieces of up to 90 s, read one after another) are slow Server Actions on this page (ADR-021).
export const maxDuration = 300;

export default function ReviewPage({ params }: PageProps<"/admin/places/[id]/review">) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <Suspense fallback={<PageLoading />}>
        <Review params={params} />
      </Suspense>
    </main>
  );
}

async function Review({ params }: { params: PageProps<"/admin/places/[id]/review">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const db = adminDb();
  if (!db) return <NoDatabase />;

  const place = await getPlaceForAdmin(db, id);
  if (!place) notFound();
  const text = place.translation;
  const translations = await getTranslationsForAdmin(db, place.id);
  const audio = await getAudioForAdmin(db, place.id);

  return (
    <>
      <p className="text-sm">
        <Link href="/admin/places" className={linkClass}>
          ← Yapılar
        </Link>
        {" · "}
        <Link href={`/admin/places/${place.id}`} className={linkClass}>
          Metni ve kaynakları düzenle
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">İnceleme: {text?.title ?? place.slug}</h1>
        <StatusBadge status={text?.status ?? null} />
      </div>

      {!text ? (
        <p role="alert" className="mt-6 rounded border border-amber-600/50 px-4 py-3 text-sm">
          Bu yapının Türkçe metni yok. Önce düzenleme ekranından metin ekleyin.
        </p>
      ) : (
        <>
          {text.origin === "AI_RESEARCHED" && (
            <p className="mt-4 rounded border border-amber-600/50 px-4 py-3 text-sm">
              Bu metin yapay zekâ ile hazırlanmış bir taslak. Yayınlamadan önce her iddiayı sağdaki kaynaklarla karşılaştırın.
            </p>
          )}
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <DraftColumn place={place} />
            <SourcesColumn place={place} />
          </div>
          <Actions place={place} status={text.status} />
          <Translations placeId={place.id} canonicalPublished={text.status === "PUBLISHED"} views={translations} />
          <AudioPanel placeId={place.id} views={audio} provider={ttsProviderInfo()} storage={audioStorageKind()} />
          <History place={place} />
        </>
      )}
    </>
  );
}

function DraftColumn({ place }: { place: AdminPlaceDetail }) {
  const text = place.translation!;
  const years =
    place.builtYearFrom !== null || place.builtYearTo !== null
      ? [place.builtYearFrom, place.builtYearTo].filter((y) => y !== null).join("–")
      : null;
  return (
    <section aria-labelledby="draft-heading">
      <h2 id="draft-heading" className="text-lg font-semibold">
        Metin (Türkçe)
      </h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="opacity-70">Kategori</dt>
        <dd>{CATEGORY_LABELS[place.category]}</dd>
        <dt className="opacity-70">Dönem</dt>
        <dd>{text.period ?? "—"}</dd>
        <dt className="opacity-70">Yapım yılı</dt>
        <dd>{years ?? "—"}</dd>
        <dt className="opacity-70">Konum</dt>
        <dd>{place.latitude !== null && place.longitude !== null ? `${place.latitude}, ${place.longitude}` : "—"}</dd>
        <dt className="opacity-70">Metnin kaynağı</dt>
        <dd>{ORIGIN_LABELS[text.origin]}</dd>
      </dl>

      <h3 className="mt-6 text-xl font-semibold">{text.title}</h3>
      {text.summary && <p className="mt-2 italic opacity-80">{text.summary}</p>}
      <div className="mt-4 text-base leading-relaxed whitespace-pre-wrap">{text.body}</div>
    </section>
  );
}

function SourcesColumn({ place }: { place: AdminPlaceDetail }) {
  return (
    <section aria-labelledby="sources-heading">
      <h2 id="sources-heading" className="text-lg font-semibold">
        Kaynaklar ({place.sources.length})
      </h2>
      {place.sources.length === 0 ? (
        <p role="alert" className="mt-3 rounded border border-red-700/50 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          Kaynak yok. Kaynağı olmayan metin yayınlanamaz.{" "}
          <Link href={`/admin/places/${place.id}`} className={linkClass}>
            Kaynak bağla
          </Link>
        </p>
      ) : (
        <ol className="mt-3 grid gap-4">
          {place.sources.map((link, index) => {
            const { source } = link;
            const meta = [source.author, source.publisher, source.year].filter(Boolean).join(" · ");
            return (
              <li key={link.sourceId} className="rounded border px-4 py-3">
                <p className="font-medium">
                  {index + 1}. {source.title}
                </p>
                <p className="text-sm opacity-70">
                  {SOURCE_TYPE_LABELS[source.type]}
                  {meta ? ` · ${meta}` : ""}
                </p>
                {link.locator && (
                  <p className="mt-1 text-sm">
                    <span className="opacity-70">Sayfa / bölüm:</span> {link.locator}
                  </p>
                )}
                {link.note && (
                  <p className="text-sm">
                    <span className="opacity-70">Not:</span> {link.note}
                  </p>
                )}
                {source.url ? (
                  <p className="mt-2 text-sm break-all">
                    <a href={source.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      {source.url}
                    </a>{" "}
                    <span className="opacity-60">(yeni sekmede açılır)</span>
                  </p>
                ) : (
                  <p className="mt-2 text-sm opacity-60">Bağlantı yok (basılı veya sözlü kaynak).</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// Only the moves allowed by allowedTargets() have a button; the server enforces the rules regardless.
const TARGET_BUTTONS: Partial<
  Record<string, { label: string; variant: "primary" | "secondary" | "danger"; confirm?: string }>
> = {
  "DRAFT->IN_REVIEW": { label: "İncelemeye gönder", variant: "primary" },
  "IN_REVIEW->DRAFT": { label: "Taslağa geri gönder", variant: "secondary" },
  "IN_REVIEW->PUBLISHED": {
    label: "Yayınla",
    variant: "primary",
    confirm: "Bu metin sitede herkese açık olacak. Kaynaklarla karşılaştırdığınızdan emin misiniz?",
  },
  "PUBLISHED->DRAFT": {
    label: "Yayından kaldır (taslağa dön)",
    variant: "danger",
    confirm: "Metin siteden kaldırılacak; QR kodları bu yapı için açılmaz. Devam edilsin mi?",
  },
  "PUBLISHED->ARCHIVED": {
    label: "Yayından kaldır (arşivle)",
    variant: "danger",
    confirm: "Metin siteden kaldırılıp arşivlenecek; QR kodları bu yapı için açılmaz. Devam edilsin mi?",
  },
  "ARCHIVED->DRAFT": { label: "Taslağa al", variant: "secondary" },
};

function Actions({ place, status }: { place: AdminPlaceDetail; status: ContentStatus }) {
  const targets = allowedTargets(status);
  const noSources = place.sources.length === 0;
  return (
    <section aria-labelledby="actions-heading" className="mt-10 border-t pt-6">
      <h2 id="actions-heading" className="text-lg font-semibold">
        Durum: {STATUS_LABELS[status]}
      </h2>
      {noSources && (
        <p className="mt-2 text-sm">
          Kaynak bağlanmadan yayınlama sunucu tarafından reddedilir.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-start gap-4">
        {targets.map((to) => {
          const button = TARGET_BUTTONS[`${status}->${to}`];
          if (!button) return null;
          return (
            <ActionForm
              key={to}
              action={changeStatusAction}
              submitLabel={button.label}
              pendingLabel="İşleniyor…"
              variant={button.variant}
              confirmMessage={button.confirm}
              className="grid gap-2"
            >
              <input type="hidden" name="placeId" value={place.id} />
              <input type="hidden" name="to" value={to} />
            </ActionForm>
          );
        })}
      </div>
    </section>
  );
}

const LOCALE_TITLES: Record<string, string> = { en: "İngilizce (en)" };

/** The machine translations, read-only: they are made from the published Turkish text and cannot be edited here (ADR-005, ADR-018). */
function Translations({
  placeId,
  canonicalPublished,
  views,
}: {
  placeId: string;
  canonicalPublished: boolean;
  views: AdminTranslationView[];
}) {
  if (views.length === 0) return null;
  return (
    <section aria-labelledby="translations-heading" className="mt-10 border-t pt-6">
      <h2 id="translations-heading" className="text-lg font-semibold">
        Çeviriler (salt okunur)
      </h2>
      <p className="mt-1 text-sm opacity-70">
        Yalnızca yayındaki Türkçe metinden otomatik üretilir ve insan onayı beklemeden yayınlanır; sitede
        &ldquo;makine çevirisi&rdquo; etiketiyle görünür.
      </p>
      {!canonicalPublished && (
        <p className="mt-3 text-sm">Türkçe metin yayında olmadığı için çeviri üretilmez ve yayınlanmaz.</p>
      )}
      <div className="mt-4 grid gap-8">
        {views.map((view) => (
          <TranslationBlock key={view.locale} placeId={placeId} canonicalPublished={canonicalPublished} view={view} />
        ))}
      </div>
    </section>
  );
}

function TranslationBlock({
  placeId,
  canonicalPublished,
  view,
}: {
  placeId: string;
  canonicalPublished: boolean;
  view: AdminTranslationView;
}) {
  const { translation, job } = view;
  const title = LOCALE_TITLES[view.locale] ?? view.locale;
  return (
    <article aria-label={title} className="rounded border px-4 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-semibold">{title}</h3>
        <StatusBadge status={translation?.status ?? null} />
        {translation && <span className="text-xs opacity-70">{ORIGIN_LABELS[translation.origin]}</span>}
      </div>

      {job && (
        <p
          className={`mt-2 text-sm ${job.status === "FAILED" ? "text-red-700 dark:text-red-400" : ""}`}
          role={job.status === "FAILED" ? "alert" : undefined}
        >
          Son deneme: {JOB_STATUS_LABELS[job.status]} · {formatDateTime(job.updatedAt)} · sağlayıcı: {job.provider} ·
          deneme sayısı: {job.attempts}
          {job.lastError ? ` · ${job.lastError}` : ""}
        </p>
      )}
      {translation?.isStale && (
        <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
          Bu çeviri eski: Türkçe metin çeviriden sonra değişti.
        </p>
      )}

      {translation ? (
        <div lang={view.locale} className="mt-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="opacity-70">Dönem</dt>
            <dd>{translation.period ?? "—"}</dd>
          </dl>
          <h4 className="mt-4 text-lg font-semibold">{translation.title}</h4>
          {translation.summary && <p className="mt-2 italic opacity-80">{translation.summary}</p>}
          <div className="mt-3 leading-relaxed whitespace-pre-wrap">{translation.body}</div>
        </div>
      ) : (
        <p className="mt-3 text-sm opacity-70">Henüz çeviri yok.</p>
      )}

      {canonicalPublished && (
        <ActionForm
          action={retryTranslationAction}
          submitLabel="Çeviriyi yeniden dene"
          pendingLabel="Çevriliyor…"
          variant="secondary"
          className="mt-4 grid gap-2"
        >
          <input type="hidden" name="placeId" value={placeId} />
        </ActionForm>
      )}
    </article>
  );
}

function History({ place }: { place: AdminPlaceDetail }) {
  const text = place.translation!;
  return (
    <section aria-labelledby="history-heading" className="mt-10 border-t pt-6">
      <h2 id="history-heading" className="text-lg font-semibold">
        Geçmiş
      </h2>
      <p className="mt-2 text-sm">
        Son inceleyen: {text.reviewedBy ?? "—"} · {formatDateTime(text.reviewedAt)}
        {" · "}Son yayın: {formatDateTime(text.publishedAt)}
      </p>
      {place.events.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">Henüz durum değişikliği kaydı yok.</p>
      ) : (
        <ul className="mt-3 grid gap-1 text-sm">
          {place.events.map((event) => (
            <li key={event.id}>
              {formatDateTime(event.createdAt)} — {STATUS_LABELS[event.fromStatus]} → {STATUS_LABELS[event.toStatus]} ·{" "}
              <span className="opacity-70">{event.changedBy}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
