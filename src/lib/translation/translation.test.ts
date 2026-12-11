import { createHash } from "node:crypto";
import { describe, expect, test, vi } from "vitest";
import { getTranslator, hashCanonicalText, TranslationError, translationProviderInfo } from "./index";
import { createMockTranslator } from "./mock";
import { createOpenAiTranslator, parseTimeoutMs } from "./openai";
import { buildSystemPrompt, buildUserPayload } from "./prompt";

const text = {
  title: "Ulu Cami",
  summary: "Mardin'in eski camisi",
  body: "Cami **1176** yılında yapıldı.",
  period: "12. yüzyıl",
  coverImageAlt: null,
  extraImageAlts: [],
};
const KEY = "sk-test-secret-key-123456";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
const completion = (content: unknown) => jsonResponse({ choices: [{ message: { content: JSON.stringify(content) } }] });
const translated = { title: "Great Mosque", summary: "Old mosque of Mardin", body: "Built in **1176**.", period: "12th century" };

describe("mock translator", () => {
  test("prefixes every field with [EN] and keeps null as null", async () => {
    const result = await createMockTranslator().translate({ ...text, summary: null }, { from: "tr", to: "en" });
    expect(result).toEqual({
      title: "[EN] Ulu Cami",
      summary: null,
      body: "[EN] Cami **1176** yılında yapıldı.",
      period: "[EN] 12. yüzyıl",
      coverImageAlt: null,
      extraImageAlts: [],
    });
  });
});

describe("getTranslator", () => {
  test("a key selects OpenAI, with the configured model", () => {
    expect(getTranslator({ TRANSLATION_API_KEY: KEY, TRANSLATION_MODEL: "my-model" }).id).toBe("openai:my-model");
  });
  test("no key outside production -> mock", () => {
    expect(getTranslator({}).kind).toBe("mock");
    expect(getTranslator({ VERCEL_ENV: "preview" }).kind).toBe("mock");
    expect(getTranslator({ TRANSLATION_API_KEY: "   " }).kind).toBe("mock");
  });
  test("no key in production -> unconfigured: every call fails, nothing is translated", async () => {
    const translator = getTranslator({ VERCEL_ENV: "production" });
    expect(translator.kind).toBe("unconfigured");
    await expect(translator.translate(text, { from: "tr", to: "en" })).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });
  test("provider info never contains the key", () => {
    const info = translationProviderInfo({ TRANSLATION_API_KEY: KEY });
    expect(info).toEqual({ kind: "openai", model: "gpt-5-mini" });
    expect(JSON.stringify(info)).not.toContain(KEY);
    expect(translationProviderInfo({})).toEqual({ kind: "mock", model: null });
  });
});

describe("hashCanonicalText", () => {
  test("is stable, and changes when any field changes", () => {
    expect(hashCanonicalText(text)).toBe(hashCanonicalText({ ...text }));
    for (const key of ["title", "summary", "body", "period"] as const) {
      expect(hashCanonicalText({ ...text, [key]: "değişti" })).not.toBe(hashCanonicalText(text));
    }
  });
  test("the photo alt text changes the hash, and no alt text keeps the pre-photo hash (ADR-026)", () => {
    const legacy = createHash("sha256").update(JSON.stringify([text.title, text.summary, text.body, text.period])).digest("hex");
    expect(hashCanonicalText(text)).toBe(legacy);
    expect(hashCanonicalText({ title: text.title, summary: text.summary, body: text.body, period: text.period })).toBe(legacy);
    expect(hashCanonicalText({ ...text, coverImageAlt: "Taş cephe" })).not.toBe(legacy);
    expect(hashCanonicalText({ ...text, coverImageAlt: "Taş cephe" })).not.toBe(hashCanonicalText({ ...text, coverImageAlt: "Kemerli avlu" }));
  });
  test("a place with photos keeps the exact hash layout stored on its translations, so dropping the old cover columns makes none stale (T30)", () => {
    const sha = (fields: unknown[]) => createHash("sha256").update(JSON.stringify(fields)).digest("hex");
    const { title, summary, body, period } = text;
    expect(hashCanonicalText({ ...text, coverImageAlt: "Taş cephe" })).toBe(sha([title, summary, body, period, "Taş cephe"]));
    expect(hashCanonicalText({ ...text, coverImageAlt: "Taş cephe", extraImageAlts: ["Avlu"] })).toBe(
      sha([title, summary, body, period, "Taş cephe", ["Avlu"]]),
    );
  });
  test("further photos' alt texts: absent or empty keeps the earlier hash, a list changes it and its order matters (ADR-027)", () => {
    const one = { ...text, coverImageAlt: "Taş cephe" };
    expect(hashCanonicalText({ ...one, extraImageAlts: [] })).toBe(hashCanonicalText(one));
    expect(hashCanonicalText({ ...text, extraImageAlts: [] })).toBe(hashCanonicalText(text));
    const two = hashCanonicalText({ ...one, extraImageAlts: ["Kemerli avlu"] });
    expect(two).not.toBe(hashCanonicalText(one));
    expect(hashCanonicalText({ ...one, extraImageAlts: ["Minare"] })).not.toBe(two);
    expect(hashCanonicalText({ ...one, extraImageAlts: ["Kemerli avlu", "Minare"] })).not.toBe(hashCanonicalText({ ...one, extraImageAlts: ["Minare", "Kemerli avlu"] }));
  });
  test("field boundaries and null vs empty are distinguished", () => {
    expect(hashCanonicalText({ ...text, title: "ab", summary: "c" })).not.toBe(hashCanonicalText({ ...text, title: "a", summary: "bc" }));
    expect(hashCanonicalText({ ...text, summary: null })).not.toBe(hashCanonicalText({ ...text, summary: "" }));
  });
});

describe("translation prompt (ADR-018 §9: the rules must stay in the prompt)", () => {
  const prompt = buildSystemPrompt("tr", "en");
  test.each([
    ["only translate, add nothing", /ONLY translate/],
    ["do not add information", /Do NOT add any information/],
    ["do not remove or summarize", /Do NOT remove or summarize/],
    ["names and dates unchanged", /Do NOT change names, dates, years, numbers/],
    ["preserve historical and architectural terms", /Preserve historical and architectural terms/],
    ["keep Markdown", /Markdown structure/],
    ["null stays null", /null must stay null/],
    ["every field entirely in the target language", /written entirely in English/],
    ["translate descriptive phrases", /descriptive Turkish phrases .* MUST be translated/],
    ["never return the source untranslated", /Returning the source text untranslated/],
    ["JSON only", /JSON only/],
    ["rule 3 names its two exceptions", /Exactly two things are translated.*type word.*title.*period/],
    ["title: type word translated, name kept", /Kasımiye Medresesi" becomes "Kasımiye Madrasa"/],
    ["title: every listed type word", /Medresesi -> Madrasa, Camii -> Mosque, Kilisesi -> Church, Müzesi -> Museum, Konağı -> Mansion, Hamamı -> Bath, Kervansarayı -> Caravanserai, Kalesi -> Castle, Manastırı -> Monastery/],
    ["title: established English name with the original in brackets", /Great Mosque of Mardin \(Ulu Camii\)/],
    ["title: bracketed names stay", /Names inside brackets stay exactly as written/],
    ["period: whole phrase translated, numbers stay", /second half of the 15th century/],
  ])("%s", (_name, pattern) => {
    expect(prompt).toMatch(pattern);
  });
  test("names the languages", () => {
    expect(prompt).toContain("from Turkish into English");
  });
  test("the user payload carries the five fields as JSON, alt text included", () => {
    expect(JSON.parse(buildUserPayload(text))).toEqual(text);
    expect(JSON.parse(buildUserPayload({ ...text, coverImageAlt: "Taş cephe" })).coverImageAlt).toBe("Taş cephe");
  });
  test("the prompt names the alt text key and how to treat it", () => {
    expect(prompt).toContain('"coverImageAlt"');
    expect(prompt).toMatch(/alt texts of photographs/);
  });
});

describe("OpenAI translator: several photos (ADR-027)", () => {
  const source = { ...text, coverImageAlt: "Taş cephe", extraImageAlts: ["Kemerli avlu", "Sivri minare"] };
  const answer = { ...translated, coverImageAlt: "Stone facade", extraImageAlts: ["Arched courtyard", "Pointed minaret"] };
  const run = (reply: unknown, input: Parameters<ReturnType<typeof createOpenAiTranslator>["translate"]>[0] = source) => {
    const fetchImpl = vi.fn(async () => completion(reply));
    return createOpenAiTranslator({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch }).translate(input, { from: "tr", to: "en" });
  };

  test("returns the translated list in order, and the schema requires it", async () => {
    expect((await run(answer)).extraImageAlts).toEqual(["Arched courtyard", "Pointed minaret"]);
    const fetchImpl = vi.fn(async () => completion(answer));
    await createOpenAiTranslator({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch }).translate(source, { from: "tr", to: "en" });
    const body = JSON.parse((fetchImpl.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.response_format.json_schema.schema.required).toContain("extraImageAlts");
    expect(JSON.parse(body.messages[1].content).extraImageAlts).toEqual(["Kemerli avlu", "Sivri minare"]);
  });

  test("a list of the wrong length, an empty entry or a non-list is refused", async () => {
    await expect(run({ ...answer, extraImageAlts: ["Arched courtyard"] })).rejects.toBeInstanceOf(TranslationError);
    await expect(run({ ...answer, extraImageAlts: ["Arched courtyard", " "] })).rejects.toBeInstanceOf(TranslationError);
    await expect(run({ ...answer, extraImageAlts: "Arched courtyard" })).rejects.toBeInstanceOf(TranslationError);
  });

  test("no further photos: the list stays empty whatever the model sends", async () => {
    expect((await run({ ...translated, extraImageAlts: ["Invented"] }, text)).extraImageAlts).toEqual([]);
  });

  test("the mock translator tags every alt text", async () => {
    expect((await createMockTranslator().translate(source, { from: "tr", to: "en" })).extraImageAlts).toEqual(["[EN] Kemerli avlu", "[EN] Sivri minare"]);
  });

  test("the prompt explains the list", () => {
    expect(buildSystemPrompt("tr", "en")).toMatch(/"extraImageAlts" must have exactly as many entries/);
  });
});

describe("OpenAI translator: photo alt text", () => {
  test("the strict JSON schema requires coverImageAlt and the answer's alt text is returned", async () => {
    const fetchImpl = vi.fn(async () => completion({ ...translated, coverImageAlt: "Stone mosque with an arched courtyard" }));
    const translator = createOpenAiTranslator({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch });
    const result = await translator.translate({ ...text, coverImageAlt: "Taş cepheli cami" }, { from: "tr", to: "en" });
    expect(result.coverImageAlt).toBe("Stone mosque with an arched courtyard");
    const body = JSON.parse((fetchImpl.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.response_format.json_schema.schema.required).toContain("coverImageAlt");
  });
  test("a filled alt text may not come back empty, and an empty one stays null", async () => {
    const empty = vi.fn(async () => completion({ ...translated, coverImageAlt: "" }));
    const translator = createOpenAiTranslator({ apiKey: KEY, fetchImpl: empty as unknown as typeof fetch });
    await expect(translator.translate({ ...text, coverImageAlt: "Taş cepheli cami" }, { from: "tr", to: "en" })).rejects.toBeInstanceOf(TranslationError);
    const invented = vi.fn(async () => completion({ ...translated, coverImageAlt: "Invented caption" }));
    const strict = createOpenAiTranslator({ apiKey: KEY, fetchImpl: invented as unknown as typeof fetch });
    expect((await strict.translate(text, { from: "tr", to: "en" })).coverImageAlt).toBeNull();
  });
  test("the mock translator tags the alt text", async () => {
    expect((await createMockTranslator().translate({ ...text, coverImageAlt: "Taş cephe" }, { from: "tr", to: "en" })).coverImageAlt).toBe("[EN] Taş cephe");
  });
});

describe("OpenAI translator", () => {
  test("reasoning models get reasoning_effort low; other models do not", async () => {
    const send = async (model: string) => {
      const fetchImpl = vi.fn(async () => completion(translated));
      await createOpenAiTranslator({ apiKey: KEY, model, fetchImpl }).translate(text, { from: "tr", to: "en" });
      const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
      return JSON.parse(String(init.body));
    };
    expect((await send("gpt-5-mini")).reasoning_effort).toBe("low");
    expect((await send("gpt-5.1")).reasoning_effort).toBe("low");
    expect(await send("gpt-4.1")).not.toHaveProperty("reasoning_effort");
    expect(await send("gpt-5-chat-latest")).not.toHaveProperty("reasoning_effort");
  });

  test("TRANSLATION_TIMEOUT_MS: default 120 s, override, cap, bad values ignored", () => {
    expect(parseTimeoutMs(undefined)).toBe(120_000);
    expect(parseTimeoutMs("90000")).toBe(90_000);
    expect(parseTimeoutMs("999999")).toBe(280_000);
    expect(parseTimeoutMs("abc")).toBe(120_000);
    expect(parseTimeoutMs("-5")).toBe(120_000);
  });

  test("sends the key only in the Authorization header, with the prompt and a strict JSON schema", async () => {
    const fetchImpl = vi.fn(async () => completion(translated));
    const translator = createOpenAiTranslator({ apiKey: KEY, model: "m1", fetchImpl });
    const result = await translator.translate(text, { from: "tr", to: "en" });

    expect(result).toEqual({ ...translated, coverImageAlt: null, extraImageAlts: [] });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    expect(String(init.body)).not.toContain(KEY);
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("m1");
    expect(body.messages[0].content).toContain("ONLY translate");
    expect(JSON.parse(body.messages[1].content)).toEqual(text);
    expect(body.response_format.json_schema.strict).toBe(true);
  });

  test("an HTTP error becomes a TranslationError without the key, even if the provider echoes it", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ error: { message: `Incorrect API key provided: ${KEY}.` } }, 401));
    const error = await createOpenAiTranslator({ apiKey: KEY, fetchImpl })
      .translate(text, { from: "tr", to: "en" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TranslationError);
    expect(error).toMatchObject({ code: "HTTP" });
    expect((error as Error).message).toContain("HTTP 401");
    expect((error as Error).message).not.toContain(KEY);
  });

  test("a server error (500) is an HTTP error", async () => {
    const fetchImpl = vi.fn(async () => new Response("<html>oops</html>", { status: 500 }));
    await expect(createOpenAiTranslator({ apiKey: KEY, fetchImpl }).translate(text, { from: "tr", to: "en" })).rejects.toMatchObject({
      code: "HTTP",
      message: expect.stringContaining("HTTP 500"),
    });
  });

  test("a request that never answers times out", async () => {
    const fetchImpl = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    ) as unknown as typeof fetch;
    await expect(
      createOpenAiTranslator({ apiKey: KEY, timeoutMs: 20, fetchImpl }).translate(text, { from: "tr", to: "en" }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
  });

  test("a network failure never exposes the underlying error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError(`fetch failed for key ${KEY}`);
    });
    const error = await createOpenAiTranslator({ apiKey: KEY, fetchImpl }).translate(text, { from: "tr", to: "en" }).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "NETWORK" });
    expect((error as Error).message).not.toContain(KEY);
  });

  test.each([
    ["not JSON", jsonResponse({ choices: [{ message: { content: "Sure! Here you go" } }] })],
    ["an empty title", completion({ ...translated, title: "" })],
    ["an empty body", completion({ ...translated, body: " " })],
    ["a refusal", jsonResponse({ choices: [{ message: { content: null, refusal: "no" } }] })],
    ["no choices", jsonResponse({ choices: [] })],
    ["an emptied summary the source had", completion({ ...translated, summary: null })],
  ])("bad output (%s) -> BAD_OUTPUT", async (_name, response) => {
    const fetchImpl = vi.fn(async () => response);
    await expect(createOpenAiTranslator({ apiKey: KEY, fetchImpl }).translate(text, { from: "tr", to: "en" })).rejects.toMatchObject({
      code: "BAD_OUTPUT",
    });
  });

  test("an empty source field stays empty (the model may not invent text for it)", async () => {
    const fetchImpl = vi.fn(async () => completion({ ...translated, summary: "Invented summary", period: null }));
    const result = await createOpenAiTranslator({ apiKey: KEY, fetchImpl }).translate(
      { ...text, summary: null, period: null },
      { from: "tr", to: "en" },
    );
    expect(result.summary).toBeNull();
    expect(result.period).toBeNull();
  });
});
