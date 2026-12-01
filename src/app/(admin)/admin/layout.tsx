import type { Metadata } from "next";
import "../../globals.css";

// Admin has its own root layout and is not localized (ADR-007). Access control: src/proxy.ts + requireAdmin() (ADR-016).
// This root layout stays auth-free so the login and forbidden pages can use it; the shell with the user bar lives in (panel)/.
export const metadata: Metadata = {
  title: "Yönetim · Mardin Sesli Rehber",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="tr">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
