import type { BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";

export async function signInAdmin(context: BrowserContext, baseURL: string | undefined) {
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
}
