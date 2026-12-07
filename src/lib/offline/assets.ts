// Which static files a cached page needs (T18, ADR-022 §7). "Save offline" downloads them with the page, and the
// refresh step deletes the ones no cached page refers to any more (an old deploy's chunks would otherwise pile up).
// Pure text functions: the worker reads the HTML / CSS and passes the text in.

const EXTENSIONS = "js|css|woff2?|ttf|otf|wasm|png|svg|ico|json";
// The hyphen goes last so it is a literal "-", not a range; a template string needs "\\." for a literal dot in the RegExp.
const PATH_CHARS = "[A-Za-z0-9._~%@+/-]";

// 1. Absolute paths: <script src>, <link href>, `url(...)` inside CSS.
const ABSOLUTE = new RegExp(`/_next/static/${PATH_CHARS}+?\\.(?:${EXTENSIONS})(?!${PATH_CHARS})`, "g");
// 2. Chunk names inside the page's data stream (`"static/chunks/abc.js"`), which Next resolves against `/_next/`.
//    The lookbehind skips the tail of an absolute path that rule 1 already took.
const RELATIVE = new RegExp(`(?<![A-Za-z0-9/])static/(?:chunks|css|media)/${PATH_CHARS}+?\\.(?:${EXTENSIONS})(?!${PATH_CHARS})`, "g");

/** `/_next/static/chunks/a.js?dpl=x` -> `/_next/static/chunks/a.js` (hashed files never change, so the query is not part of the key). */
export function normalizeStaticPath(path: string): string {
  const cut = path.search(/[?#]/);
  return cut === -1 ? path : path.slice(0, cut);
}

/** Every `/_next/static/...` file mentioned in an HTML or CSS text, de-duplicated, in order of first appearance. */
export function extractStaticUrls(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(ABSOLUTE)) found.add(normalizeStaticPath(match[0]));
  for (const match of text.matchAll(RELATIVE)) found.add(`/_next/${match[0]}`);
  return [...found];
}

/** Of the cached static files, the ones that none of the cached pages (or their stylesheets) refer to. */
export function unreferencedStatic(cached: readonly string[], referenced: Iterable<string>): string[] {
  const keep = new Set<string>();
  for (const path of referenced) keep.add(normalizeStaticPath(path));
  return cached.filter((path) => path.startsWith("/_next/static/") && !keep.has(normalizeStaticPath(path)));
}

/**
 * `url(...)` references in a stylesheet (fonts, images) as same-origin `/_next/static/...` paths. They are resolved
 * against the stylesheet's own URL, because bundlers write them either absolute (`/_next/static/media/a.woff2`) or
 * relative (`../media/a.woff2`). `data:` and cross-origin URLs are skipped: they need no caching or cannot be cached.
 */
export function extractCssUrls(css: string, cssUrl: string): string[] {
  let base: URL;
  try {
    base = new URL(cssUrl);
  } catch {
    return [];
  }
  const found = new Set<string>();
  for (const match of css.matchAll(/url\(\s*(["']?)([^"')\s]+)\1\s*\)/g)) {
    const reference = match[2];
    if (!reference || reference.startsWith("data:") || reference.startsWith("#")) continue;
    let resolved: URL;
    try {
      resolved = new URL(reference, base);
    } catch {
      continue;
    }
    if (resolved.origin === base.origin && resolved.pathname.startsWith("/_next/static/")) {
      found.add(normalizeStaticPath(resolved.pathname));
    }
  }
  return [...found];
}

/** Safety stop for `collectStaticClosure`: an app's chunk graph is a few dozen files, never hundreds. */
export const MAX_STATIC_FILES = 400;

/**
 * Every static file a page needs, including the ones only named inside other files: a script that loads a map chunk
 * later, a stylesheet that names a font. Starts from `roots` (what the HTML lists) and reads each JS / CSS file with
 * `readText` (from the network or from a cache) to find more, level by level. Files it cannot read are still listed.
 */
export async function collectStaticClosure(
  roots: Iterable<string>,
  readText: (path: string) => Promise<string | null>,
  limit: number = MAX_STATIC_FILES,
): Promise<string[]> {
  const seen = new Set<string>();
  let frontier: string[] = [];
  const add = (path: string): void => {
    const normal = normalizeStaticPath(path);
    if (!normal.startsWith("/_next/static/") || seen.has(normal) || seen.size >= limit) return;
    seen.add(normal);
    frontier.push(normal);
  };

  for (const root of roots) add(root);

  while (frontier.length > 0) {
    const level = frontier.filter((path) => /\.(?:js|css)$/.test(path));
    frontier = [];
    const texts = await Promise.all(level.map((path) => readText(path).catch(() => null)));
    level.forEach((path, index) => {
      const text = texts[index];
      if (!text) return;
      for (const found of extractStaticUrls(text)) add(found);
      if (path.endsWith(".css")) for (const found of extractCssUrls(text, new URL(path, "https://offline.invalid").href)) add(found);
    });
  }
  return [...seen];
}
