import { notFound } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { pickLocale } from "@/lib/i18n/negotiate";
import { getPublishedLocales } from "@/server/places";

// Language-neutral QR route (ADR-008, ADR-015): /p/{slug} -> /{locale}/places/{slug}.
// Only slugs that are lowercase letters, digits and hyphens can exist, so anything else is a 404 without a DB read.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: NextRequest, { params }: RouteContext<"/p/[slug]">) {
  const { slug } = await params;
  if (!SLUG_PATTERN.test(slug)) notFound();

  // Unknown slug and unpublished place both give [] -> 404 (nothing about draft content is revealed).
  const available = await getPublishedLocales(slug);
  const locale = pickLocale({
    cookie: request.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: request.headers.get("accept-language"),
    available,
  });
  if (!locale) notFound();

  const target = new URL(`/${locale}/places/${slug}`, request.url);
  // 307, not 308: the target depends on the visitor's language, so browsers must not cache it permanently.
  const response = NextResponse.redirect(target, 307);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie, Accept-Language");
  return response;
}
