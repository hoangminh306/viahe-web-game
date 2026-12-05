// Our own chess piece drawings (simple shapes on a 40×40 grid), cream for white and espresso for black.
const BASE = 'M9 32.5h22a2.2 2.2 0 0 1 0 4.4H9a2.2 2.2 0 0 1 0-4.4Z';
const SHAPES: Record<string, string> = {
  p: '<path d="M14 32.5C14 25 16.5 21.5 20 19.5 23.5 21.5 26 25 26 32.5Z"/><ellipse cx="20" cy="19.5" rx="6" ry="2"/><circle cx="20" cy="12.5" r="5.5"/>',
  r: '<path d="M12.5 32.5 13.5 16h13l1 16.5Z"/><path d="M11 16V8h4v3h3V8h4v3h3V8h4v8Z"/><path class="ln" d="M14 20h12"/>',
  b: '<path d="M14 32.5C15 27 17 24.5 18 22h4c1 2.5 3 5 4 10.5Z"/><path d="M20 6.5C26 11 26 17.5 22.5 21.5h-5C14 17.5 14 11 20 6.5Z"/><circle cx="20" cy="5" r="2"/><path class="ln" d="M21.5 10.5 18 15.5"/><ellipse cx="20" cy="22" rx="5.5" ry="1.8"/>',
  n: '<path d="M13 32.5C13 26.5 15.5 23.5 18 21.5 15 21.5 12 22.5 10 20.5 8.8 18.5 11.5 14.5 14.5 12 15.8 9 17.8 7 20 6l1 3c4.5 0 8.5 4.5 8.5 11 0 5-2 8.5-2.5 12.5Z"/><circle class="eye" cx="17.5" cy="13" r="1.3"/><path class="ln" d="M22 10c3 2 4.5 6 4.5 11"/>',
  q: '<path d="M13 32.5C14 26.5 16 22 17 18h6c1 4 3 8.5 4 14.5Z"/><path d="M11 10l3 8h12l3-8-5 4-4-7-4 7Z"/><circle cx="11" cy="9" r="1.9"/><circle cx="20" cy="5.8" r="1.9"/><circle cx="29" cy="9" r="1.9"/><ellipse cx="20" cy="18.5" rx="7" ry="2"/>',
  k: '<path d="M13 32.5C14 26.5 16 22 17 17.5h6c1 4.5 3 9 4 15Z"/><path d="M14 17.5C12 12.5 16 9.5 20 11.5 24 9.5 28 12.5 26 17.5Z"/><path d="M19 2.5h2v3h3v2h-3v4h-2v-4h-3v-2h3Z"/><ellipse cx="20" cy="18" rx="7" ry="2"/>',
};
export function pieceSvg(ch: string): string {
  const w = ch === ch.toUpperCase();
  return `<svg viewBox="0 0 40 40" class="cvsvg ${w ? 'w' : 'b'}" aria-hidden="true"><g><path d="${BASE}"/>${SHAPES[ch.toLowerCase()]}</g></svg>`;
}
export const PIECE_NAME: Record<string, string> = { k: 'Vua', q: 'Hậu', r: 'Xe', b: 'Tượng', n: 'Mã', p: 'Tốt' };
export const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
