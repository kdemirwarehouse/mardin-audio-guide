import Link from "next/link";
import { signOutAdmin } from "../actions";

// Served with status 403 by the proxy (src/server/auth/proxy-gate.ts); a page cannot set a status itself under
// Cache Components. Public on purpose: an unlisted GitHub user never gets a session, so there is nothing to protect.
export default function AdminForbiddenPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Erişim yok (403)</h1>
      <p className="mt-4 opacity-70">Bu GitHub hesabının yönetim paneline erişim yetkisi yok.</p>
      <div className="mt-8 flex items-center gap-4">
        <Link href="/admin/login" className="underline underline-offset-4">
          Giriş sayfasına dön
        </Link>
        <form action={signOutAdmin}>
          <button type="submit" className="underline underline-offset-4">
            Çıkış yap
          </button>
        </form>
      </div>
    </main>
  );
}
