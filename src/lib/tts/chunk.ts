// Splits a long narration into pieces a speech model can read reliably (T15b, ADR-020 §3). Paragraphs stay whole when
// they fit; a longer paragraph is cut at sentence ends, and a sentence that is still too long at word boundaries.

export const DEFAULT_CHUNK_CHARS = 1500;

function splitWords(sentence: string, max: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const word of sentence.split(/\s+/)) {
    if (word.length > max) {
      // A single "word" longer than the limit (a URL, a typo): cut it, never loop forever.
      if (current) pieces.push(current);
      current = "";
      for (let i = 0; i < word.length; i += max) pieces.push(word.slice(i, i + max));
      continue;
    }
    if (current && current.length + 1 + word.length > max) {
      pieces.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

function splitParagraph(paragraph: string, max: number): string[] {
  if (paragraph.length <= max) return [paragraph];
  const sentences = paragraph.match(/[^.!?…]+[.!?…]+["'”’)]*\s*|[^.!?…]+$/g) ?? [paragraph];
  const pieces: string[] = [];
  let current = "";
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (sentence.length > max) {
      if (current) pieces.push(current);
      current = "";
      pieces.push(...splitWords(sentence, max));
    } else if (current && current.length + 1 + sentence.length > max) {
      pieces.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Pieces of at most `max` characters, in reading order. Paragraphs are packed together while they fit. */
export function chunkText(text: string, max: number = DEFAULT_CHUNK_CHARS): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter((paragraph) => paragraph !== "");
  const chunks: string[] = [];
  let current = "";
  for (const paragraph of paragraphs) {
    for (const piece of splitParagraph(paragraph, max)) {
      if (current && current.length + 2 + piece.length > max) {
        chunks.push(current);
        current = piece;
      } else {
        current = current ? `${current}\n\n${piece}` : piece;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
