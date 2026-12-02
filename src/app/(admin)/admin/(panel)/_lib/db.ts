import { getDb, isDatabaseConfigured } from "@/lib/db";

/** The database for admin pages and actions, or `null` when DATABASE_URL is missing (the admin then says so instead of crashing). */
export function adminDb() {
  return isDatabaseConfigured() ? getDb() : null;
}
