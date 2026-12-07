"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n/config";
import { Button } from "@/components/Button";
import { getSiteCopy } from "../../_lib/copy";

export interface OfflineActionsProps {
  locale: Locale;
}

function subscribeOnlineStatus(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getClientOnlineStatus(): boolean | null {
  if (typeof navigator === "undefined") return null;
  return navigator.onLine;
}

function getServerOnlineStatus(): boolean | null {
  return null;
}

export function OfflineActions({ locale }: OfflineActionsProps) {
  const { offline } = getSiteCopy(locale);
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getClientOnlineStatus,
    getServerOnlineStatus,
  );
  const [sawOnlineEvent, setSawOnlineEvent] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setSawOnlineEvent(true);
    };
    const handleOffline = () => {
      setSawOnlineEvent(false);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleRetry = useCallback(() => {
    setRetrying(true);
    window.location.reload();
  }, []);

  const showReconnected = sawOnlineEvent && isOnline === true;

  return (
    <div className="mt-7 space-y-3">
      {showReconnected && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex items-center gap-2 rounded-[6px] border border-secondary/40 bg-bg px-3.5 py-2.5 text-sm font-medium text-secondary"
        >
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-secondary" />
          <span>{offline.reconnectedNotice}</span>
        </div>
      )}

      <Button variant="primary" fullWidth onClick={handleRetry} disabled={retrying}>
        {retrying ? offline.retryingAction : offline.retryAction}
      </Button>

      <Button variant="secondary" fullWidth href={`/${locale}`}>
        {offline.backHomeAction}
      </Button>
    </div>
  );
}
