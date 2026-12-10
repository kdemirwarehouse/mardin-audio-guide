// A tiny in-memory stand-in for the Prisma client, just wide enough for changeCanonicalStatus, updatePlace and
// syncMachineTranslations. Test helper only (never imported by app code). It lets the tests run the REAL status and
// translation code end to end and look at the rows afterwards, instead of asserting on mock calls.
import type { PrismaClient } from "../../generated/prisma/client";

type Row = Record<string, unknown> & { id: string };
type Where = Record<string, unknown>;

export interface FakeStore {
  places: Row[];
  translations: Row[];
  jobs: Row[];
  events: Row[];
  /** PlaceImage rows (ADR-027). */
  images: Row[];
  /** PlaceImageAlt rows. */
  imageAlts: Row[];
  /** Number of PlaceSource rows per place id. */
  sourceCounts: Record<string, number>;
}

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${++counter}`;

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === "imageId_locale") {
      const pair = expected as { imageId: string; locale: string };
      return row.imageId === pair.imageId && row.locale === pair.locale;
    }
    if (key === "placeId_locale") {
      const pair = expected as { placeId: string; locale: string };
      return row.placeId === pair.placeId && row.locale === pair.locale;
    }
    if (expected !== null && typeof expected === "object") {
      const op = expected as { in?: unknown[]; not?: unknown };
      if (op.in) return op.in.includes(row[key]);
      if ("not" in op) return row[key] !== op.not;
      return true; // relation filters are not modelled
    }
    return row[key] === expected;
  });
}

function applyData(row: Row, data: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(data)) {
    if (value !== null && typeof value === "object" && "increment" in (value as object)) {
      row[key] = Number(row[key] ?? 0) + (value as { increment: number }).increment;
    } else if (value !== undefined) {
      row[key] = value;
    }
  }
}

function delegate(rows: Row[], prefix: string, defaults: Record<string, unknown> = {}) {
  return {
    findUnique: async ({ where }: { where: Where }) => rows.find((r) => matches(r, where)) ?? null,
    findMany: async ({ where = {} }: { where?: Where } = {}) => rows.filter((r) => matches(r, where)),
    count: async ({ where = {} }: { where?: Where } = {}) => rows.filter((r) => matches(r, where)).length,
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row: Row = { id: nextId(prefix), ...defaults, ...data };
      rows.push(row);
      return row;
    },
    update: async ({ where, data }: { where: Where; data: Record<string, unknown> }) => {
      const row = rows.find((r) => matches(r, where));
      if (!row) throw new Error("fake-db: update of a missing row");
      applyData(row, data);
      return row;
    },
    deleteMany: async ({ where = {} }: { where?: Where } = {}) => {
      let count = 0;
      for (let index = rows.length - 1; index >= 0; index--) {
        if (matches(rows[index]!, where)) {
          rows.splice(index, 1);
          count++;
        }
      }
      return { count };
    },
    delete: async ({ where }: { where: Where }) => {
      const index = rows.findIndex((r) => matches(r, where));
      if (index === -1) throw new Error("fake-db: delete of a missing row");
      return rows.splice(index, 1)[0]!;
    },
    updateMany: async ({ where, data }: { where: Where; data: Record<string, unknown> }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const row of hit) applyData(row, data);
      return { count: hit.length };
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: Where;
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }) => {
      const row = rows.find((r) => matches(r, where));
      if (row) {
        applyData(row, update);
        return row;
      }
      const created: Row = { id: nextId(prefix), ...defaults, ...create };
      rows.push(created);
      return created;
    },
  };
}

export function createFakeDb(initial: Partial<FakeStore> = {}) {
  const store: FakeStore = {
    places: initial.places ?? [],
    translations: initial.translations ?? [],
    jobs: initial.jobs ?? [],
    events: initial.events ?? [],
    images: initial.images ?? [],
    imageAlts: initial.imageAlts ?? [],
    sourceCounts: initial.sourceCounts ?? {},
  };

  const tx = {
    place: delegate(store.places, "place"),
    placeTranslation: delegate(store.translations, "tr", {
      summary: null,
      period: null,
      sourceTextHash: null,
      origin: "HUMAN",
      status: "DRAFT",
      audioUrl: null,
      audioTextHash: null,
      audioDurationMs: null,
      audioVoice: null,
    }),
    translationJob: delegate(store.jobs, "job", { attempts: 0, lastError: null }),
    placeImage: delegate(store.images, "img", { width: null, height: null, sourceUrl: null }),
    placeImageAlt: delegate(store.imageAlts, "alt"),
    contentStatusEvent: {
      createMany: async ({ data }: { data: Record<string, unknown>[] }) => {
        for (const event of data) store.events.push({ id: nextId("ev"), ...event });
        return { count: data.length };
      },
    },
    placeSource: { count: async ({ where }: { where: { placeId: string } }) => store.sourceCounts[where.placeId] ?? 0 },
  };

  const db = {
    ...tx,
    $transaction: async (work: (t: typeof tx) => unknown) => work(tx),
  } as unknown as PrismaClient;

  return { db, store };
}

/** A place with a PUBLISHABLE Turkish text (status given) and one source. */
export function seedPlace(status: "DRAFT" | "IN_REVIEW" | "PUBLISHED" = "IN_REVIEW") {
  const place: Row = { id: "p1", slug: "ulu-cami", canonicalLocale: "tr", category: "MOSQUE" };
  const turkish: Row = {
    id: "t-tr",
    placeId: "p1",
    locale: "tr",
    title: "Ulu Cami",
    summary: "Mardin'in eski camisi",
    body: "Cami, şehrin en eski ibadethanelerinden biridir.",
    period: "12. yüzyıl",
    status,
    origin: "HUMAN",
    audioUrl: null,
    audioTextHash: null,
    audioDurationMs: null,
    audioVoice: null,
  };
  return { places: [place], translations: [turkish], sourceCounts: { p1: 1 } } satisfies Partial<FakeStore>;
}
