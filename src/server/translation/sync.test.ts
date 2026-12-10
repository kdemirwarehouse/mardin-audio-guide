import { describe, expect, test, vi } from "vitest";
import { ContentStatus } from "../../generated/prisma/enums";
import { createMockTranslator, hashCanonicalText, TranslationError, type TranslatableText, type Translator } from "../../lib/translation";
import { updatePlace } from "../admin/places";
import { changeCanonicalStatus } from "../admin/status";
import type { PlaceInput } from "../admin/validation";
import { createFakeDb, seedPlace } from "./fake-db";
import { describeSync, syncMachineTranslations } from "./sync";

const { IN_REVIEW, PUBLISHED, DRAFT } = ContentStatus;
const admin = { email: "admin@example.com" };
const now = new Date("2026-12-02T10:00:00Z");

/** Wraps a translator so a test can count its calls without caring how it answers. */
function counting(inner: Translator): Translator & { calls: ReturnType<typeof vi.fn> } {
  const calls = vi.fn();
  return {
    kind: inner.kind,
    id: inner.id,
    calls,
    translate: (text, options) => {
      calls(text);
      return inner.translate(text, options);
    },
  };
}

function failing(error: unknown): Translator & { calls: ReturnType<typeof vi.fn> } {
  const calls = vi.fn();
  return {
    kind: "openai",
    id: "openai:test",
    calls,
    translate: async () => {
      calls();
      throw error;
    },
  };
}

const english = (store: ReturnType<typeof createFakeDb>["store"]) => store.translations.find((t) => t.locale === "en");
const turkish = (store: ReturnType<typeof createFakeDb>["store"]) => store.translations.find((t) => t.locale === "tr")!;

function placeInput(overrides: Partial<PlaceInput> = {}): PlaceInput {
  return {
    slug: "ulu-cami",
    category: "MOSQUE",
    latitude: null,
    longitude: null,
    builtYearFrom: null,
    builtYearTo: null,
    title: "Ulu Cami",
    summary: "Mardin'in eski camisi",
    body: "Cami, şehrin en eski ibadethanelerinden biridir.",
    period: "12. yüzyıl",
    ...overrides,
  } as PlaceInput;
}

/** Publishes the Turkish text the way the admin does (status service first, translation second). */
async function publishTurkish(env: ReturnType<typeof createFakeDb>, translator: Translator) {
  const changed = await changeCanonicalStatus(env.db, { placeId: "p1", to: PUBLISHED, admin }, now);
  expect(changed.ok).toBe(true);
  return syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);
}

describe("publish Turkish -> English appears", () => {
  test("creates a published, machine-translated English text from all four fields", async () => {
    const env = createFakeDb(seedPlace());
    const result = await publishTurkish(env, createMockTranslator());

    expect(result).toMatchObject({ slug: "ulu-cami", canonicalPublished: true, changed: true });
    expect(result.outcomes).toEqual([{ locale: "en", kind: "translated" }]);
    expect(describeSync(result)).toEqual({ ok: true, message: "İngilizce çeviri yayında." });

    expect(english(env.store)).toMatchObject({
      status: PUBLISHED,
      origin: "MACHINE_TRANSLATED",
      title: "[EN] Ulu Cami",
      summary: "[EN] Mardin'in eski camisi",
      body: "[EN] Cami, şehrin en eski ibadethanelerinden biridir.",
      period: "[EN] 12. yüzyıl",
      reviewedBy: null,
    });
    expect(english(env.store)?.sourceTextHash).toMatch(/^[0-9a-f]{64}$/);
    expect(env.store.jobs).toMatchObject([{ locale: "en", status: "DONE", provider: "mock", attempts: 1, lastError: null }]);
  });

  test("the status change is logged with the admin who triggered it", async () => {
    const env = createFakeDb(seedPlace());
    await publishTurkish(env, createMockTranslator());
    const enEvents = env.store.events.filter((e) => e.translationId === english(env.store)!.id);
    expect(enEvents).toEqual([
      expect.objectContaining({ fromStatus: DRAFT, toStatus: PUBLISHED, changedBy: "admin@example.com" }),
    ]);
  });

  test("a null summary / period stays null (nothing is invented)", async () => {
    const env = createFakeDb(seedPlace());
    Object.assign(turkish(env.store), { summary: null, period: null });
    await publishTurkish(env, createMockTranslator());
    expect(english(env.store)).toMatchObject({ summary: null, period: null });
  });

  test("the Turkish text itself is never modified by the translation", async () => {
    const env = createFakeDb(seedPlace());
    const before = { ...turkish(env.store) };
    await publishTurkish(env, createMockTranslator());
    expect(turkish(env.store)).toMatchObject({ title: before.title, body: before.body, origin: "HUMAN", status: PUBLISHED });
  });
});

describe("Turkish is not published -> nothing is translated", () => {
  test.each([DRAFT, IN_REVIEW])("a %s Turkish text makes no provider call and no English row", async (status) => {
    const env = createFakeDb(seedPlace(status));
    const translator = counting(createMockTranslator());
    const result = await syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);

    expect(result).toMatchObject({ canonicalPublished: false, outcomes: [], changed: false });
    expect(translator.calls).not.toHaveBeenCalled();
    expect(english(env.store)).toBeUndefined();
  });

  test("an unknown place does nothing", async () => {
    const env = createFakeDb(seedPlace());
    const result = await syncMachineTranslations(env.db, createMockTranslator(), { placeId: "nope", admin }, now);
    expect(result).toMatchObject({ slug: null, outcomes: [] });
  });
});

describe("Turkish edited while published -> English is translated again", () => {
  test("a changed text gets a new translation and a new hash", async () => {
    const env = createFakeDb(seedPlace());
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);
    const firstHash = english(env.store)!.sourceTextHash;

    const edited = await updatePlace(env.db, "p1", placeInput({ body: "Cami 12. yüzyılda onarıldı." }), admin, now);
    expect(edited.ok).toBe(true);
    const result = await syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);

    expect(result.outcomes).toEqual([{ locale: "en", kind: "translated" }]);
    expect(translator.calls).toHaveBeenCalledTimes(2);
    expect(english(env.store)).toMatchObject({ body: "[EN] Cami 12. yüzyılda onarıldı.", status: PUBLISHED });
    expect(english(env.store)!.sourceTextHash).not.toBe(firstHash);
    expect(env.store.jobs[0]).toMatchObject({ status: "DONE", attempts: 2 });
  });

  test("saving without changing the text makes no provider call", async () => {
    const env = createFakeDb(seedPlace());
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);

    await updatePlace(env.db, "p1", placeInput({ category: "MADRASA" }), admin, now);
    const result = await syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);

    expect(result.outcomes).toEqual([{ locale: "en", kind: "unchanged" }]);
    expect(result.changed).toBe(false);
    expect(translator.calls).toHaveBeenCalledTimes(1);
  });

  test("force (the retry button) translates again even if nothing changed", async () => {
    const env = createFakeDb(seedPlace());
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);
    await syncMachineTranslations(env.db, translator, { placeId: "p1", admin, force: true }, now);
    expect(translator.calls).toHaveBeenCalledTimes(2);
  });

  test("switching the provider translates again (mock text must not survive a real key)", async () => {
    const env = createFakeDb(seedPlace());
    await publishTurkish(env, createMockTranslator());
    const real: Translator = {
      kind: "openai",
      id: "openai:test",
      translate: async (text: TranslatableText) => ({ ...text, title: "Great Mosque", summary: null, body: "The mosque.", period: null }),
    };
    await syncMachineTranslations(env.db, real, { placeId: "p1", admin }, now);
    expect(english(env.store)).toMatchObject({ title: "Great Mosque" });
    expect(env.store.jobs[0]).toMatchObject({ provider: "openai:test" });
  });
});

describe("Turkish unpublished -> English goes too, and comes back without a new provider call", () => {
  test("unpublishing takes the English text down (status service) and a later sync writes nothing", async () => {
    const env = createFakeDb(seedPlace());
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);

    const down = await changeCanonicalStatus(env.db, { placeId: "p1", to: DRAFT, admin }, now);
    expect(down.ok).toBe(true);
    expect(english(env.store)).toMatchObject({ status: DRAFT });

    const result = await syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);
    expect(result).toMatchObject({ canonicalPublished: false, outcomes: [] });
    expect(english(env.store)).toMatchObject({ status: DRAFT });
    expect(translator.calls).toHaveBeenCalledTimes(1);
  });

  test("publishing the same text again re-publishes the stored English without calling the provider", async () => {
    const env = createFakeDb(seedPlace());
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);
    await changeCanonicalStatus(env.db, { placeId: "p1", to: DRAFT, admin }, now);
    await changeCanonicalStatus(env.db, { placeId: "p1", to: IN_REVIEW, admin }, now);

    const result = await publishTurkish(env, translator);
    expect(result.outcomes).toEqual([{ locale: "en", kind: "reused" }]);
    expect(result.changed).toBe(true);
    expect(translator.calls).toHaveBeenCalledTimes(1);
    expect(english(env.store)).toMatchObject({ status: PUBLISHED, title: "[EN] Ulu Cami" });
  });

  test("the translation result is thrown away if Turkish was unpublished while the provider worked", async () => {
    const env = createFakeDb(seedPlace());
    await changeCanonicalStatus(env.db, { placeId: "p1", to: PUBLISHED, admin }, now);
    const slow: Translator = {
      kind: "openai",
      id: "openai:test",
      translate: async (text) => {
        // The admin unpublishes during the (slow) provider call.
        await changeCanonicalStatus(env.db, { placeId: "p1", to: DRAFT, admin }, now);
        return text;
      },
    };

    const result = await syncMachineTranslations(env.db, slow, { placeId: "p1", admin }, now);
    expect(result.outcomes[0]).toMatchObject({ locale: "en", kind: "discarded" });
    expect(english(env.store)).toBeUndefined(); // English is never public while Turkish is not
    expect(env.store.jobs[0]).toMatchObject({ status: "FAILED" });
  });

  test("the result is thrown away if Turkish was edited while the provider worked", async () => {
    const env = createFakeDb(seedPlace());
    await changeCanonicalStatus(env.db, { placeId: "p1", to: PUBLISHED, admin }, now);
    const slow: Translator = {
      kind: "openai",
      id: "openai:test",
      translate: async (text) => {
        await updatePlace(env.db, "p1", placeInput({ body: "Yeni metin." }), admin, now);
        return text;
      },
    };
    const result = await syncMachineTranslations(env.db, slow, { placeId: "p1", admin }, now);
    expect(result.outcomes[0]).toMatchObject({ kind: "discarded" });
    expect(english(env.store)).toBeUndefined();
  });
});

describe("provider failure never affects the Turkish publication", () => {
  test.each([
    ["an API error", new TranslationError("HTTP", "Çeviri sağlayıcısı hata döndürdü (HTTP 500).")],
    ["a timeout", new TranslationError("TIMEOUT", "Çeviri sağlayıcısı zamanında yanıt vermedi (zaman aşımı).")],
  ])("%s: Turkish stays published, English is not created, the job is FAILED", async (_name, error) => {
    const env = createFakeDb(seedPlace());
    const result = await publishTurkish(env, failing(error));

    expect(turkish(env.store)).toMatchObject({ status: PUBLISHED });
    expect(english(env.store)).toBeUndefined();
    expect(result.changed).toBe(false);
    expect(result.outcomes).toEqual([{ locale: "en", kind: "failed", message: error.message }]);
    expect(env.store.jobs).toMatchObject([{ status: "FAILED", lastError: error.message, attempts: 1 }]);
    expect(describeSync(result)).toMatchObject({ ok: false, message: expect.stringContaining("Türkçe yayın etkilenmedi") });
  });

  test("an unexpected error is replaced by a generic message (nothing from the error leaks)", async () => {
    const env = createFakeDb(seedPlace());
    const result = await publishTurkish(env, failing(new Error("secret sk-abc123 leaked")));
    expect(JSON.stringify(result)).not.toContain("sk-abc123");
    expect(env.store.jobs[0]).toMatchObject({ status: "FAILED", lastError: "Beklenmeyen çeviri hatası." });
  });

  test("a failed stale English text stays published but is visible as a failure; retry fixes it", async () => {
    const env = createFakeDb(seedPlace());
    await publishTurkish(env, createMockTranslator());
    await updatePlace(env.db, "p1", placeInput({ body: "Değişen metin." }), admin, now);

    const failed = await syncMachineTranslations(env.db, failing(new Error("boom")), { placeId: "p1", admin }, now);
    expect(failed.outcomes[0]).toMatchObject({ kind: "failed" });
    expect(english(env.store)).toMatchObject({ status: PUBLISHED, body: expect.stringContaining("Cami, şehrin") });
    expect(env.store.jobs[0]).toMatchObject({ status: "FAILED" });

    const retried = await syncMachineTranslations(env.db, createMockTranslator(), { placeId: "p1", admin, force: true }, now);
    expect(retried.outcomes[0]).toMatchObject({ kind: "translated" });
    expect(english(env.store)).toMatchObject({ body: "[EN] Değişen metin." });
    expect(env.store.jobs[0]).toMatchObject({ status: "DONE", lastError: null });
  });

  test("a database error during sync is contained: it returns a failed outcome instead of throwing", async () => {
    const env = createFakeDb(seedPlace());
    await changeCanonicalStatus(env.db, { placeId: "p1", to: PUBLISHED, admin }, now);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = new Proxy(env.db, {
      get(target, prop, receiver) {
        if (prop === "translationJob") throw new Error("connection lost");
        return Reflect.get(target, prop, receiver);
      },
    });
    const result = await syncMachineTranslations(broken, createMockTranslator(), { placeId: "p1", admin }, now);
    expect(result.outcomes[0]).toMatchObject({ kind: "failed" });
    expect(turkish(env.store)).toMatchObject({ status: PUBLISHED });
    errors.mockRestore();
  });
});

describe("an English text edited by a person is never overwritten", () => {
  test("origin HUMAN -> skipped, no provider call", async () => {
    const env = createFakeDb(seedPlace());
    env.store.translations.push({
      id: "t-en",
      placeId: "p1",
      locale: "en",
      title: "Grand Mosque",
      body: "Hand-written.",
      status: PUBLISHED,
      origin: "HUMAN",
    });
    const translator = counting(createMockTranslator());
    const result = await publishTurkish(env, translator);

    expect(result.outcomes).toEqual([{ locale: "en", kind: "skipped-human" }]);
    expect(translator.calls).not.toHaveBeenCalled();
    expect(english(env.store)).toMatchObject({ title: "Grand Mosque", origin: "HUMAN" });
  });
});

/** A place with photos: `alts` are the Turkish alt texts in photo order (null = no alt text for that photo). */
function withPhotos(alts: (string | null)[]) {
  const seed = seedPlace();
  const images: Record<string, unknown>[] = [];
  const imageAlts: Record<string, unknown>[] = [];
  alts.forEach((alt, position) => {
    images.push({ id: `img-${position}`, placeId: "p1", position, url: `/x/${position}.webp`, credit: "Foto: A" });
    if (alt) imageAlts.push({ id: `alt-tr-${position}`, imageId: `img-${position}`, locale: "tr", text: alt });
  });
  return createFakeDb({ ...seed, images: images as never, imageAlts: imageAlts as never });
}
const englishAlts = (store: ReturnType<typeof createFakeDb>["store"]) =>
  Object.fromEntries(store.imageAlts.filter((a) => a.locale === "en").map((a) => [a.imageId, a.text]));

describe("photo alt texts (ADR-026, ADR-027)", () => {
  test("every photo's alt text is translated and stored for that photo, in order", async () => {
    const env = withPhotos(["Taş cepheli cami", "Kemerli avlu", "Sivri minare"]);
    await publishTurkish(env, createMockTranslator());
    expect(englishAlts(env.store)).toEqual({ "img-0": "[EN] Taş cepheli cami", "img-1": "[EN] Kemerli avlu", "img-2": "[EN] Sivri minare" });
    expect(env.store.imageAlts.filter((a) => a.locale === "tr")).toHaveLength(3); // the Turkish texts are never touched
  });

  test("the provider gets the first alt text and the rest as a list", async () => {
    const env = withPhotos(["Birinci", "İkinci", "Üçüncü"]);
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);
    expect(translator.calls.mock.calls[0]![0]).toMatchObject({ coverImageAlt: "Birinci", extraImageAlts: ["İkinci", "Üçüncü"] });
  });

  test("a changed Turkish alt text is translated again; an unchanged one makes no provider call", async () => {
    const env = withPhotos(["Taş cepheli cami", "Kemerli avlu"]);
    const translator = counting(createMockTranslator());
    await publishTurkish(env, translator);
    await syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);
    expect(translator.calls).toHaveBeenCalledTimes(1);

    env.store.imageAlts.find((a) => a.id === "alt-tr-1")!.text = "Avlu ve havuz";
    await syncMachineTranslations(env.db, translator, { placeId: "p1", admin }, now);
    expect(translator.calls).toHaveBeenCalledTimes(2);
    expect(englishAlts(env.store)["img-1"]).toBe("[EN] Avlu ve havuz");
  });

  test("a photo that has no Turkish alt text is skipped, the others keep their own text", async () => {
    const env = withPhotos(["Birinci", null, "Üçüncü"]);
    await publishTurkish(env, createMockTranslator());
    expect(englishAlts(env.store)).toEqual({ "img-0": "[EN] Birinci", "img-2": "[EN] Üçüncü" });
  });

  test("removing a photo's alt text removes its stale English text on the next translation", async () => {
    const env = withPhotos(["Birinci", "İkinci"]);
    await publishTurkish(env, createMockTranslator());
    env.store.imageAlts.splice(env.store.imageAlts.findIndex((a) => a.id === "alt-tr-1"), 1);
    await syncMachineTranslations(env.db, createMockTranslator(), { placeId: "p1", admin }, now);
    expect(englishAlts(env.store)).toEqual({ "img-0": "[EN] Birinci" });
  });

  test("a place without photos writes no alt texts and keeps its earlier hash", async () => {
    const env = createFakeDb(seedPlace());
    await publishTurkish(env, createMockTranslator());
    expect(env.store.imageAlts).toEqual([]);
    expect(english(env.store)?.sourceTextHash).toBe(hashCanonicalText({ title: "Ulu Cami", summary: "Mardin'in eski camisi", body: "Cami, şehrin en eski ibadethanelerinden biridir.", period: "12. yüzyıl" }));
  });

  test("the translation is thrown away when the alt texts change while it runs", async () => {
    const env = withPhotos(["Birinci"]);
    const racing: Translator = {
      kind: "mock",
      id: "mock",
      translate: async (text, options) => {
        env.store.imageAlts.find((a) => a.id === "alt-tr-0")!.text = "Değişti";
        return createMockTranslator().translate(text, options);
      },
    };
    const result = await publishTurkish(env, racing);
    expect(result.outcomes[0]?.kind).toBe("discarded");
    expect(englishAlts(env.store)).toEqual({});
  });
});
