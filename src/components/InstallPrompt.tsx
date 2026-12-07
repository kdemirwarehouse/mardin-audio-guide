"use client";

import { useCallback, useEffect, useId, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import type { Locale } from "@/lib/i18n/config";

const DISMISS_STORAGE_KEY = "mag:install-prompt:dismissed-at";
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

export type InstallPromptVariant = "prompt" | "ios";

export interface InstallPromptProps {
  locale: Locale;
  /**
   * Optional static preview mode for `_styleguide` and visual testing.
   * When set, renders immediately without reading browser install events or `localStorage`.
   */
  previewVariant?: InstallPromptVariant;
  className?: string;
}

const COPY: Record<
  Locale,
  {
    regionLabel: string;
    title: string;
    promptBody: string;
    iosBody: string;
    installAction: string;
    installingAction: string;
    notNowAction: string;
    dismissLabel: string;
    restorePreview: string;
  }
> = {
  tr: {
    regionLabel: "Uygulama yükleme önerisi",
    title: "Ana ekrana ekle",
    promptBody: "Mardin Sesli Rehber'i telefonunuza ekleyip tek dokunuşla açın.",
    iosBody: "Paylaş düğmesine dokunup \"Ana Ekrana Ekle\" seçeneğini seçin.",
    installAction: "Yükle",
    installingAction: "Açılıyor…",
    notNowAction: "Şimdi değil",
    dismissLabel: "Yükleme önerisini kapat",
    restorePreview: "Öneriyi yeniden göster",
  },
  en: {
    regionLabel: "App install suggestion",
    title: "Add to home screen",
    promptBody: "Add Mardin Audio Guide to your phone for quick, one-tap access.",
    iosBody: "Tap Share, then choose \"Add to Home Screen\".",
    installAction: "Install",
    installingAction: "Opening…",
    notNowAction: "Not now",
    dismissLabel: "Dismiss install prompt",
    restorePreview: "Show prompt again",
  },
};

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const mediaStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const navigatorStandalone =
    "standalone" in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return mediaStandalone || navigatorStandalone;
}

function isIosSafariBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/i.test(ua);
  return isSafari;
}

function isRecentlyDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function persistDismissal(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
  } catch {
    // Private browsing or blocked storage: dismiss for current session only.
  }
}

function subscribeNoop(): () => void {
  return () => {};
}

function getClientEnvironmentSnapshot(): "ios" | "eligible" | "hidden" {
  if (isStandaloneMode() || isRecentlyDismissed()) return "hidden";
  if (isIosSafariBrowser()) return "ios";
  return "eligible";
}

function getServerEnvironmentSnapshot(): "ios" | "eligible" | "hidden" {
  return "hidden";
}

function ArchBadgeIcon() {
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-primary text-on-primary"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M5.5 19V11.8C5.5 8.1 8.4 5.4 12 4.2C15.6 5.4 18.5 8.1 18.5 11.8V19"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <line
          x1="4"
          y1="19"
          x2="20"
          y2="19"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <line
          x1="10"
          y1="12.5"
          x2="10"
          y2="16"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="12"
          y1="10.5"
          x2="12"
          y2="16"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="14"
          y1="12.5"
          x2="14"
          y2="16"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function ShareHintIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="inline-block shrink-0 align-text-bottom text-primary"
    >
      <path
        d="M10 3.25V12.5M10 3.25L6.75 6.5M10 3.25L13.25 6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 10.5V15.25C5 16.08 5.67 16.75 6.5 16.75H13.5C14.33 16.75 15 16.08 15 15.25V10.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function InstallPrompt({
  locale,
  previewVariant,
  className = "",
}: InstallPromptProps) {
  const copy = COPY[locale];
  const headingId = useId();
  const descriptionId = useId();
  const envState = useSyncExternalStore(
    subscribeNoop,
    getClientEnvironmentSnapshot,
    getServerEnvironmentSnapshot,
  );

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isPrompting, setIsPrompting] = useState(false);

  useEffect(() => {
    if (previewVariant) return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (isStandaloneMode() || isRecentlyDismissed()) return;
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [previewVariant]);

  const handleDismiss = useCallback(() => {
    setDismissed(true);
    setDeferredPrompt(null);
    if (!previewVariant) {
      persistDismissal();
    }
  }, [previewVariant]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleDismiss();
      }
    },
    [handleDismiss],
  );

  const handleInstall = useCallback(async () => {
    if (previewVariant) {
      setDismissed(true);
      return;
    }
    if (!deferredPrompt || isPrompting) return;

    setIsPrompting(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      } else {
        setDismissed(true);
        persistDismissal();
      }
    } catch {
      // Ignore canceled or unsupported browser prompt errors.
    } finally {
      setDeferredPrompt(null);
      setIsPrompting(false);
    }
  }, [deferredPrompt, isPrompting, previewVariant]);

  if (previewVariant && dismissed) {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={() => setDismissed(false)}
          className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[6px] border border-border-strong px-4 text-sm font-medium text-ink transition-colors hover:bg-surface/60"
        >
          {copy.restorePreview}
        </button>
      </div>
    );
  }

  let activeVariant: InstallPromptVariant | null = null;
  if (previewVariant) {
    activeVariant = previewVariant;
  } else if (!dismissed && !installed && envState !== "hidden") {
    if (deferredPrompt) {
      activeVariant = "prompt";
    } else if (envState === "ios") {
      activeVariant = "ios";
    }
  }

  if (!activeVariant) return null;

  return (
    <aside
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      onKeyDown={handleKeyDown}
      className={[
        "rounded-[8px] border border-border bg-surface p-4 text-ink sm:p-5",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-start gap-3.5">
        <ArchBadgeIcon />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 id={headingId} className="font-serif text-[18px] leading-[24px] font-medium text-ink">
              {copy.title}
            </h2>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label={copy.dismissLabel}
              className="-mr-2 -mt-2 inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-bg/60 hover:text-ink"
            >
              <CloseIcon />
            </button>
          </div>

          {activeVariant === "prompt" ? (
            <>
              <p id={descriptionId} className="mt-1 text-base leading-6 text-ink-muted">
                {copy.promptBody}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={isPrompting}
                  aria-busy={isPrompting}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPrompting ? copy.installingAction : copy.installAction}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[6px] border border-border-strong bg-transparent px-4 text-sm font-medium text-ink transition-colors hover:bg-bg/50"
                >
                  {copy.notNowAction}
                </button>
              </div>
            </>
          ) : (
            <p id={descriptionId} className="mt-1 flex items-start gap-1.5 text-base leading-6 text-ink-muted">
              <span className="mt-1 shrink-0">
                <ShareHintIcon />
              </span>
              <span>{copy.iosBody}</span>
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
