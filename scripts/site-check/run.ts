import { writeFile } from "node:fs/promises";

import { auditSite, liveSite, type SiteAudit } from "./audit";

const reportFile = "docs/content/site-check.md";

function formatReport({ slugs, rows, problem, warnings: discoveryWarnings = [] }: SiteAudit) {
  const table = [
    "| Yapı | Dil | Sayfa | Başlık | Dönem | Gövde | Özet | Ses | Kapak | Kaynaklar | QR |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  let errors = problem ? 1 : 0;
  let warnings = discoveryWarnings.length;

  for (const { slug, locale, checks } of rows) {
    const cells = checks.map((check) => {
      if (!check) return "—";
      if (check.level === "ok") return check.label;
      if (check.level === "warning") {
        warnings++;
        return `Uyarı (${check.label})`;
      }
      errors++;
      return `Hata (${check.label})`;
    });
    table.push(`| ${[slug, locale.toUpperCase(), ...cells].join(" | ")} |`);
  }

  const details = problem ? [`Hata: ${problem}`] : table;
  if (discoveryWarnings.length) {
    details.push("", ...discoveryWarnings.map((warning) => `- Uyarı: ${warning}`));
  }
  const summary = `${slugs.length} yapı, ${rows.length} dil sayfası denetlendi. ${errors} hata, ${warnings} uyarı.`;
  return { errors, text: [...details, "", summary].join("\n") };
}

export async function runSiteCheck({
  siteUrl = process.env.SITE_URL?.trim() || liveSite,
  fetcher = fetch,
  path = reportFile,
  log = console.log,
} = {}): Promise<0 | 1> {
  const result = await auditSite(siteUrl, fetcher);
  const { errors, text } = formatReport(result);
  const header = [
    "# Canlı site denetimi",
    "",
    `Site adresi: ${result.site ?? "geçersiz"}`,
    `Çalıştırma zamanı (UTC): ${new Date().toISOString()}`,
  ].join("\n");

  log(text);
  await writeFile(path, `${header}\n\n${text}\n`, "utf8");
  log(`Rapor: ${path}`);
  return errors ? 1 : 0;
}
