import Link from "next/link";
import { Suspense } from "react";
import { getAdmin } from "@/server/auth";
import { signOutAdmin } from "../actions";

// Admin shell: top bar + page content. It only *displays* who is signed in. Protection is not done here, because
// layouts are not re-run on client-side navigation; every page and server action calls requireAdmin() itself.
const NAV = [
  { href: "/admin/places", label: "Yapılar" },
  { href: "/admin/sources", label: "Kaynaklar" },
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
      {children}
    </div>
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
