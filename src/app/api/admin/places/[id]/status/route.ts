import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { changeCanonicalStatus, httpStatusFor, invalidateAfterRoute, parseStatusBody } from "@/server/admin";
import { withAdmin } from "@/server/auth";

// POST /api/admin/places/{id}/status   body: { "status": "IN_REVIEW" | "PUBLISHED" | "DRAFT" | "ARCHIVED" }
// Moves the canonical text of a place to a new status. The rules (allowed transitions, "no source, no publication")
// live in changeCanonicalStatus, so the admin screens and this route cannot disagree (ADR-017).
//   200 { place, from, to } | 400 bad body | 401/403 not an admin | 404 unknown id | 409 rule violated (e.g. NO_SOURCES)
const noStore = { "Cache-Control": "private, no-store" };

export const POST = withAdmin<RouteContext<"/api/admin/places/[id]/status">>(async (request, { params, admin }) => {
  const { id } = await params;

  const body: unknown = await request.json().catch(() => null);
  const target = parseStatusBody(body);
  if (!target.ok) {
    return NextResponse.json(
      { error: target.code, message: target.message, fieldErrors: target.fieldErrors },
      { status: httpStatusFor(target.code), headers: noStore },
    );
  }

  const result = await changeCanonicalStatus(getDb(), { placeId: id, to: target.value, admin });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.code, message: result.message },
      { status: httpStatusFor(result.code), headers: noStore },
    );
  }

  // Route handlers cannot call updateTag; revalidateTag with { expire: 0 } is the equivalent here.
  invalidateAfterRoute([result.value.slug]);
  const { slug, from, to } = result.value;
  return NextResponse.json({ place: { id, slug }, from, to }, { headers: noStore });
});
