import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { translationProviderInfo } from "@/lib/translation";
import { ttsProviderInfo } from "@/lib/tts";
import { getAdmin } from "@/server/auth";
import { signOutAdmin } from "../actions";

// Admin shell: top bar + page content. It only *displays* who is signed in. Protection is not done here, because
// layouts are not re-run on client-side navigation; every page and server action calls requireAdmin() itself.
const NAV = [
  { href: "/admin/places", label: "Yapılar" },
  { href: "/admin/sources", label: "Kaynaklar" },
  { href: "/admin/audio", label: "Eksik sesler" },
  // The page itself is built by Codex (T10b); until it is merged this link answers 404.
  { href: "/admin/qr", label: "QR etiketleri" },
];

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-6 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/admin" className="font-semibold">
            Mardin Sesli Rehber · Yönetim
          </Link>
          <nav aria-label="Yönetim menüsü" className="flex gap-4 text-sm">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="underline-offset-4 hover:underline">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <Suspense fallback={null}>
          <UserBar />
        </Suspense>
      </header>
      <Suspense fallback={null}>
        <TranslationModeBanner />
        <TtsConfigBanner />
      </Suspense>
      {children}
    </div>
  );
}

/**
 * Says out loud when translations are not real (ADR-018 §7): with no TRANSLATION_API_KEY the app uses the "[EN] ..."
 * mock, and in production it translates nothing. `connection()` makes this read the environment at request time
 * instead of freezing it into the prerendered shell at build time.
 */
async function TranslationModeBanner() {
  await connection();
  const { kind } = translationProviderInfo();
  if (kind === "openai") return null;
  if (kind === "unconfigured") {
    return (
      <p role="alert" className="border-b border-red-700/50 px-6 py-2 text-sm text-red-700 dark:text-red-400">
        <strong>Çeviri anahtarı eksik.</strong> <code>TRANSLATION_API_KEY</code> tanımlı değil; canlı ortamda İngilizce
        çeviri yapılmaz ve yayınlanmaz. Türkçe yayınlar etkilenmez.
      </p>
    );
  }
  return (
    <p role="status" className="border-b border-amber-600/50 px-6 py-2 text-sm">
      <strong>Çeviri deneme modunda (mock).</strong> <code>TRANSLATION_API_KEY</code> tanımlı değil; İngilizce metinler
      gerçek çeviri değildir, başına <code>[EN]</code> eklenir. Canlı ortamda bu mod kapalıdır.
    </p>
  );
}

/**
 * Loud only for a mistake: TTS_PROVIDER was set on purpose but cannot work (no key, deprecated model, unknown name; ADR-020 §5).
 * "Not set" is a normal state (production uploads MP3s by hand) and is explained on the review screen instead.
 */
async function TtsConfigBanner() {
  await connection();
  const info = ttsProviderInfo();
  if (info.kind !== "unconfigured" || !info.requested) return null;
  return (
    <p role="alert" className="border-b border-red-700/50 px-6 py-2 text-sm text-red-700 dark:text-red-400">
      <strong>Ses sağlayıcısı yapılandırılmamış.</strong> {info.problem} Otomatik ses üretilemez; MP3 yüklemek çalışmaya devam eder.
    </p>
  );
}

async function UserBar() {
  const result = await getAdmin();
  if (result.status !== "ok") return null;
  return (
    <div className="flex items-center gap-4 text-sm">
      <span className="opacity-70">{result.admin.email}</span>
      <form action={signOutAdmin}>
        <button type="submit" className="underline underline-offset-4">
          Çıkış
        </button>
      </form>
    </div>
  );
}
