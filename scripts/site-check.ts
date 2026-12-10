import { runSiteCheck } from "./site-check/run";

runSiteCheck()
  .then((code) => { process.exitCode = code; })
  .catch(() => {
    console.error("Site denetimi tamamlanamadı. docs/content/site-check.md dosyasının yazılabildiğini kontrol edin.");
    process.exitCode = 1;
  });
