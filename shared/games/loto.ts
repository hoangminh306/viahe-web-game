// Lô tô: everyone gets a card of 9 rows (5 numbers each, columns by tens). The caller, a lô tô artist,
// draws a number every few seconds with a rhyme; the first to fill a row shouts "Kinh!" and wins.
import { obj, type BaseState, type Engine } from './types.ts';

export const CALL_MS = 8000; // long enough for the singer to finish a verse
export interface LoTo extends BaseState {
  kind: 'loto';
  cards: Record<string, number[][]>; // 9×9, 0 = blank
  called: number[];
  line: string; // what the caller just sang
  until: number;
  log: string[];
}
const bag = new WeakMap<LoTo, number[]>();
export function makeCard(): number[][] {
  const used = new Set<number>(), rows: number[][] = [];
  for (let r = 0; r < 9; r++) {
    const cols = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5).slice(0, 5);
    rows.push(Array.from({ length: 9 }, (_, c) => {
      if (!cols.includes(c)) return 0;
      const lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9;
      let n: number; do n = lo + Math.floor(Math.random() * (hi - lo + 1)); while (used.has(n));
      used.add(n); return n;
    }));
  }
  return rows;
}
const ONES = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
export function numVi(n: number) {
  if (n < 10) return ONES[n];
  const t = Math.floor(n / 10), u = n % 10;
  const tens = t === 1 ? 'mười' : `${ONES[t]} mươi`;
  if (!u) return tens;
  const unit = u === 1 && t > 1 ? 'mốt' : u === 5 ? 'lăm' : u === 4 && t > 1 ? 'tư' : ONES[u];
  return `${tens} ${unit}`;
}
// the caller's patter: original lines, a few tied to the number
const SPECIAL: Record<number, string> = {
  1: 'Một mình lẻ bóng giữa đêm, ai thương thì kinh dùm em: số một!',
  7: 'Bảy sắc cầu vồng sau mưa, ai chờ ai đợi cho vừa: số bảy!',
  10: 'Mười phân vẹn mười như ai đang ngồi đây: số mười!',
  15: 'Rằm trăng sáng tỏ đầu ngõ: số mười lăm!',
  22: 'Hai con vịt bầu lội ao, đi đâu cũng có nhau: số hai mươi hai!',
  30: 'Ba mươi Tết rộn ràng, nhà nhà sum họp: số ba mươi!',
  45: 'Bốn lăm tuổi vẫn còn xuân, má ơi con muốn lấy chồng: số bốn mươi lăm!',
  49: 'Bốn chín chưa qua, năm ba đã tới, ai kinh thì nói đi nào: số bốn mươi chín!',
  56: 'Năm sáu con ve kêu hè, sân trường ai nhớ ai quên: số năm mươi sáu!',
  69: 'Sáu chín đi lộn đầu vẫn là sáu chín: số sáu mươi chín!',
  77: 'Bảy bảy song thất, hên xui thất thường: số bảy mươi bảy!',
  88: 'Tám tám phát phát, cả xóm làm ăn khấm khá: số tám mươi tám!',
  90: 'Chín chục là hết dây, ai chưa kinh thì ráng đây: số chín mươi!',
};
const TEMPL = [
  'Lô tô đây! Con số gì ra, mời bà con dò: số {n}!',
  'Cờ ra con mấy, con mấy gì ra… số {n}!',
  'Ai ơi đừng có ngủ gật, kẻo mất con {n}!',
  'Gió đưa cây cải về trời, em đưa bà con con số {n}!',
  'Đèn sân khấu sáng trưng, giọng em ngân dài: số {n}!',
  'Áo em lấp lánh kim sa, con số em hát là… {n}!',
  'Chợ chiều người vãn người thưa, mời quý vị dò số {n}!',
  'Hò dô ta nào, số {n} lên đường!',
  'Nghe em hát một câu, dò số liền tay: {n}!',
  'Gần kinh chưa bà con? Số {n} nè!',
];
export function rhyme(n: number) {
  if (SPECIAL[n] && Math.random() < 0.7) return SPECIAL[n];
  return TEMPL[Math.floor(Math.random() * TEMPL.length)].replace('{n}', `${numVi(n)} (${n})`);
}
export const rowDone = (row: number[], called: number[]) => row.filter(Boolean).every((x) => called.includes(x));

export const loto: Engine<LoTo> = {
  kind: 'loto', title: 'Lô tô', minPlayers: 1, maxPlayers: 10, hz: 0,
  init(players, now) {
    const s: LoTo = { kind: 'loto', players, over: false, winner: null, v: 0, cards: Object.fromEntries(players.map((p) => [p, makeCard()])), called: [], line: 'Xin chào bà con cô bác! Lô tô đầu nậu bắt đầu đây, dò số cho kỹ nghen!', until: now + 3500, log: [] };
    bag.set(s, Array.from({ length: 90 }, (_, i) => i + 1).sort(() => Math.random() - 0.5));
    return s;
  },
  act(s, id, a) {
    const m = obj(a);
    if (m.quit && s.players.includes(id) && !s.over) {
      // leaving the show: your card goes; when nobody is left the stage closes
      s.players = s.players.filter((p) => p !== id); delete s.cards[id];
      if (!s.players.length) { s.over = true; s.line = 'Hết người dò rồi, cô Út xin phép tan sân khấu nha!'; }
      s.v++; return;
    }
    if (s.over || !s.players.includes(id) || typeof m.kinh !== 'number') return;
    const row = s.cards[id]?.[m.kinh];
    if (!row) return;
    if (rowDone(row, s.called)) {
      s.over = true; s.winner = id;
      s.line = 'Kinh rồi! Kinh rồi! Chúc mừng người thắng, cả xóm vỗ tay!';
    } else s.log = [...s.log.slice(-6), `${id}:hụt`]; // a false "kinh": just a laugh
    s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    const b = bag.get(s)!;
    const n = b.pop();
    if (n === undefined) { s.over = true; s.line = 'Hết số rồi mà chưa ai kinh, ván sau nha!'; s.v++; return; }
    s.called = [...s.called, n]; s.line = rhyme(n); s.until = now + CALL_MS; s.v++;
  },
};
