// Vẽ đoán chữ: one person draws a secret word, everyone else types guesses. Strokes are kept in the
// state (points scaled to 0..1000) so late joiners see the whole picture. The word is hidden from guessers.
import { obj, type BaseState, type Engine } from './types.ts';

export const DRAW_MS = 80000, REVEAL_MS = 4500;
export interface Stroke { c: string; w: number; p: number[] }
export interface VeVe extends BaseState {
  kind: 'veve';
  phase: 'draw' | 'reveal';
  drawer: string;
  turn: number; turns: number;
  until: number;
  hint: string; // underscores with a few letters shown
  word: string; // only filled for the drawer, and for everyone at the reveal
  strokes: Stroke[];
  log: { id: string; text: string; ok?: boolean; near?: boolean }[];
  solved: string[];
  score: Record<string, number>;
}
export const WORDS = ['con mèo', 'con chó', 'con cá', 'con gà', 'xe đạp', 'xe máy', 'ô tô', 'máy bay', 'con thuyền', 'nón lá', 'áo dài', 'bánh mì', 'ly cà phê', 'tô phở', 'cây dừa', 'hoa sen', 'hoa mai', 'mặt trời', 'mặt trăng', 'ngôi sao', 'cầu vồng', 'đám mây', 'cái ô', 'đèn lồng', 'bánh chưng', 'con lân', 'con rồng', 'con trâu', 'ngôi nhà', 'cái ghế', 'điện thoại', 'đồng hồ', 'cái kéo', 'quả táo', 'quả chuối', 'dưa hấu', 'kem', 'trà sữa', 'quả bóng', 'đàn guitar', 'cái tivi', 'kính mát', 'đôi giày', 'cây thông', 'người tuyết', 'ngọn núi', 'bãi biển', 'cá heo', 'con voi', 'con hổ', 'con khỉ', 'con rùa', 'con thỏ', 'con bướm', 'con ong', 'bông hồng', 'trái tim', 'đôi đũa', 'bàn chải', 'chìa khóa', 'xích lô', 'đèn giao thông', 'con cua', 'bầu trời', 'cái ly', 'bánh kem', 'con heo', 'con vịt', 'cây nến', 'tàu hỏa'];
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const secret = new WeakMap<VeVe, { word: string; order: string[]; shown: Set<number> }>();
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const hintOf = (w: string, shown: Set<number>) => [...w].map((ch, i) => (ch === ' ' ? ' ' : shown.has(i) ? ch : '_')).join('');
function startTurn(s: VeVe, now: number) {
  const sec = secret.get(s)!;
  s.drawer = sec.order[(s.turn - 1) % sec.order.length];
  sec.word = WORDS[Math.floor(Math.random() * WORDS.length)];
  sec.shown = new Set();
  s.phase = 'draw'; s.until = now + DRAW_MS; s.strokes = []; s.solved = []; s.word = ''; s.hint = hintOf(sec.word, sec.shown);
  s.log = [...s.log.slice(-20), { id: '', text: `Tới lượt vẽ của người số ${s.turn}` }];
}
function reveal(s: VeVe, now: number) {
  const sec = secret.get(s)!;
  s.phase = 'reveal'; s.until = now + REVEAL_MS; s.word = sec.word; s.hint = sec.word;
}

export const veve: Engine<VeVe> = {
  kind: 'veve', title: 'Vẽ đoán chữ', minPlayers: 2, maxPlayers: 8, hz: 0,
  init(players, now) {
    const s: VeVe = { kind: 'veve', players, over: false, winner: null, v: 0, phase: 'draw', drawer: '', turn: 1, turns: Math.min(6, Math.max(2, players.length)), until: 0, hint: '', word: '', strokes: [], log: [], solved: [], score: Object.fromEntries(players.map((p) => [p, 0])) };
    secret.set(s, { word: '', order: [...players], shown: new Set() });
    startTurn(s, now);
    return s;
  },
  act(s, id, a, now) {
    const m = obj(a), sec = secret.get(s);
    if (!sec || s.over || !s.players.includes(id)) return;
    if (m.quit) return;
    if (s.phase !== 'draw') return;
    if (id === s.drawer) {
      if (m.pass) { s.log = [...s.log.slice(-20), { id, text: 'nhường lượt vẽ' }]; reveal(s, now); s.v++; return; }
      if (m.clear) { s.strokes = []; s.v++; return; }
      if (m.undo) { s.strokes = s.strokes.slice(0, -1); s.v++; return; }
      const st = obj(m.stroke);
      if (!Array.isArray(st.p) || st.p.length < 2 || st.p.length > 600 || s.strokes.length >= 400) return;
      const p = (st.p as unknown[]).map((x) => Math.max(0, Math.min(1000, Math.round(Number(x) || 0))));
      if (s.strokes.reduce((n, x) => n + x.p.length, 0) + p.length > 12000) return;
      const c = typeof st.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(st.c) ? st.c : '#17140F';
      s.strokes.push({ c, w: st.w === 12 ? 12 : st.w === 30 ? 30 : 5, p });
      s.v++; return;
    }
    if (typeof m.guess !== 'string' || s.solved.includes(id)) return;
    const g = m.guess.slice(0, 40).trim(); if (!g) return;
    if (norm(g) === norm(sec.word)) {
      s.solved.push(id);
      const left = s.until - now;
      s.score[id] += 60 + Math.round((left / DRAW_MS) * 60) - (s.solved.length - 1) * 10;
      s.score[s.drawer] += 25;
      s.log = [...s.log.slice(-20), { id, text: 'đoán đúng rồi!', ok: true }];
      if (s.solved.length >= s.players.length - 1) reveal(s, now);
    } else {
      const near = lev(norm(g), norm(sec.word)) <= 1 && norm(sec.word).length > 3;
      s.log = [...s.log.slice(-20), { id, text: g, near }];
    }
    s.v++;
  },
  tick(s, now) {
    const sec = secret.get(s); if (!sec || s.over) return;
    if (s.phase === 'draw') {
      // show a letter at half time and another at three quarters
      const frac = 1 - (s.until - now) / DRAW_MS, want = frac > 0.75 ? 2 : frac > 0.5 ? 1 : 0;
      if (sec.shown.size < want) {
        const idx = [...sec.word].map((ch, i) => (ch !== ' ' && !sec.shown.has(i) ? i : -1)).filter((i) => i >= 0);
        if (idx.length > 1) { sec.shown.add(idx[Math.floor(Math.random() * idx.length)]); s.hint = hintOf(sec.word, sec.shown); s.v++; }
      }
      if (now >= s.until) { reveal(s, now); s.v++; }
      return;
    }
    if (now < s.until) return;
    if (s.turn >= s.turns) { s.over = true; s.winner = [...s.players].sort((a, b) => s.score[b] - s.score[a])[0]; }
    else { s.turn++; startTurn(s, now); }
    s.v++;
  },
  view(s, id) {
    const sec = secret.get(s);
    if (!sec || s.phase !== 'draw' || id !== s.drawer) return s;
    return { ...s, word: sec.word };
  },
};
export const peekWord = (s: VeVe) => secret.get(s)?.word ?? '';
