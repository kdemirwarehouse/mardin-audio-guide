import { Suspense } from "react";
import { requireAdmin } from "@/server/auth";

// Placeholder home. Content management (places, sources, publishing) arrives in ROADMAP T12.
export default function AdminHomePage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold">Yönetim paneli</h1>
      <Suspense fallback={null}>
        <Welcome />
      </Suspense>
      <p className="mt-4 opacity-70">İçerik yönetimi henüz hazır değil (ROADMAP T12).</p>
    </main>
  );
}

async function Welcome() {
  // The page checks the session itself (second layer); it does not rely on the proxy or the layout.
  const admin = await requireAdmin();
  return <p className="mt-4">Hoş geldin, {admin.name ?? admin.email}.</p>;
}
