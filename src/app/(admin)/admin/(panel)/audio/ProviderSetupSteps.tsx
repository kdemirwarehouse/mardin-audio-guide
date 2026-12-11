// Shown when automatic audio cannot run. Says what to set in Vercel; never shows a key (T30, ADR-028).
export function ProviderSetupSteps({ problem, requested }: { problem: string | null; requested: boolean }) {
  return (
    <section role={requested ? "alert" : "status"} className="rounded border border-amber-600/60 px-4 py-4 text-sm">
      <h2 className="font-semibold">Ses sağlayıcısı ayarlı değil</h2>
      {problem && <p className="mt-1">{problem}</p>}
      <p className="mt-2">Otomatik ses üretmek için Vercel’de şunları girin (bu sayfadan değiştirilemez):</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Vercel → projeniz → <strong>Settings → Environment Variables</strong>.</li>
        <li>
          <code>TTS_PROVIDER</code> = <code>openai</code> ekleyin.
        </li>
        <li>
          <code>TTS_API_KEY</code> = sağlayıcıdan aldığınız anahtar. Anahtarı yalnızca Vercel’e yapıştırın; sohbete,
          depoya veya bu sayfaya yazmayın.
        </li>
        <li>
          İsteğe bağlı: <code>TTS_MODEL</code>, <code>TTS_VOICE</code> ve maliyet tahmini için{" "}
          <code>TTS_PRICE_PER_1K_CHARS_USD</code> (sağlayıcının fiyat sayfasındaki değerden, 1000 karakter başına dolar).
        </li>
        <li>Ortam olarak <strong>Production</strong>’ı işaretleyin ve kaydedin.</li>
        <li>
          <strong>Deployments</strong> sekmesinde son dağıtımı <strong>Redeploy</strong> edin; değişkenler yalnızca yeni
          dağıtımda geçerli olur. Sonra bu sayfayı yenileyin.
        </li>
      </ol>
      <p className="mt-2 opacity-80">
        Hangi sağlayıcı kullanılacak henüz karar bekliyorsa (T15c) elle MP3 yüklemek her zaman çalışır: yapı sayfasında
        ilgili dilin altındaki “MP3 yükle”.
      </p>
    </section>
  );
}
