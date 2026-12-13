// Transaction helper for admin writes. Relative imports on purpose (see transitions.ts).
import type { PrismaClient } from "../../generated/prisma/client";
import { fail, type AdminResult } from "./result";

export type Db = PrismaClient;
export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

/** The structural part of a Prisma error that we look at (avoids importing the runtime error classes). */
function errorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : undefined;
}

export function isUniqueViolation(error: unknown): boolean {
  return errorCode(error) === "P2002";
}

/** `update` / `delete` of a row that does not exist (Prisma P2025), e.g. a place removed in another tab. */
export function isRecordNotFound(error: unknown): boolean {
  return errorCode(error) === "P2025";
}

/**
 * Runs `work` as one Serializable transaction. Rules like "published places keep >= 1 source" read a number and then
 * write based on it; under Serializable, two admins (or two tabs) racing each other cannot both pass the check -
 * one of them fails with P2034, which becomes a CONFLICT result the UI can show ("try again").
 */
export async function serializable<T>(db: Db, work: (tx: Tx) => Promise<AdminResult<T>>): Promise<AdminResult<T>> {
  try {
    return await db.$transaction(work, { isolationLevel: "Serializable" });
  } catch (error) {
    if (errorCode(error) === "P2034") {
      return fail("CONFLICT", "Aynı anda başka bir değişiklik yapıldı. Sayfayı yenileyip tekrar deneyin.");
    }
    throw error;
  }
}
