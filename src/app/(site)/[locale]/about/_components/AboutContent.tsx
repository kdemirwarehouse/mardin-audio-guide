import { Badge } from "@/components";
import type { AboutCopy } from "../_lib/copy";

export interface AboutContentProps {
  copy: AboutCopy;
}

function AudioDisclosureIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <path
        d="M4 10V14M8 7V17M12 4V20M16 7V17M20 10V14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-ink-muted transition-colors group-hover:text-ink"
    >
      <path
        d="M11 4.5H15.5V9M15.5 4.5L9.5 10.5M14.5 12V14.5C14.5 15.0523 14.0523 15.5 13.5 15.5H5.5C4.94772 15.5 4.5 15.0523 4.5 14.5V6.5C4.5 5.94772 4.94772 5.5 5.5 5.5H8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AboutContent({ copy }: AboutContentProps) {
  return (
    <article className="py-4 sm:py-8">
      <header className="border-b border-border pb-8">
        <p className="text-caption font-medium uppercase tracking-[0.08em] text-secondary">
          {copy.overline}
        </p>
        <h1 className="text-display-h1 mt-2 text-ink">{copy.heading}</h1>
        <p className="text-body mt-4 text-ink-muted">{copy.lead}</p>
      </header>

      <div className="mt-8 space-y-10">
        {/* Project overview */}
        <section aria-labelledby="about-project-heading" className="space-y-3">
          <h2 id="about-project-heading" className="text-display-h2 text-ink">
            {copy.project.heading}
          </h2>
          {copy.project.paragraphs.map((paragraph, index) => (
            <p key={index} className="text-body text-ink-muted">
              {paragraph}
            </p>
          ))}
        </section>

        {/* Prominent synthetic AI audio disclosure */}
        <section
          aria-labelledby="about-synthetic-audio-heading"
          className="rounded-[8px] border border-border-strong bg-surface p-6"
        >
          <div className="flex items-center gap-2">
            <AudioDisclosureIcon />
            <span className="text-caption font-medium uppercase tracking-[0.08em] text-primary">
              {copy.syntheticAudio.badge}
            </span>
          </div>

          <h2
            id="about-synthetic-audio-heading"
            className="text-display-h3 mt-3 text-ink"
          >
            {copy.syntheticAudio.heading}
          </h2>

          <p className="text-body mt-3 font-medium text-ink">
            {copy.syntheticAudio.highlight}
          </p>

          <p className="text-body mt-2 text-ink-muted">
            {copy.syntheticAudio.body}
          </p>
        </section>

        {/* Editorial workflow & machine translation */}
        <section
          aria-labelledby="about-editorial-heading"
          className="space-y-4 border-t border-border pt-8"
        >
          <h2 id="about-editorial-heading" className="text-display-h2 text-ink">
            {copy.editorial.heading}
          </h2>

          <div className="space-y-3">
            {copy.editorial.paragraphs.map((paragraph, index) => (
              <p key={index} className="text-body text-ink-muted">
                {paragraph}
              </p>
            ))}
          </div>

          <div className="mt-5 rounded-[8px] border border-border bg-surface p-6">
            <h3 className="text-display-h3 text-ink">
              {copy.editorial.translationHeading}
            </h3>
            <p className="text-body mt-2 text-ink-muted">
              {copy.editorial.translationBody}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-caption font-medium text-ink-muted">
                {copy.editorial.translationBadgeNote}
              </span>
              <Badge variant="machine-translated" className="bg-bg" />
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section
          aria-labelledby="about-privacy-heading"
          className="space-y-4 border-t border-border pt-8"
        >
          <h2 id="about-privacy-heading" className="text-display-h2 text-ink">
            {copy.privacy.heading}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {copy.privacy.points.map((point) => (
              <div
                key={point.title}
                className="rounded-[8px] border border-border bg-surface p-6"
              >
                <h3 className="text-display-h3 text-ink">{point.title}</h3>
                <p className="text-body mt-2 text-ink-muted">{point.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Open-source & data attributions */}
        <section
          aria-labelledby="about-attributions-heading"
          className="space-y-4 border-t border-border pt-8"
        >
          <h2 id="about-attributions-heading" className="text-display-h2 text-ink">
            {copy.attributions.heading}
          </h2>
          <p className="text-body text-ink-muted">{copy.attributions.intro}</p>

          <ul className="divide-y divide-border rounded-[8px] border border-border bg-surface/50">
            {copy.attributions.items.map((item) => (
              <li key={item.name}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${item.name} — ${item.license} (${copy.attributions.externalLinkNote})`}
                  className="group flex min-h-[44px] items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-surface"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-medium text-ink transition-colors group-hover:text-primary">
                        {item.name}
                      </span>
                      <span className="inline-flex items-center rounded-[4px] border border-border bg-surface px-2 py-0.5 text-caption font-medium text-secondary">
                        {item.license}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-body text-ink-muted">
                      {item.role}
                    </span>
                  </span>

                  <span className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center">
                    <ExternalLinkIcon />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Contact */}
        <section
          aria-labelledby="about-contact-heading"
          className="space-y-4 border-t border-border pt-8"
        >
          <h2 id="about-contact-heading" className="text-display-h2 text-ink">
            {copy.contact.heading}
          </h2>
          <p className="text-body text-ink-muted">{copy.contact.body}</p>

          <div className="rounded-[8px] border border-border bg-surface px-6 py-4">
            <p className="text-caption font-medium uppercase tracking-[0.08em] text-ink-muted">
              {copy.contact.addressLabel}
            </p>
            <p className="text-body mt-1 font-medium text-ink">
              {copy.contact.addressValue}
            </p>
          </div>
        </section>
      </div>
    </article>
  );
}
