"use client";

import dynamic from "next/dynamic";
import type { Locale } from "@/lib/i18n/config";

const LazyInstallPrompt = dynamic(
  () => import("./InstallPrompt").then((mod) => mod.InstallPrompt),
  { ssr: false },
);

export function InstallPromptLoader({ locale }: { locale: Locale }) {
  return <LazyInstallPrompt locale={locale} />;
}
