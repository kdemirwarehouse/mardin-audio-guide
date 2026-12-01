import { Suspense } from "react";
import { isAuthConfigured } from "@/lib/auth";
import { safeAdminRedirect } from "@/lib/auth/redirect";
import { signInWithGitHub } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  GitHubUnavailable: "GitHub şu an yanıt vermedi. Biraz sonra tekrar deneyin.",
  Configuration: "Giriş yapılandırması hatalı. Proje sahibine haber verin.",
};
const GENERIC_ERROR = "Giriş tamamlanamadı. Tekrar deneyin.";

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Yönetici girişi</h1>
      <p className="mt-4 opacity-70">Yalnızca yetkili hesaplar girebilir.</p>
      {/* searchParams is request-time data, so it is read behind a Suspense boundary (Cache Components). */}
      <Suspense fallback={null}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const query = await searchParams;
  const callbackUrl = safeAdminRedirect(query.callbackUrl);
  const error = typeof query.error === "string" ? (ERROR_MESSAGES[query.error] ?? GENERIC_ERROR) : null;
  const configured = isAuthConfigured();

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 rounded border border-red-600/40 px-4 py-3 text-sm">
          {error}
        </p>
      )}
      {!configured && (
        <p role="status" className="mt-6 rounded border border-amber-600/40 px-4 py-3 text-sm">
          Giriş yapılandırılmamış: AUTH_SECRET, AUTH_GITHUB_ID ve AUTH_GITHUB_SECRET ortam değişkenleri eksik.
        </p>
      )}
      <form action={signInWithGitHub} className="mt-8">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <button
          type="submit"
          disabled={!configured}
          className="rounded border px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
        >
          GitHub ile giriş yap
        </button>
      </form>
    </>
  );
}
