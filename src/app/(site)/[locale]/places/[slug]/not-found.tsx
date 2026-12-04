import Link from "next/link";
import { Button } from "@/components";

/**
 * Calm Mardin-stone 404 state for unknown or unpublished place slugs.
 * Kept bilingual because `not-found.tsx` does not receive route `params`.
 */
export default function PlaceNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-16 sm:px-6">
      <div className="rounded-[8px] border border-border/70 bg-surface px-6 py-10 text-center">
        <p className="text-caption uppercase tracking-[0.08em] text-secondary font-medium">404</p>
        <h1 className="text-display-h2 text-ink mt-2">
          Yapı bulunamadı · Place not found
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-muted">
          Bu yapı henüz yayınlanmamış veya adresi değişmiş olabilir. · This place is not published
          yet or its link may have changed.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/tr"
            className="inline-flex min-h-[48px] items-center justify-center rounded-[6px] bg-primary px-5 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            Ana sayfa (TR)
          </Link>
          <Button variant="secondary" href="/en">
            Home (EN)
          </Button>
        </div>
      </div>
    </main>
  );
}
