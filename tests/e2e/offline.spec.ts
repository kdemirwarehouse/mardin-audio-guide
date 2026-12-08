import { expect, test, type Page } from "@playwright/test";
import { createSilentMp3 } from "../../src/lib/tts/mp3";
import { signInAdmin } from "./admin-session";
import { audioPlace, silentPlace } from "./data";

test.use({ locale: "tr-TR", serviceWorkers: "allow" });

async function waitForWorker(page: Page) {
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test("a place saved for offline use reloads and plays audio in airplane mode", async ({ context, page }) => {
  const { bytes } = createSilentMp3(12);
  let online = true;
  await context.route(audioPlace.offlineAudioUrl, (route) => online
    ? route.fulfill({
        body: Buffer.from(bytes),
        contentType: "audio/mpeg",
        headers: { "Access-Control-Allow-Origin": "*" },
      })
    : route.abort("internetdisconnected"));

  await page.goto(`/tr/places/${audioPlace.slug}`);
  const heading = page.getByRole("heading", { level: 1, name: audioPlace.tr });
  await expect(heading).toBeVisible();
  await waitForWorker(page);

  const player = page.getByRole("region", { name: `Sesli anlatım oynatıcı: ${audioPlace.tr}` });
  const audio = player.locator("audio");
  const play = player.getByRole("button", { name: "Oynat", exact: true });
  await play.click();
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Çevrimdışı kaydet", exact: true }).click();
  const saved = page.getByText("Çevrimdışı kaydedildi", { exact: true });
  await expect(saved).toBeVisible({ timeout: 15_000 });

  online = false;
  await context.setOffline(true);
  const [cachedAudio, reloaded] = await Promise.all([
    page.waitForResponse((response) => response.url() === audioPlace.offlineAudioUrl && response.fromServiceWorker()),
    page.reload(),
  ]);
  expect(reloaded?.fromServiceWorker()).toBe(true);
  expect(cachedAudio.status()).toBe(206);
  expect(await cachedAudio.headerValue("content-range")).toBe(`bytes 0-${bytes.length - 1}/${bytes.length}`);
  await expect(heading).toBeVisible();
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await expect(saved).toBeVisible();

  await play.click();
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBeGreaterThan(0);
  const start = await audio.evaluate((element: HTMLAudioElement) => element.currentTime);
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(start);
  await audio.evaluate((element: HTMLAudioElement) => { element.currentTime = element.duration / 2; });
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) =>
    !element.seeking && element.currentTime > element.duration / 2,
  )).toBe(true);

  await page.goto(`/tr/places/${silentPlace.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: "Şu an çevrimdışısınız" })).toBeVisible();
  const qr = await page.goto(`/p/${audioPlace.slug}`);
  expect(qr?.fromServiceWorker()).toBe(true);
  await expect(heading).toBeVisible();
});

test("the authenticated admin dashboard is never available from the offline cache", async ({ context, page, baseURL }) => {
  await page.goto("/tr");
  await waitForWorker(page);
  await signInAdmin(context, baseURL);

  const response = await page.goto("/admin");
  expect(response?.status()).toBe(200);
  expect(response?.fromServiceWorker()).toBe(false);
  expect(await response?.headerValue("cache-control")).toContain("no-store");
  await expect(page.getByRole("heading", { level: 1, name: "Yönetim paneli" })).toBeVisible();
  await waitForWorker(page);
  const cachedAdminUrls = await page.evaluate(async () => {
    const cachesByName = await Promise.all((await caches.keys()).map(async (name) => (await caches.open(name)).keys()));
    return cachesByName.flat().map((request) => new URL(request.url).pathname)
      .filter((path) => /^\/(?:api\/)?admin(?:\/|$)/.test(path));
  });
  expect(cachedAdminUrls).toEqual([]);

  await context.setOffline(true);
  await expect(page.reload()).rejects.toThrow(/net::ERR_INTERNET_DISCONNECTED/);
});
