import { NextResponse } from "next/server";
import { withAdmin } from "@/server/auth";

// First protected API route. It proves the /api/admin/* guard end to end and is handy for e2e tests (T19).
export const GET = withAdmin(async (_request, { admin }) => {
  return NextResponse.json({ email: admin.email }, { headers: { "Cache-Control": "private, no-store" } });
});
