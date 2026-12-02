import type { ReactNode } from "react";

export type BadgeVariant = "machine-translated" | "neutral" | "olive";

export interface BadgeProps {
  variant?: BadgeVariant;
  /** Full-width centered disclosure strip (matching 01-style-sheet.png). */
  block?: boolean;
  className?: string;
  children?: ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  "machine-translated": "bg-surface text-ink border border-border/60",
  neutral: "bg-surface text-ink-muted border border-border/60",
  olive: "bg-surface text-secondary border border-border/60",
};

export const MACHINE_TRANSLATED_LABEL = "AI ile çevrildi / Machine-translated";

export function Badge({
  variant = "machine-translated",
  block = false,
  className = "",
  children,
}: BadgeProps) {
  const label = children ?? (variant === "machine-translated" ? MACHINE_TRANSLATED_LABEL : null);

  return (
    <span
      className={[
        "rounded-[4px] px-3 py-1.5 text-caption font-medium",
        block ? "flex w-full items-center justify-center text-center py-2" : "inline-flex items-center gap-1.5",
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {label}
    </span>
  );
}
