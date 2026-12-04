// Minimal Vietnamese/English bad-word filter. Extend BAD_WORDS as needed.
// Words are compared lowercased with punctuation removed but diacritics kept,
// so ordinary words such as "các" or "buổi" are never masked.
const BAD_WORDS = new Set([
  'đm', 'dm', 'đmm', 'dmm', 'đcm', 'dcm', 'vcl', 'vkl', 'clgt', 'địt', 'lồn', 'cặc', 'buồi', 'fuck', 'shit',
]);

// Removes control/invisible characters and masks listed words.
export function cleanText(input: string): string {
  const text = input.normalize('NFC').replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '');
  return text
    .split(/(\s+)/)
    .map((word) => {
      const key = word.toLowerCase().replace(/[^\p{L}]/gu, '');
      return key && BAD_WORDS.has(key) ? '*'.repeat(word.length) : word;
    })
    .join('');
}
