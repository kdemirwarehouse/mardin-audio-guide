const wordSegmenter = new Intl.Segmenter("tr", { granularity: "word" });
const sentenceSegmenter = new Intl.Segmenter("tr", { granularity: "sentence" });

const wordLimits = { body: [300, 450], summary: [25, 40] } as const;
const century = /(?<![\p{L}\p{N}])[ivxlcdm]+\.?\s+yüzy[ıiIİ]l/giu;
const centuryOrdinal = /\d+\.(?=\s+yüzy[ıiIİ]l)/giu;
const range = /\d+\s*[-\u2010-\u2015\u2212]\s*\d+/gu;
const abbreviation = /(?<![\p{L}\p{N}])(?:M\.\s*[ÖO]\.|M\.\s*S\.|vb\.|vs\.|ör(?:n)?\.|Müd\.|St\.|No\s*[:.])|%/giu;

function wordCount(text: string) {
  return [...wordSegmenter.segment(text)].filter(({ isWordLike }) => isWordLike).length;
}

export function proseWarnings(field: "title" | "summary" | "body" | "period", text: string) {
  const warnings: string[] = [];

  if (field === "body" || field === "summary") {
    const [minimum, maximum] = wordLimits[field];
    const count = wordCount(text);
    if (count < minimum || count > maximum) {
      warnings.push(`${count} kelime var. Hedef ${minimum}–${maximum} kelime.`);
    }

    // Kısaltma ve yüzyıl sırasındaki noktalar cümleyi bölmesin. Karakter konumları korunur.
    const hidePeriods = (match: string) => match.replace(/\./g, " ");
    const sentenceInput = text.replace(abbreviation, hidePeriods)
      .replace(century, hidePeriods)
      .replace(centuryOrdinal, hidePeriods);
    let sentenceNumber = 0;
    for (const { index, segment } of sentenceSegmenter.segment(sentenceInput)) {
      const sentenceWords = wordCount(text.slice(index, index + segment.length));
      if (sentenceWords === 0) continue;
      sentenceNumber++;
      if (sentenceWords > 25) {
        warnings.push(`${sentenceNumber}. cümle ${sentenceWords} kelime. Üst sınır 25 kelime.`);
      }
    }
  }

  if (text.match(century)) {
    warnings.push("Yüzyılı Roma rakamıyla yazmayın. Arap rakamı veya yazıyla sıra sayısı kullanın.");
  }
  if (text.match(range)) {
    warnings.push("Sayı aralığını tireyle yazmayın. Aralığı sözcüklerle ifade edin.");
  }
  const abbreviations = new Set(text.match(abbreviation)?.map((match) => match.replace(/\s+/gu, " ")));
  for (const match of abbreviations) {
    warnings.push(`Kısaltmayı veya simgeyi açık yazın (${match}).`);
  }

  return warnings;
}
