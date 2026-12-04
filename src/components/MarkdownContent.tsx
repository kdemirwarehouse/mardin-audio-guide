import { Fragment, type ReactNode } from "react";

export interface MarkdownContentProps {
  content: string;
  className?: string;
}

type Block =
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "unordered-list"; items: string[] }
  | { type: "ordered-list"; items: string[] }
  | { type: "blockquote"; lines: string[] };

function isSafeHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

const INLINE_TOKEN_RE =
  /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*)/g;

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let keyIndex = 0;

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(text.slice(lastIndex, matchIndex));
    }

    const [, fullMatch, linkLabel, linkHref, boldText, codeText, italicText] = match;
    const key = `md-${keyIndex++}`;

    if (linkLabel && linkHref) {
      if (isSafeHref(linkHref)) {
        const external = linkHref.startsWith("http://") || linkHref.startsWith("https://");
        nodes.push(
          <a
            key={key}
            href={linkHref}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="text-primary underline underline-offset-4 decoration-primary/50 hover:decoration-primary transition-colors"
          >
            {linkLabel}
          </a>,
        );
      } else {
        nodes.push(<Fragment key={key}>{linkLabel}</Fragment>);
      }
    } else if (boldText) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {boldText}
        </strong>,
      );
    } else if (codeText) {
      nodes.push(
        <code
          key={key}
          className="rounded-[4px] bg-surface px-1.5 py-0.5 text-[0.9em] text-ink"
        >
          {codeText}
        </code>,
      );
    } else if (italicText) {
      nodes.push(
        <em key={key} className="italic">
          {italicText}
        </em>,
      );
    } else {
      nodes.push(fullMatch);
    }

    lastIndex = matchIndex + fullMatch.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function parseBlocks(markdown: string): Block[] {
  const normalized = markdown.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      // Shift heading levels by +1 so the page H1 remains unique for place title.
      const rawLevel = headingMatch[1].length;
      const level: 2 | 3 | 4 = rawLevel <= 2 ? 2 : rawLevel === 3 ? 3 : 4;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    if (/^[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "unordered-list", items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ordered-list", items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,6})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paragraphLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paragraphLines.join(" ") });
  }

  return blocks;
}

/**
 * Safe, zero-dependency Markdown renderer for place stories.
 * Produces semantic HTML using Mardin editorial typography (minimum 16 px body).
 */
export function MarkdownContent({ content, className = "" }: MarkdownContentProps) {
  const blocks = parseBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <div className={["space-y-4 text-body text-ink", className].filter(Boolean).join(" ")}>
      {blocks.map((block, index) => {
        const key = `block-${index}`;

        if (block.type === "heading") {
          if (block.level === 2) {
            return (
              <h2 key={key} className="text-display-h2 text-ink pt-3">
                {renderInline(block.text)}
              </h2>
            );
          }
          if (block.level === 3) {
            return (
              <h3 key={key} className="text-display-h3 text-ink pt-2">
                {renderInline(block.text)}
              </h3>
            );
          }
          return (
            <h4 key={key} className="font-serif text-lg leading-7 font-medium text-ink pt-1">
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={key}
              className="border-l-2 border-secondary pl-4 text-ink-muted italic space-y-2"
            >
              {block.lines.map((line, lineIdx) => (
                <p key={`${key}-q-${lineIdx}`}>{renderInline(line)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === "unordered-list") {
          return (
            <ul key={key} className="list-disc pl-5 space-y-2 text-body text-ink">
              {block.items.map((item, itemIdx) => (
                <li key={`${key}-ul-${itemIdx}`}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "ordered-list") {
          return (
            <ol key={key} className="list-decimal pl-5 space-y-2 text-body text-ink">
              {block.items.map((item, itemIdx) => (
                <li key={`${key}-ol-${itemIdx}`}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={key} className="text-body text-ink">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
