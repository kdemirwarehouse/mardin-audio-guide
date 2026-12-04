// Development-only: serves MP3 files saved by the local audio storage (src/lib/tts/storage.ts) so the admin preview and
// the public player work without Vercel Blob. It answers 404 whenever Blob is configured or the app runs on Vercel.
import { audioStorageKind, readLocalAudio } from "@/lib/tts/storage";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }): Promise<Response> {
  if (audioStorageKind() !== "local") return new Response("Not found", { status: 404 });
  const { file } = await context.params;
  const bytes = await readLocalAudio(file);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(bytes.length),
      // File names are unique per upload, so they never change content.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
