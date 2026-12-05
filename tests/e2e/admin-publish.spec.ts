import { expect, test, type Page } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { reviewPlace, source } from "./data";

async function publish(page: Page) {
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Yayınla", exact: true }).click();
}

test("an admin must link a source before publishing", async ({ page, context, request, baseURL }) => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || !baseURL) throw new Error("The E2E runner must provide an isolated Auth.js secret and URL.");
  const name = "authjs.session-token";
  await context.addCookies([{
    name,
    value: await encode({
      secret, salt: name, maxAge: 600,
      token: { email: "admin@example.invalid", name: "TODO Test Admin" },
    }),
    url: baseURL,
    httpOnly: true,
    sameSite: "Lax",
  }]);

  const qrPath = `/p/${reviewPlace.slug}`;
  await page.goto(`/admin/places/${reviewPlace.id}/review`);
  await expect(page.getByRole("heading", { name: `İnceleme: ${reviewPlace.title}` })).toBeVisible();
  await publish(page);
  await expect(page.getByRole("alert").filter({ hasText: "Kaynağı olmayan yapı yayınlanamaz" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Durum: İncelemede" })).toBeVisible();
  expect((await request.get(qrPath, { maxRedirects: 0 })).status()).toBe(404);

  await page.getByRole("link", { name: "Metni ve kaynakları düzenle" }).click();
  await page.getByText("Mevcut bir kaynağı bağla", { exact: true }).click();
  await page.getByRole("combobox", { name: "Kaynak", exact: true }).selectOption({ label: source.title });
  await page.getByRole("button", { name: "Bağla", exact: true }).click();
  await expect(page.getByRole("link", { name: source.title, exact: true })).toBeVisible();

  await page.getByRole("link", { name: /İnceleme ve yayın ekranı/ }).click();
  await publish(page);
  await expect(page.getByRole("heading", { name: "Durum: Yayında" })).toBeVisible();

  const visitor = await request.get(qrPath, { headers: { "Accept-Language": "tr" } });
  expect(visitor.status()).toBe(200);
  expect(new URL(visitor.url()).pathname).toBe(`/tr/places/${reviewPlace.slug}`);
  expect(await visitor.text()).toContain(reviewPlace.title);
});
