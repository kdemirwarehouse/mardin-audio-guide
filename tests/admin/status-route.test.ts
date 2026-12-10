import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POST } from "@/app/api/admin/places/[id]/status/route";
import { ContentStatus } from "@/generated/prisma/enums";
import { createMockTranslator, TranslationError } from "@/lib/translation";
import type { SessionLike } from "@/server/auth/check";
import { createFakeDb } from "@/server/translation/fake-db";

const { DRAFT, IN_REVIEW, PUBLISHED, ARCHIVED } = ContentStatus;
const adminEmail = "admin@example.com";
const placeId = "p1";
const slug = "test-place";
const turkishId = "t-tr";
const englishId = "t-en";
const turkishText = { title: "TODO title", summary: null, body: "Lorem ipsum", period: null };

const { auth, getDb, getTranslator, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  auth: vi.fn<() => Promise<SessionLike>>(),
  getDb: vi.fn(),
  getTranslator: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({ getDb }));
vi.mock("@/lib/translation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/translation")>()),
  getTranslator,
}));
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  revalidatePath,
  revalidateTag,
}));

function setup(from: ContentStatus, { sourceCount = 1, englishPublished = false } = {}) {
  const turkish = { id: turkishId, placeId, locale: "tr", status: from, ...turkishText };
  const english = { id: englishId, placeId, locale: "en", status: PUBLISHED, origin: "MACHINE_TRANSLATED" };
  const { db, store } = createFakeDb({
    places: [{ id: placeId, slug, canonicalLocale: "tr" }],
    translations: englishPublished ? [turkish, english] : [turkish],
    sourceCounts: { [placeId]: sourceCount },
  });
  const provider = createMockTranslator();
  const translate = vi.fn(provider.translate);
  getDb.mockReturnValue(db);
  getTranslator.mockReturnValue({ ...provider, translate });
  return { store, translate };
}

function postStatus(status: ContentStatus) {
  const request = new NextRequest(`http://localhost/api/admin/places/${placeId}/status`, {
    method: "POST",
    body: JSON.stringify({ status }),
    headers: { "Content-Type": "application/json" },
  });
  return POST(request, { params: Promise.resolve({ id: placeId }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ADMIN_EMAILS", adminEmail);
  auth.mockResolvedValue({ user: { email: adminEmail } });
});

afterEach(() => vi.unstubAllEnvs());

function statusEvent(translationId: string, fromStatus: ContentStatus, toStatus: ContentStatus) {
  return { translationId, fromStatus, toStatus, changedBy: adminEmail, createdAt: expect.any(Date) };
}

describe("invalid status transitions", () => {
  test.each([
    [DRAFT, PUBLISHED],
    [DRAFT, ARCHIVED],
    [DRAFT, DRAFT],
    [IN_REVIEW, ARCHIVED],
    [IN_REVIEW, IN_REVIEW],
    [PUBLISHED, IN_REVIEW],
    [PUBLISHED, PUBLISHED],
    [ARCHIVED, PUBLISHED],
    [ARCHIVED, IN_REVIEW],
    [ARCHIVED, ARCHIVED],
  ] as const)("%s to %s returns 409 without side effects", async (from, to) => {
    const { store } = setup(from);

    const response = await postStatus(to);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "INVALID_TRANSITION" });
    expect(store.translations).toMatchObject([{ id: turkishId, status: from }]);
    expect(store.events).toEqual([]);
    expect(getTranslator).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("status transitions outside publication", () => {
  test.each([
    [DRAFT, IN_REVIEW],
    [IN_REVIEW, DRAFT],
    [ARCHIVED, DRAFT],
  ] as const)("%s to %s updates Turkish and records one event", async (from, to) => {
    const { store } = setup(from, { sourceCount: 0 });

    const response = await postStatus(to);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ place: { id: placeId, slug }, from, to, translations: [] });
    expect(store.translations).toMatchObject([{ id: turkishId, status: to }]);
    expect(store.events).toMatchObject([statusEvent(turkishId, from, to)]);
    expect(getTranslator).not.toHaveBeenCalled();
  });
});

test("a publish request with zero sources returns 409 NO_SOURCES", async () => {
  const { store } = setup(IN_REVIEW, { sourceCount: 0 });

  const response = await postStatus(PUBLISHED);

  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ error: "NO_SOURCES" });
  expect(store.translations).toMatchObject([{ id: turkishId, status: IN_REVIEW }]);
  expect(store.events).toEqual([]);
  expect(store.jobs).toEqual([]);
  expect(getTranslator).not.toHaveBeenCalled();
  expect(revalidateTag).not.toHaveBeenCalled();
});

test("publishing Turkish through the API publishes English and records both events", async () => {
  const { store, translate } = setup(IN_REVIEW);

  const response = await postStatus(PUBLISHED);

  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    place: { id: placeId, slug },
    from: IN_REVIEW,
    to: PUBLISHED,
    translations: [{ locale: "en", kind: "translated" }],
  });
  expect(translate).toHaveBeenCalledExactlyOnceWith(turkishText, { from: "tr", to: "en" });
  const english = store.translations.find((row) => row.locale === "en");
  expect(english).toMatchObject({
    placeId,
    status: PUBLISHED,
    origin: "MACHINE_TRANSLATED",
    title: `[EN] ${turkishText.title}`,
    body: `[EN] ${turkishText.body}`,
  });
  expect(store.translations).toContainEqual(expect.objectContaining({ id: turkishId, status: PUBLISHED }));
  expect(store.events).toMatchObject([
    statusEvent(turkishId, IN_REVIEW, PUBLISHED),
    statusEvent(english!.id, DRAFT, PUBLISHED),
  ]);
  expect(revalidateTag.mock.calls).toEqual([["places", { expire: 0 }], [`place:${slug}`, { expire: 0 }]]);
  // The sitemap route is expired too, so a published or withdrawn place shows in /sitemap.xml at once (T28).
  expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
});

test("a provider error is reported while the Turkish publication remains successful", async () => {
  const { store, translate } = setup(IN_REVIEW);
  const message = "Test translation failure";
  translate.mockRejectedValueOnce(new TranslationError("HTTP", message));

  const response = await postStatus(PUBLISHED);

  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    from: IN_REVIEW,
    to: PUBLISHED,
    translations: [{ locale: "en", kind: "failed", message }],
  });
  expect(store.translations).toMatchObject([{ id: turkishId, status: PUBLISHED }]);
  expect(store.events).toMatchObject([statusEvent(turkishId, IN_REVIEW, PUBLISHED)]);
  expect(store.jobs).toMatchObject([{ placeId, locale: "en", status: "FAILED", lastError: message }]);
  expect(revalidateTag).toHaveBeenCalledWith(`place:${slug}`, { expire: 0 });
});

describe("taking Turkish out of publication", () => {
  test.each([DRAFT, ARCHIVED])("moving to %s also moves English and records both events", async (to) => {
    const { store } = setup(PUBLISHED, { englishPublished: true });

    const response = await postStatus(to);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ from: PUBLISHED, to, translations: [] });
    expect(store.translations).toMatchObject([{ id: turkishId, status: to }, { id: englishId, status: to }]);
    expect(store.events).toMatchObject([
      statusEvent(turkishId, PUBLISHED, to),
      statusEvent(englishId, PUBLISHED, to),
    ]);
    expect(getTranslator).not.toHaveBeenCalled();
    expect(revalidateTag).toHaveBeenCalledWith(`place:${slug}`, { expire: 0 });
  });
});

describe("status route authorization", () => {
  test.each([
    { session: null, code: 401, error: "unauthenticated" },
    { session: { user: { email: "visitor@example.com" } }, code: 403, error: "forbidden" },
  ])("returns $code for every status target when $error", async ({ session, code, error }) => {
    auth.mockResolvedValue(session);

    for (const target of Object.values(ContentStatus)) {
      const response = await postStatus(target);

      expect(response.status, `status target ${target}`).toBe(code);
      expect(await response.json()).toEqual({ error });
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(getDb).not.toHaveBeenCalled();
    expect(getTranslator).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
