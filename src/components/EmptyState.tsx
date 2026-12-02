import type { Locale } from "@/lib/i18n/config";
import { Button } from "./Button";

export type EmptyStateVariant = "no-places" | "empty-category";

export interface EmptyStateProps {
  variant: EmptyStateVariant;
  locale: Locale;
  /** Optional override for heading. */
  title?: string;
  /** Optional override for supporting copy. */
  description?: string;
  /** Optional reset/secondary action (commonly used with `empty-category`). */
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  className?: string;
}

const DEFAULT_COPY: Record<
  Locale,
  Record<EmptyStateVariant, { title: string; description: string; actionLabel?: string }>
> = {
  tr: {
    "no-places": {
      title: "Yapılar yakında burada olacak",
      description:
        "Doğrulanmış tarihî anlatımlar hazırlandıkça Mardin'in taş yapıları burada listelenecek.",
    },
    "empty-category": {
      title: "Bu kategoride henüz yapı yok",
      description:
        "Başka bir kategori seçerek veya tüm yapıları görüntüleyerek keşfe devam edebilirsiniz.",
      actionLabel: "Tüm yapıları göster",
    },
  },
  en: {
    "no-places": {
      title: "Places will appear here soon",
      description:
        "Verified stories of Mardin's historic stone buildings will be listed here as they are published.",
    },
    "empty-category": {
      title: "No places in this category yet",
      description:
        "Try selecting another category or view all published places to continue exploring.",
      actionLabel: "Show all places",
    },
  },
};

function StoneArchIcon({ variant }: { variant: EmptyStateVariant }) {
  if (variant === "empty-category") {
    return (
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="mx-auto text-secondary"
      >
        <circle cx="18.5" cy="18.5" r="10.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M26.5 26.5L34 34" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M14.5 18.5H22.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="mx-auto text-secondary"
    >
      <path
        d="M8 34V20C8 12.268 13.3726 7 20 7C26.6274 7 32 12.268 32 20V34"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M14 34V22C14 17.5817 16.6863 14.5 20 14.5C23.3137 14.5 26 17.5817 26 22V34"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <line x1="5" y1="34" x2="35" y2="34" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyState({
  variant,
  locale,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  className = "",
}: EmptyStateProps) {
  const defaults = DEFAULT_COPY[locale][variant];
  const resolvedTitle = title ?? defaults.title;
  const resolvedDescription = description ?? defaults.description;
  const resolvedActionLabel = actionLabel ?? defaults.actionLabel;
  const showAction = Boolean(resolvedActionLabel && (onAction || actionHref));

  return (
    <div
      className={[
        "rounded-[8px] bg-surface border border-border/70 px-6 py-8 text-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <StoneArchIcon variant={variant} />
      <h3 className="text-display-h3 text-ink mt-4">{resolvedTitle}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink-muted">
        {resolvedDescription}
      </p>

      {showAction && resolvedActionLabel && (
        <div className="mt-5 flex justify-center">
          {actionHref ? (
            <Button variant="secondary" href={actionHref}>
              {resolvedActionLabel}
            </Button>
          ) : (
            <Button variant="secondary" onClick={onAction}>
              {resolvedActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
