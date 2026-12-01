import Link from "next/link";
import { Suspense } from "react";
import { getAdmin } from "@/server/auth";
import { signOutAdmin } from "../actions";

// Admin shell: top bar + page content. It only *displays* who is signed in. Protection is not done here, because
// layouts are not re-run on client-side navigation; every page and server action calls requireAdmin() itself.
export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <Link href="/admin" className="font-semibold">
          Mardin Sesli Rehber · Yönetim
        </Link>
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
