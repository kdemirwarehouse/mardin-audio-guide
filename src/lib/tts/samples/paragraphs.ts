// The fixed texts for the ear test (T15b, ADR-020 §6). Every provider reads exactly these, so the recordings can be
// compared fairly. They are PLACEHOLDERS about an imaginary "Örnek Yapı": no real date, name, architect or event
// (AGENTS.md §8). They are chosen to be hard for a Turkish voice: ç ğ ı İ ö ş ü, numbers, a question, a long sentence.

export interface SampleParagraph {
  id: string;
  /** What this paragraph is meant to expose when listening. */
  tests: string;
  text: string;
}

export const SAMPLE_PARAGRAPHS: readonly SampleParagraph[] = [
  {
    id: "paragraf-1",
    tests: "Düz anlatım, Türkçe özel harfler (ç, ğ, ı, İ, ö, ş, ü)",
    text: "Bu bir deneme metnidir. Örnek Yapı, yalnızca ses denemesi için uydurulmuş bir yer tutucudur; gerçek bir yapıyı anlatmaz. Taş işçiliği, ince kemerleri ve geniş avlusuyla tanınan bu hayali yapıda, ziyaretçiler önce serin bir koridordan geçer, sonra gün ışığına açılan sessiz bir avluya ulaşır.",
  },
  {
    id: "paragraf-2",
    tests: "Sayılar, ek almış sözcükler, soru cümlesi, ünlem",
    text: "Örnek Yapı'nın TODO tarihli bölümünde 12 sütun, 3 kapı ve 2 merdiven bulunduğu varsayılır. Peki bu sayılar neden yer tutucu olarak seçildi? Çünkü bu metin hiçbir kaynağa dayanmaz! Lorem ipsum, dolor sit amet: bu cümle yalnızca okuyucunun yabancı sözcükler karşısındaki davranışını denemek içindir.",
  },
  {
    id: "paragraf-3",
    tests: "Uzun cümle, noktalama, nefes ve vurgu, sakin hikâye anlatımı",
    text: "Avlunun ortasındaki kuyunun çevresinde, sabahın erken saatlerinde toplanan kuşların sesi, uzaktan gelen çan ve ezan seslerine karışırken, rehberin anlattığı bu uydurma hikâye, dinleyiciyi yavaşça bir sokaktan ötekine, bir kapıdan ötekine taşır; sonunda ise hiçbir şey olmaz, çünkü bu yalnızca bir denemedir. Teşekkür ederiz, iyi dinlemeler.",
  },
];

/** The same texts as one block, for the Colab notebook and for pasting into other tools. */
export const SAMPLE_TEXT = SAMPLE_PARAGRAPHS.map((paragraph) => paragraph.text).join("\n\n");
