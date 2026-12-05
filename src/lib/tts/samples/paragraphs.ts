// The fixed texts for the ear test (T15b, ADR-020 §6). Every provider reads exactly these, so the recordings can be
// compared fairly. They are PLACEHOLDERS about an imaginary "Örnek Yapı" / "Example Building": no real date, name,
// architect or event (AGENTS.md §8). The Turkish text is hard for a Turkish voice (ç ğ ı İ ö ş ü, numbers, a question,
// a long sentence). The English text is a faithful translation of it: same content, same paragraph count, nothing added.
// One paragraph holds both languages under one id, so a Turkish paragraph and its English twin can never drift apart.

export const SAMPLE_LOCALES = ["tr", "en"] as const;
export type SampleLocale = (typeof SAMPLE_LOCALES)[number];

export interface SampleParagraph {
  /** Same id in both languages; it becomes part of the file name (`tr-paragraf-1.mp3`, `en-paragraf-1.mp3`). */
  id: string;
  /** What this paragraph is meant to expose when listening (Turkish, for the owner who listens). */
  tests: string;
  text: Record<SampleLocale, string>;
}

export const SAMPLE_PARAGRAPHS: readonly SampleParagraph[] = [
  {
    id: "paragraf-1",
    tests: "Düz anlatım, Türkçe özel harfler (ç, ğ, ı, İ, ö, ş, ü); EN: düz anlatım",
    text: {
      tr: "Bu bir deneme metnidir. Örnek Yapı, yalnızca ses denemesi için uydurulmuş bir yer tutucudur; gerçek bir yapıyı anlatmaz. Taş işçiliği, ince kemerleri ve geniş avlusuyla tanınan bu hayali yapıda, ziyaretçiler önce serin bir koridordan geçer, sonra gün ışığına açılan sessiz bir avluya ulaşır.",
      en: "This is a test text. Example Building is only a placeholder invented for a voice test; it does not describe a real building. In this imaginary building, known for its stonework, slender arches and wide courtyard, visitors first pass through a cool corridor, then reach a quiet courtyard open to the daylight.",
    },
  },
  {
    id: "paragraf-2",
    tests: "Sayılar, ek almış sözcükler, soru cümlesi, ünlem, yabancı sözcükler (TODO, Lorem ipsum)",
    text: {
      tr: "Örnek Yapı'nın TODO tarihli bölümünde 12 sütun, 3 kapı ve 2 merdiven bulunduğu varsayılır. Peki bu sayılar neden yer tutucu olarak seçildi? Çünkü bu metin hiçbir kaynağa dayanmaz! Lorem ipsum, dolor sit amet: bu cümle yalnızca okuyucunun yabancı sözcükler karşısındaki davranışını denemek içindir.",
      en: "In the section of Example Building dated TODO, it is assumed that there are 12 columns, 3 doors and 2 staircases. So why were these numbers chosen as placeholders? Because this text is based on no source at all! Lorem ipsum, dolor sit amet: this sentence is only meant to test how the reader behaves when it meets foreign words.",
    },
  },
  {
    id: "paragraf-3",
    tests: "Uzun cümle, noktalama, nefes ve vurgu, sakin hikâye anlatımı",
    text: {
      tr: "Avlunun ortasındaki kuyunun çevresinde, sabahın erken saatlerinde toplanan kuşların sesi, uzaktan gelen çan ve ezan seslerine karışırken, rehberin anlattığı bu uydurma hikâye, dinleyiciyi yavaşça bir sokaktan ötekine, bir kapıdan ötekine taşır; sonunda ise hiçbir şey olmaz, çünkü bu yalnızca bir denemedir. Teşekkür ederiz, iyi dinlemeler.",
      en: "Around the well in the middle of the courtyard, the voices of the birds gathering in the early hours of the morning mingle with the sound of bells and the call to prayer drifting in from afar, and this made-up story told by the guide slowly carries the listener from one street to the next, from one door to the next; in the end, nothing happens at all, because this is only a test. Thank you, and enjoy listening.",
    },
  },
];

/** The same texts as one block per language, for the Colab notebook and for pasting into other tools. */
export const SAMPLE_TEXT: Record<SampleLocale, string> = {
  tr: SAMPLE_PARAGRAPHS.map((paragraph) => paragraph.text.tr).join("\n\n"),
  en: SAMPLE_PARAGRAPHS.map((paragraph) => paragraph.text.en).join("\n\n"),
};
