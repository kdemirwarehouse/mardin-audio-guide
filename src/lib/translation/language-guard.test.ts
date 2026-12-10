import { describe, expect, test, vi } from "vitest";
import { assertEnglishOutput, NOT_ENGLISH_MESSAGE } from "./language-guard";
import { createOpenAiTranslator } from "./openai";
import { TranslationError, type TranslatableText } from "./types";

const source: TranslatableText = {
  title: "Ulu Camii",
  summary: "Dilimli kubbe ve minare ile öne çıkan Artuklu dönemi camisi.",
  body: "Cami, Artuklu döneminde yapılmıştır. Yapının dilimli kubbesi ve minaresi bu dönemin mimarisini yansıtır.\n\nŞar Mahallesi'nde bulunan bu yapı, bir medrese ile birleşir.",
  period: "12. yüzyıl",
  coverImageAlt: null,
  extraImageAlts: [],
};

const english: TranslatableText = {
  title: "Great Mosque",
  summary: "A mosque of the Artuqid period, known for its segmented dome and minaret.",
  body:
    "The mosque was built in the Artuqid period. Its segmented dome and minaret reflect the architecture of that era.\n\n" +
    "Standing in the Şar Mahallesi quarter, the building adjoins a medrese; the mihrab was restored for Kutbeddin İlgazi and later for Hüsameddin, " +
    "while the Cihangiroğlu family funded the repairs. İlgazi's name appears on the inscription.",
  period: "12th century",
  coverImageAlt: null,
  extraImageAlts: [],
};

const rejected = (result: TranslatableText) => {
  try {
    assertEnglishOutput(source, result);
  } catch (error) {
    return error;
  }
  return null;
};

describe("assertEnglishOutput (ADR-025)", () => {
  test("accepts real English that is full of Turkish names and terms", () => {
    expect(rejected(english)).toBeNull();
  });

  test("accepts a summary that is only names", () => {
    expect(rejected({ ...english, summary: "Kutbeddin İlgazi and Hüsameddin" })).toBeNull();
  });

  test("rejects a body that stayed Turkish", () => {
    const error = rejected({ ...english, body: source.body });
    expect(error).toBeInstanceOf(TranslationError);
    expect((error as TranslationError).code).toBe("BAD_OUTPUT");
    expect((error as TranslationError).message).toBe(NOT_ENGLISH_MESSAGE);
  });

  test("rejects a Turkish body that is not byte-identical to the source", () => {
    expect(rejected({ ...english, body: "Cami Artuklu döneminde yapılmıştır; kubbesi ve minaresi bu dönemin izlerini taşır ve bir medrese ile birleşir." })).not.toBeNull();
  });

  test("rejects a summary identical to the source, ignoring whitespace", () => {
    expect(rejected({ ...english, summary: `  ${source.summary?.replace(" ve ", "   ve\n")}  ` })).not.toBeNull();
  });

  test("rejects a summary left half-translated", () => {
    expect(rejected({ ...english, summary: "dilimli kubbe ve minare" })).not.toBeNull();
  });

  test("rejects a body that mixes a few English words into Turkish prose", () => {
    expect(rejected({ ...english, body: "The mosque: Cami bu dönemde yapıldı ve minaresi için bir onarım gördü, ayrıca kubbesi de yenilendi." })).not.toBeNull();
  });

  test("a null summary is fine", () => {
    expect(rejected({ ...english, summary: null })).toBeNull();
  });
});

describe("the OpenAI translator applies the guard only for English", () => {
  const reply = (content: TranslatableText) =>
    vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status: 200 }));
  const echo = { ...source };

  test("English target: Turkish echo is refused with the Turkish message", async () => {
    const translator = createOpenAiTranslator({ apiKey: "sk-test-secret-key-123456", fetchImpl: reply(echo) });
    await expect(translator.translate(source, { from: "tr", to: "en" })).rejects.toMatchObject({
      code: "BAD_OUTPUT",
      message: NOT_ENGLISH_MESSAGE,
    });
  });

  test("English target: a real translation passes", async () => {
    const translator = createOpenAiTranslator({ apiKey: "sk-test-secret-key-123456", fetchImpl: reply(english) });
    await expect(translator.translate(source, { from: "tr", to: "en" })).resolves.toEqual(english);
  });

  test("another target language is not judged by the English check", async () => {
    const translator = createOpenAiTranslator({ apiKey: "sk-test-secret-key-123456", fetchImpl: reply(echo) });
    await expect(translator.translate(source, { from: "tr", to: "de" })).resolves.toEqual(echo);
  });
});

describe("assertEnglishOutput: photo alt text", () => {
  const withAlt = { ...source, coverImageAlt: "Taş cepheli cami ve kemerli avlu" };

  test("accepts an English alt text", () => {
    expect(() => assertEnglishOutput(withAlt, { ...english, coverImageAlt: "Stone mosque with an arched courtyard" })).not.toThrow();
  });

  test("rejects an alt text that is still Turkish or identical to the source", () => {
    expect(() => assertEnglishOutput(withAlt, { ...english, coverImageAlt: withAlt.coverImageAlt })).toThrow(NOT_ENGLISH_MESSAGE);
    expect(() => assertEnglishOutput(withAlt, { ...english, coverImageAlt: "Taş cepheli cami ve avlu" })).toThrow(NOT_ENGLISH_MESSAGE);
  });
});

describe("assertEnglishOutput: alt texts of further photos (ADR-027)", () => {
  const withAlts = { ...source, coverImageAlt: "Taş cepheli cami", extraImageAlts: ["Kemerli avlu ve sivri minare", "Dilimli kubbe ve mihrap"] };
  const goodEnglish = { ...english, coverImageAlt: "Stone mosque", extraImageAlts: ["Arched courtyard and pointed minaret", "Segmented dome and mihrab"] };

  test("accepts English alt texts", () => {
    expect(() => assertEnglishOutput(withAlts, goodEnglish)).not.toThrow();
  });

  test("rejects a further alt text that was returned unchanged or is still Turkish", () => {
    expect(() => assertEnglishOutput(withAlts, { ...goodEnglish, extraImageAlts: [withAlts.extraImageAlts[0]!, "Segmented dome and mihrab"] })).toThrow(NOT_ENGLISH_MESSAGE);
    expect(() => assertEnglishOutput(withAlts, { ...goodEnglish, extraImageAlts: ["Arched courtyard and pointed minaret", "Dilimli kubbe ve minare"] })).toThrow(NOT_ENGLISH_MESSAGE);
  });
});
