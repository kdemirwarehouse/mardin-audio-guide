import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ttsPricing, ttsProviderInfo } from "@/lib/tts";
import { requireAdmin } from "@/server/auth";
import { getBulkAudioOverview } from "@/server/tts";
import { NoDatabase, PageLoading, linkClass } from "../_components/ui";
import { adminDb } from "../_lib/db";
import { BulkAudioRunner } from "./BulkAudioRunner";
import { ProviderSetupSteps } from "./ProviderSetupSteps";

// One bulk request voices one text; the admin pages stop at 300 s.
export const maxDuration = 300;

export default function BulkAudioPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Eksik sesleri üret</h1>
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  await requireAdmin();
  await connection(); // read the TTS settings at request time, not at build time
  const db = adminDb();
  if (!db) return <NoDatabase />;

  const info = ttsProviderInfo();
  const pricing = ttsPricing();
  const { missing, existing } = await getBulkAudioOverview(db);
  const free = info.kind === "mock";

  return (
    <div className="mt-4 space-y-8">
      <p className="text-sm opacity-80">
        Yayındaki metinlerden sesi olmayanlar burada listelenir. Her yapı ve dil ayrı bir istekte üretilir; biri hata
        verirse diğerleri devam eder. Var olan sese bu liste dokunmaz. Tek bir yapının sesini{" "}
        <Link className={linkClass} href="/admin/places">yapı sayfasından</Link> da üretebilir veya MP3 yükleyebilirsiniz.
      </p>

      {!info.canGenerate ? (
        <ProviderSetupSteps problem={info.problem} requested={info.requested} />
      ) : (
        <p className="rounded border px-4 py-3 text-sm">
          <strong>Ses sağlayıcısı:</strong> {info.label}
          {free && " — sessiz deneme sesi üretir; gerçek anlatım için sağlayıcı ayarlayın."}
        </p>
      )}

      <section aria-labelledby="missing-heading">
        <h2 id="missing-heading" className="text-lg font-semibold">Sesi olmayanlar ({missing.length})</h2>
        <BulkAudioRunner
          mode="missing"
          items={missing}
          canGenerate={info.canGenerate}
          free={free}
          usdPer1000Chars={pricing.usdPer1000Chars}
        />
      </section>

      <section aria-labelledby="existing-heading">
        <h2 id="existing-heading" className="text-lg font-semibold">Sesi olanlar — yeniden üret ({existing.length})</h2>
        <p className="mt-1 text-sm opacity-80">
          Yeniden üretmek mevcut sesin yerine yenisini koyar ve eskisini siler; sağlayıcıya yeniden ödeme yapılır. Bu
          yüzden ayrıdır ve her seçim tek tek işaretlenir. Metni sonradan değişen sesler “güncel değil” diye işaretlidir.
        </p>
        <BulkAudioRunner
          mode="regenerate"
          items={existing}
          canGenerate={info.canGenerate}
          free={free}
          usdPer1000Chars={pricing.usdPer1000Chars}
        />
      </section>
    </div>
  );
}
