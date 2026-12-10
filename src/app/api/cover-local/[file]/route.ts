// Development-only: serves WebP files saved by the local cover storage (src/lib/images/storage.ts) so the admin preview and
// the public pages work without Vercel Blob. It answers 404 whenever Blob is configured or the app runs on Vercel.
import { coverStorageKind, readLocalCover } from "@/lib/images/storage";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }): Promise<Response> {
  if (coverStorageKind() !== "local") return new Response("Not found", { status: 404 });
  const { file } = await context.params;
  const bytes = await readLocalCover(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.length),
      // File names are unique per upload, so they never change content.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
