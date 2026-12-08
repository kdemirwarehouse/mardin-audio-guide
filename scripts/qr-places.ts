import { getDb, isDatabaseConfigured } from "../src/lib/db";
import { defaultLocale } from "../src/lib/i18n/config";
import { getPlaceBySlug, getPublishedPlaces } from "../src/server/places";

export async function getQrPlaces(slug?: string) {
  if (!isDatabaseConfigured()) {
    throw new Error("Set DATABASE_URL before looking up places");
  }

  try {
    if (!slug) return await getPublishedPlaces(defaultLocale);
    const place = await getPlaceBySlug(slug, defaultLocale);
    return place ? [place] : [];
  } catch {
    throw new Error("Unable to read published places. Check the database connection and migrations");
  } finally {
    try {
      await getDb().$disconnect();
    } catch {
      throw new Error("Unable to close the database connection");
    }
  }
}
