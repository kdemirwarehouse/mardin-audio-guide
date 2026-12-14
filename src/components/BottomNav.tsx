import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";

export type NavTab = "discover" | "map" | "about";

export interface BottomNavProps {
  locale: Locale;
  activeTab?: NavTab | null;
  /** Use `fixed` for real pages and `static` for styleguide / embedded previews. */
  position?: "fixed" | "static";
  /** Disable real route navigation when showing non-interactive or local tab previews. */
  onTabSelect?: (tab: NavTab) => void;
  className?: string;
}

function DiscoverIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M15.5 8.5L13.5 13.5L8.5 15.5L10.5 10.5L15.5 8.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.75 6.25L9 4.25L15 6.75L20.25 4.75V17.75L15 19.75L9 17.25L3.75 19.25V6.25Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 4.25V17.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M15 6.75V19.75" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function AboutIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11V16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function BottomNav({
  locale,
  activeTab = "discover",
  position = "fixed",
  onTabSelect,
  className = "",
}: BottomNavProps) {
  const items: Array<{ id: NavTab; label: string; href: string; icon: React.ReactNode }> = [
    {
      id: "discover",
      label: locale === "tr" ? "Keşfet" : "Explore",
      href: `/${locale}`,
      icon: <DiscoverIcon />,
    },
    {
      id: "map",
      label: locale === "tr" ? "Harita" : "Map",
      href: `/${locale}/map`,
      icon: <MapIcon />,
    },
    {
      id: "about",
      label: locale === "tr" ? "Hakkında" : "About",
      href: `/${locale}/about`,
      icon: <AboutIcon />,
    },
  ];

  return (
    <nav
      aria-label={locale === "tr" ? "Ana gezinme" : "Primary navigation"}
      data-bottom-nav={position === "fixed" ? "true" : undefined}
      className={[
        position === "fixed"
          ? "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
          : "w-full border-t border-border bg-bg",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="mx-auto grid max-w-xl grid-cols-3 gap-2 px-3 py-2">
        {items.map((item) => {
          const isActive = item.id === activeTab;
          const itemClasses = [
            "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-[6px] px-2 py-1.5 text-caption font-medium transition-colors",
            isActive
              ? "bg-surface text-primary"
              : "text-ink hover:bg-surface/50",
          ].join(" ");

          if (onTabSelect) {
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onTabSelect(item.id)}
                className={`${itemClasses} cursor-pointer`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={item.id === "discover"}
              aria-current={isActive ? "page" : undefined}
              className={itemClasses}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
