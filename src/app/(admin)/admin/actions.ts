"use server";

import { LOGIN_PATH, signIn, signOut } from "@/lib/auth";
import { safeAdminRedirect } from "@/lib/auth/redirect";

// Sign-in and sign-out are the only admin-area actions that must work without an admin session, so they do not call
// requireAdmin(). Every other server action added under /admin (T12) must.

export async function signInWithGitHub(formData: FormData) {
  // signIn() ends by throwing a redirect; do not wrap it in try/catch.
  await signIn("github", { redirectTo: safeAdminRedirect(formData.get("callbackUrl")) });
}

export async function signOutAdmin() {
  await signOut({ redirectTo: LOGIN_PATH });
}
