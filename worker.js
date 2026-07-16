// 10万文字以上の重い解析をメインスレッドから逃がすWeb Workerです。
const countWords = (text) => {
  const latinWords = text.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g) || [];
  const japaneseUnits = text.replace(/[\sA-Za-z0-9\p{P}\p{S}]/gu, '').length;
  return latinWords.length + japaneseUnits;
};

const countMatches = (text, pattern) => text.match(pattern)?.length || 0;

const countEmoji = (text) => {
  const emojiSequences = text.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
  return emojiSequences?.length || 0;
};

const getStats = (text) => {
  const charsWithoutNewlines = text.replace(/\r?\n/g, '').length;
  const charsWithoutSpaces = text.replace(/[\s　]/g, '').length;
  const sentences = text.trim().match(/[^。！？.!?]+[。！？.!?]?/g) || [];
  const paragraphs = text.trim() ? text.trim().split(/(?:\r?\n){2,}/).filter(Boolean).length : 0;
  const manuscriptPages = text.length ? Math.ceil(text.length / 400) : 0;
  const emailMatches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const urlMatches = text.match(/https?:\/\/[^\s　<>()]+/gi) || [];
  const phoneMatches = text.match(/(?:\+?81[- ]?)?0\d{1,4}[- ]?\d{1,4}[- ]?\d{3,4}/g) || [];
  const halfwidthChars = countMatches(text, /[\u0020-\u007E\uFF61-\uFF9F]/g);
  const fullwidthChars = countMatches(text, /[^\u0000-\u00ff]/g);
  const digitCount = countMatches(text, /[0-9０-９]/g);
  const alphabetCount = countMatches(text, /[A-Za-zＡ-Ｚａ-ｚ]/g);
  const symbolCount = countMatches(text, /[\p{P}\p{S}]/gu);
  const manuscriptBy = (size) => text.length ? Math.ceil(text.length / size) : 0;

  return {
    totalChars: text.length,
    charsWithNewlines: text.length,
    charsWithoutNewlines,
    charsWithSpaces: text.length,
    charsWithoutSpaces,
    wordCount: text.trim() ? countWords(text) : 0,
    sentenceCount: text.trim() ? sentences.length : 0,
    paragraphCount: paragraphs,
    manuscriptPages,
    japaneseChars: countMatches(text, /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々〆ヶー]/gu),
    alphanumericChars: countMatches(text, /[A-Za-z0-9]/g),
    hiraganaCount: countMatches(text, /[\p{Script=Hiragana}]/gu),
    katakanaCount: countMatches(text, /[\p{Script=Katakana}ー]/gu),
    kanjiCount: countMatches(text, /[\p{Script=Han}々〆ヶ]/gu),
    emojiCount: countEmoji(text),
    urlCount: urlMatches.length,
    emailCount: emailMatches.length,
    phoneCount: phoneMatches.length,
    halfwidthChars,
    fullwidthChars,
    digitCount,
    alphabetCount,
    symbolCount,
    manuscript800: manuscriptBy(800),
    manuscript1200: manuscriptBy(1200),
    manuscript1600: manuscriptBy(1600),
    manuscript2000: manuscriptBy(2000),
    manuscript4000: manuscriptBy(4000),
    manuscript8000: manuscriptBy(8000),
    manuscript10000: manuscriptBy(10000),
    readAloudTime: Math.ceil(charsWithoutSpaces / 300),
    speechTime: Math.ceil(charsWithoutSpaces / 350),
    aiReadingTime: Math.ceil((charsWithoutSpaces / 450) + (paragraphs * 0.08)),
    readingTimeSlow: Math.ceil(charsWithoutSpaces / 250),
    readingTimeFast: Math.ceil(charsWithoutSpaces / 500)
  };
};

self.addEventListener('message', (event) => {
  const { id, text } = event.data;
  self.postMessage({ id, stats: getStats(String(text || '')) });
});
