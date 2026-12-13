import { expect, test } from "@playwright/test";
import { audioPlace, silentPlace } from "./data";

test("/tr/explore opens, lists published places, and navigates to a place page", async ({
  page,
}) => {
  await page.goto("/tr/explore");

  await expect(
    page.getByRole("heading", { level: 1, name: "Mardin'i 3D Keşfet" })
  ).toBeVisible();
  await expect(
    page.getByText("Temsili görselleştirmedir; yapılar ölçekli değildir.", {
      exact: true,
    })
  ).toBeVisible();

  // Lighting mode toggle exposes accessible pressed state
  const sunsetButton = page.getByRole("button", { name: "Gün batımı", exact: true });
  const nightButton = page.getByRole("button", { name: "Gece", exact: true });
  await expect(sunsetButton).toHaveAttribute("aria-pressed", "true");
  await expect(nightButton).toHaveAttribute("aria-pressed", "false");
  await nightButton.click();
  await expect(nightButton).toHaveAttribute("aria-pressed", "true");
  await expect(sunsetButton).toHaveAttribute("aria-pressed", "false");

  // Switch explicitly to list view and verify both mapped and unmapped places appear
  const listViewButton = page.getByRole("button", {
    name: "Liste görünümü",
    exact: true,
  });
  await listViewButton.click();
  await expect(listViewButton).toHaveAttribute("aria-pressed", "true");

  const placesRegion = page.getByRole("region", {
    name: "Yayınlanmış yapılar",
    exact: true,
  });
  const audioLink = placesRegion
    .getByRole("link")
    .filter({ has: page.getByRole("heading", { level: 3, name: audioPlace.tr }) });
  const silentLink = placesRegion
    .getByRole("link")
    .filter({ has: page.getByRole("heading", { level: 3, name: silentPlace.title }) });

  await expect(audioLink).toBeVisible();
  await expect(silentLink).toBeVisible();

  // Clicking a place in the list opens its detail page
  await audioLink.click();
  await expect(page).toHaveURL((url) => url.pathname === `/tr/places/${audioPlace.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: audioPlace.tr })).toBeVisible();
});

test("home hero and map header link to /tr/explore", async ({ page }) => {
  await page.goto("/tr");
  const homeExploreLink = page.getByRole("link", { name: "Keşfet · 3D", exact: true });
  await expect(homeExploreLink).toHaveAttribute("href", "/tr/explore");

  await page.goto("/tr/map");
  const mapExploreLink = page.getByRole("link", { name: "Keşfet · 3D", exact: true });
  await expect(mapExploreLink).toHaveAttribute("href", "/tr/explore");
});
