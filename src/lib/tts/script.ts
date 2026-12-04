// What is actually read aloud, and the fingerprint of it (T15a, ADR-019). Audio is "current" only while the hash of
// the script it was made from equals the hash of the translation's present script.
import { createHash } from "node:crypto";

export interface SpeechSource {
  title: string;
  summary: string | null;
  body: string;
}

/** Markdown -> plain text for a narrator: no #, *, _, `, list markers or link syntax (the link text stays). */
export function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}>[ \t]?/gm, "")
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, "")
    .replace(/(\*\*|__|\*|_|`)/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Title, summary and body, one paragraph each. The period text is not read (it is metadata). */
export function buildSpeechScript({ title, summary, body }: SpeechSource): string {
  return [title, summary ?? "", body]
    .map((part) => stripMarkdown(part))
    .filter((part) => part !== "")
    .join("\n\n");
}

export function hashSpeechText(source: SpeechSource): string {
  return createHash("sha256").update(buildSpeechScript(source)).digest("hex");
}
