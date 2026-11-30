import { z } from "zod";

import { PlaceCategory } from "../../src/generated/prisma/enums";

const nonEmptyText = z.string().trim().min(1);
const sourceSchema = z.strictObject({
  title: nonEmptyText,
  url: z.url({ protocol: /^https?$/ }).optional(),
  author: nonEmptyText.optional(),
  year: z.int32().optional(),
  locator: nonEmptyText.optional(),
});

export function sourceFields({ title, url, author, year }: z.infer<typeof sourceSchema>) {
  return { title, url: url ?? null, author: author ?? null, year: year ?? null };
}

export const placeSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.enum(PlaceCategory),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  origin: z.enum(["AI_RESEARCHED", "HUMAN"]),
  tr: z.strictObject({
    title: nonEmptyText,
    summary: nonEmptyText,
    body: z.string().refine((value) => value.trim().length > 0, "Body must not be blank"),
    period: nonEmptyText,
  }),
  sources: z.array(sourceSchema).min(1, "At least one source is required").superRefine((sources, ctx) => {
    const seen = new Set<string>();
    for (const [index, source] of sources.entries()) {
      const key = JSON.stringify(sourceFields(source));
      if (seen.has(key)) {
        ctx.addIssue({ code: "custom", path: [index], message: "Duplicate source; combine its locators" });
      }
      seen.add(key);
    }
  }),
});

export type PlaceInput = z.infer<typeof placeSchema>;

export function parsePlaceFile(filename: string, input: string): PlaceInput {
  let json: unknown;
  try {
    json = JSON.parse(input.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`${filename}: invalid JSON`);
  }

  const result = placeSchema.safeParse(json);
  if (!result.success) {
    const details = result.error.issues.map(({ path, message }) =>
      `${path.join(".") || "(root)"}: ${message}`,
    );
    throw new Error(`${filename}: ${details.join("; ")}`);
  }
  return result.data;
}
