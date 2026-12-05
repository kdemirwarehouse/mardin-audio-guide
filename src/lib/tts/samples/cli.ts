// `npm run tts:samples` (T15b, ADR-020 §6). Reads .env.local, runs every configured provider on the same placeholder
// paragraphs in Turkish and English, writing tts-samples/<time>/<provider>/{tr,en}-paragraf-N.mp3 (git-ignored). Real providers cost money: the
// OpenAI one runs only when TTS_API_KEY is set, and the paragraphs are short.
import { config } from "dotenv";
import { describeError } from "../redact";
import { runSamples, sampleProviders } from "./run";
import { SAMPLE_LOCALES, SAMPLE_PARAGRAPHS } from "./paragraphs";

async function main(): Promise<void> {
  config({ path: [".env.local", ".env"], quiet: true });
  const { providers, skipped } = sampleProviders(process.env);
  for (const locale of SAMPLE_LOCALES) {
    const characters = SAMPLE_PARAGRAPHS.reduce((total, paragraph) => total + paragraph.text[locale].length, 0);
    console.log(`Kulak testi (${locale}): ${SAMPLE_PARAGRAPHS.length} paragraf, ${characters} karakter.`);
  }
  console.log(`Çalışacak sağlayıcılar: ${providers.map((p) => p.name).join(", ")}`);
  for (const { name, reason } of skipped) console.log(`Atlandı: ${name} (${reason})`);

  const { dir, manifest } = await runSamples({ env: process.env, providers: { providers, skipped }, log: (line) => console.log(line) });
  const failed = manifest.results.filter((result) => result.error !== null).length;
  console.log(`\nDosyalar: ${dir}`);
  console.log("Klasör git'e girmez. Dinleyip docs/tts/comparison.md tablosunu doldurun.");
  if (failed > 0) {
    console.error(`${failed} üretim başarısız oldu (ayrıntı manifest.json içinde).`);
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(`tts:samples başarısız: ${describeError(error)}`);
  process.exitCode = 1;
});
