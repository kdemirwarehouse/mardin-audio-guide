// Key-less provider for local development and previews (T13, ADR-018 §7): prefixes every text with "[EN] " so it is
// obvious on screen that nothing was really translated. null stays null, like a real provider must do.
import type { Translator } from "./types";

export function createMockTranslator(): Translator {
  return {
    kind: "mock",
    id: "mock",
    async translate(text, { to }) {
      const prefix = `[${to.toUpperCase()}] `;
      const tag = (value: string | null) => (value === null ? null : prefix + value);
      return {
        title: prefix + text.title,
        summary: tag(text.summary),
        body: prefix + text.body,
        period: tag(text.period),
        coverImageAlt: tag(text.coverImageAlt ?? null),
        extraImageAlts: (text.extraImageAlts ?? []).map((alt) => prefix + alt),
      };
    },
  };
}
