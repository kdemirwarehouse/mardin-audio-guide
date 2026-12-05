import { expect, test } from "@playwright/test";
import { createSilentMp3 } from "../../src/lib/tts/mp3";
import { audioPlace, silentPlace, source } from "./data";

for (const [language, header, title] of [
  ["tr", "tr-TR,tr;q=0.9,en;q=0.5", audioPlace.tr],
  ["en", "en-US,en;q=0.9,tr;q=0.5", audioPlace.en],
] as const) {
  test(`a QR scan opens the ${language} place page`, async ({ page }) => {
    await page.setExtraHTTPHeaders({ "Accept-Language": header });
    const response = await page.goto(`/p/${audioPlace.slug}`);

    expect(response?.status()).toBe(200);
    expect((await response?.request().redirectedFrom()?.response())?.status()).toBe(307);
    await expect(page).toHaveURL(`/${language}/places/${audioPlace.slug}`);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });
}

test("the English place shows its title, sources, translation badge and directions", async ({ page }) => {
  await page.goto(`/en/places/${audioPlace.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: audioPlace.en })).toBeVisible();
  await expect(page.getByText("AI ile çevrildi / Machine-translated", { exact: true })).toBeVisible();

  const citationList = page.getByRole("region", { name: "Sources", exact: true }).getByRole("list");
  await expect(citationList.getByRole("listitem")).toHaveCount(1);
  await expect(citationList.getByRole("link", { name: /TODO Test Kaynağı/ })).toHaveAttribute("href", source.url);
  await expect(page.getByRole("link", { name: "Get directions in Google Maps" })).toHaveAttribute(
    "href", "https://www.google.com/maps/dir/?api=1&destination=1.25%2C2.5",
  );
});

test("places show a player only when they have audio", async ({ page }) => {
  await page.goto(`/en/places/${audioPlace.slug}`);
  await expect(page.getByRole("region", { name: /Audio player:/ })).toBeVisible();
  await page.goto(`/tr/places/${silentPlace.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: silentPlace.title })).toBeVisible();
  await expect(page.getByRole("region", { name: /Sesli anlatım oynatıcı:/ })).toHaveCount(0);
  await expect(page.locator("audio")).toHaveCount(0);
});

test("the browser loads and plays the place audio", async ({ page }) => {
  const { bytes } = createSilentMp3(2);
  await page.route(`**${audioPlace.audioUrl}`, (route) => route.fulfill({
    contentType: "audio/mpeg",
    body: Buffer.from(bytes),
  }));
  const mediaStatuses: number[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname === audioPlace.audioUrl) mediaStatuses.push(response.status());
  });

  await page.goto(`/en/places/${audioPlace.slug}`);
  const player = page.getByRole("region", { name: /Audio player:/ });
  await player.getByRole("button", { name: "Play", exact: true }).click();
  const audio = page.locator("audio");
  // The T7 visual preview toggles to Pause without mounting a media element.
  await expect(player.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  test.fail(await audio.count() === 0, "T16 must mount an HTML audio element.");
  await expect(audio).toHaveCount(1);
  await expect.poll(() => mediaStatuses).toContain(200);
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(0);
});

test("an unknown building slug returns 404", async ({ page, request }) => {
  const slug = "e2e-unknown-place";
  expect((await request.get(`/p/${slug}`, { maxRedirects: 0 })).status()).toBe(404);
  const response = await page.goto(`/tr/places/${slug}`);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: /Place not found/ })).toBeVisible();
});
