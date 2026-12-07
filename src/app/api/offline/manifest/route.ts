// Public list of every place a device may save for offline use (T18, ADR-022). Published content only, the same
// data the public pages show (AGENTS.md §8); nothing here is private, so it needs no sign-in.
//
// The service worker never touches /api/*, so this response is never stored by it: the page reads it with
// `cache: "no-store"` and decides what to download, update or delete (`planRefresh`).
import { NextResponse } from "next/server";
import { getOfflineManifest } from "@/server/places";

export async function GET(): Promise<Response> {
  const places = await getOfflineManifest();
  return NextResponse.json({ places }, { headers: { "Cache-Control": "public, max-age=0, must-revalidate" } });
}
