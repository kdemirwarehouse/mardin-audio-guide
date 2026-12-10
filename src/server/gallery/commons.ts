// Commons import as an admin service result (T27, ADR-027): the module in src/lib/images/commons.ts does the work and throws
// ImageError; this turns the refusals into a form error the admin can read. Nothing here changes a row or a file.
import { importFromCommons, type CommonsPhoto } from "../../lib/images/commons";
import { ImageError } from "../../lib/images/types";
import { fail, ok, type AdminResult } from "../admin/result";

export async function importCommonsPhoto(link: string, fetchImpl: typeof fetch = fetch): Promise<AdminResult<CommonsPhoto>> {
  try {
    return ok(await importFromCommons(link, fetchImpl));
  } catch (error) {
    if (error instanceof ImageError) return fail("VALIDATION", error.message, { commonsUrl: error.message });
    // Anything else is a bug or an outage: the details stay in the log, the admin gets a plain message.
    console.error(`[gallery] commons import failed: ${error instanceof Error ? error.name : "unknown"}`);
    return fail("COVER_FAILED", "Commons'tan fotoğraf alınamadı. Biraz sonra yeniden deneyin.", { commonsUrl: "Commons'tan fotoğraf alınamadı." });
  }
}
