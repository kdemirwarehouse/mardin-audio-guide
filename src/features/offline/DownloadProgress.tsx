import { toPercent } from "@/lib/offline/format";

export interface DownloadProgressProps {
  /** 0..1 */
  fraction: number;
  label: string;
  className?: string;
}

/**
 * A native `<progress>` (screen readers know it) styled with the design tokens. The percent is NOT spoken on every
 * change: the surrounding live region announces every 25 % instead (see `announcedPercent`).
 */
export function DownloadProgress({ fraction, label, className = "" }: DownloadProgressProps) {
  return (
    <progress
      value={toPercent(fraction)}
      max={100}
      aria-label={label}
      className={[
        "block h-2 w-full appearance-none overflow-hidden rounded-full bg-border accent-primary",
        "[&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary",
        className,
      ].join(" ")}
    />
  );
}
