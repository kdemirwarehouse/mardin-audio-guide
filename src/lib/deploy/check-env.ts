// Pure part of `npm run check:env`. It reports only whether a key is present (set and not blank), never its value,
// so the output is safe to paste into a chat or a PR.
import { ENV_KEYS, type EnvKey, type Level, type Target } from "./env-keys";

type Env = Record<string, string | undefined>;

export type RowStatus = "ok" | "missing" | "unexpected" | "not-set";

export interface CheckRow {
  key: string;
  /** The level after applying `requiredWhen`. */
  level: Level;
  present: boolean;
  status: RowStatus;
  note: string;
}

export interface CheckResult {
  target: Target;
  rows: CheckRow[];
  /** Required keys that are absent. The CLI exits with 1 when this is above zero. */
  missingRequired: number;
  /** Keys set where they must not be (e.g. DIRECT_URL on Preview). Reported, and also fails the check. */
  unexpected: number;
}

function effectiveLevel(entry: EnvKey, env: Env, target: Target): Level {
  const level = entry.levels[target];
  return level === "optional" && entry.requiredWhen?.(env) ? "required" : level;
}

export function checkEnv(env: Env, target: Target, keys: readonly EnvKey[] = ENV_KEYS): CheckResult {
  const rows = keys.map((entry): CheckRow => {
    const level = effectiveLevel(entry, env, target);
    const present = Boolean(env[entry.key]?.trim());
    const status: RowStatus =
      level === "required" ? (present ? "ok" : "missing") : level === "never" ? (present ? "unexpected" : "ok") : present ? "ok" : "not-set";
    return { key: entry.key, level, present, status, note: entry.note };
  });
  return {
    target,
    rows,
    missingRequired: rows.filter((row) => row.status === "missing").length,
    unexpected: rows.filter((row) => row.status === "unexpected").length,
  };
}

const STATUS_TEXT: Record<RowStatus, string> = { ok: "ok", missing: "MISSING", unexpected: "SET BUT SHOULD NOT BE", "not-set": "not set" };

/** The text the CLI prints. Built from key names and fixed words only. */
export function formatReport(result: CheckResult): string[] {
  const width = Math.max(...result.rows.map((row) => row.key.length));
  const lines = [`check:env for ${result.target} (values are never printed)`];
  for (const row of result.rows) {
    const presence = row.present ? "var" : "yok";
    lines.push(`  ${row.key.padEnd(width)}  ${presence.padEnd(3)}  ${row.level.padEnd(8)}  ${STATUS_TEXT[row.status]}`);
  }
  lines.push(
    result.missingRequired === 0 && result.unexpected === 0
      ? "All good."
      : `${result.missingRequired} required key(s) missing, ${result.unexpected} key(s) set where they must not be.`,
  );
  return lines;
}
