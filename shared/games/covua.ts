// Cờ vua (chess). Board index = r*8 + c, row 0 = rank 8 (black's back rank), row 7 = rank 1 (white's).
// Uppercase = white (đi trước, players[0]), lowercase = black. Full rules: castling (with rights and
// "not through check"), en passant, promotion (queen by default, or the piece asked for), check, checkmate,
// stalemate, 50-move rule and bare kings are draws.
import { obj, type BaseState, type Engine } from './types.ts';

export const MOVE_MS = 60000;
export interface CoVua extends BaseState {
  kind: 'covua';
  b: string; // 64 chars, '.' empty
  turn: 0 | 1;
  castle: string; // subset of 'KQkq'
  ep: number; // en-passant target square or -1
  half: number; // half-moves since a capture or pawn move
  until: number;
  last: [number, number] | null;
  check: boolean;
  taken: string;
  result: string; // why it ended
}
const START = 'rnbqkbnr' + 'pppppppp' + '.'.repeat(32) + 'PPPPPPPP' + 'RNBQKBNR';
const side = (ch: string) => (ch === '.' ? -1 : ch === ch.toUpperCase() ? 0 : 1);
const R = (i: number) => i >> 3, C = (i: number) => i & 7;
const on = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function attacked(b: string, sq: number, by: number): boolean {
  const r = R(sq), c = C(sq);
  const is = (rr: number, cc: number, set: string) => on(rr, cc) && set.includes(b[rr * 8 + cc]);
  const P = by === 0 ? 'P' : 'p', N = by === 0 ? 'N' : 'n', K = by === 0 ? 'K' : 'k';
  const BQ = by === 0 ? 'BQ' : 'bq', RQ = by === 0 ? 'RQ' : 'rq';
  const pr = by === 0 ? r + 1 : r - 1; // pawns attack "forward" from their side
  if (is(pr, c - 1, P) || is(pr, c + 1, P)) return true;
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (is(r + dr, c + dc, N)) return true;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && is(r + dr, c + dc, K)) return true;
  for (const [dr, dc, set] of [[1, 1, BQ], [1, -1, BQ], [-1, 1, BQ], [-1, -1, BQ], [1, 0, RQ], [-1, 0, RQ], [0, 1, RQ], [0, -1, RQ]] as const) {
    let rr = r + dr, cc = c + dc;
    while (on(rr, cc)) { const t = b[rr * 8 + cc]; if (t !== '.') { if (set.includes(t)) return true; break; } rr += dr; cc += dc; }
  }
  return false;
}
export const inCheck = (b: string, sd: number) => { const k = b.indexOf(sd === 0 ? 'K' : 'k'); return k < 0 || attacked(b, k, 1 - sd); };

interface Mv { f: number; t: number; promo?: string; ep?: boolean; castle?: number }
function pseudo(s: { b: string; castle: string; ep: number }, f: number): Mv[] {
  const b = s.b, ch = b[f], sd = side(ch), r = R(f), c = C(f), out: Mv[] = [];
  const add = (rr: number, cc: number) => { if (!on(rr, cc)) return false; const t = b[rr * 8 + cc]; if (t === '.') { out.push({ f, t: rr * 8 + cc }); return true; } if (side(t) !== sd) out.push({ f, t: rr * 8 + cc }); return false; };
  switch (ch.toLowerCase()) {
    case 'p': {
      const d = sd === 0 ? -1 : 1, start = sd === 0 ? 6 : 1, last = sd === 0 ? 0 : 7;
      const push = (t: number) => { if (R(t) === last) for (const p of 'qrbn') out.push({ f, t, promo: sd === 0 ? p.toUpperCase() : p }); else out.push({ f, t }); };
      if (on(r + d, c) && b[(r + d) * 8 + c] === '.') { push((r + d) * 8 + c); if (r === start && b[(r + 2 * d) * 8 + c] === '.') out.push({ f, t: (r + 2 * d) * 8 + c }); }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const t = (r + d) * 8 + c + dc;
        if (b[t] !== '.' && side(b[t]) !== sd) push(t);
        else if (t === s.ep) out.push({ f, t, ep: true });
      }
      break;
    }
    case 'n': for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(r + dr, c + dc); break;
    case 'b': case 'r': case 'q': {
      const dirs = ch.toLowerCase() === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : ch.toLowerCase() === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (add(rr, cc)) { rr += dr; cc += dc; } }
      break;
    }
    case 'k': {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc);
      const home = sd === 0 ? 60 : 4;
      if (f === home && !attacked(b, f, 1 - sd)) {
        const [K, Q] = sd === 0 ? ['K', 'Q'] : ['k', 'q'];
        if (s.castle.includes(K) && b[f + 1] === '.' && b[f + 2] === '.' && !attacked(b, f + 1, 1 - sd) && !attacked(b, f + 2, 1 - sd)) out.push({ f, t: f + 2, castle: 1 });
        if (s.castle.includes(Q) && b[f - 1] === '.' && b[f - 2] === '.' && b[f - 3] === '.' && !attacked(b, f - 1, 1 - sd) && !attacked(b, f - 2, 1 - sd)) out.push({ f, t: f - 2, castle: -1 });
      }
      break;
    }
  }
  return out;
}
function applyMv(b: string, m: Mv): string {
  const a = b.split(''), ch = a[m.f];
  a[m.t] = m.promo ?? ch; a[m.f] = '.';
  if (m.ep) a[m.t + (side(ch) === 0 ? 8 : -8)] = '.';
  if (m.castle === 1) { a[m.f + 1] = a[m.f + 3]; a[m.f + 3] = '.'; }
  if (m.castle === -1) { a[m.f - 1] = a[m.f - 4]; a[m.f - 4] = '.'; }
  return a.join('');
}
export function legalMoves(s: { b: string; castle: string; ep: number }, sd: number): Mv[] {
  const out: Mv[] = [];
  for (let i = 0; i < 64; i++) if (side(s.b[i]) === sd) for (const m of pseudo(s, i)) if (!inCheck(applyMv(s.b, m), sd)) out.push(m);
  return out;
}
export const legalFrom = (s: CoVua, f: number) => legalMoves(s, s.turn).filter((m) => m.f === f);

function play(s: CoVua, m: Mv) {
  const ch = s.b[m.f], cap = m.ep ? (side(ch) === 0 ? 'p' : 'P') : s.b[m.t];
  if (cap !== '.') s.taken += cap;
  s.b = applyMv(s.b, m);
  s.half = ch.toLowerCase() === 'p' || cap !== '.' ? 0 : s.half + 1;
  s.ep = ch.toLowerCase() === 'p' && Math.abs(m.t - m.f) === 16 ? (m.t + m.f) / 2 : -1;
  // castling rights go when the king or a rook moves, or a rook is taken at home
  const drop = (sq: number, k: string) => { if (m.f === sq || m.t === sq) s.castle = s.castle.replace(k, ''); };
  drop(60, 'K'); drop(60, 'Q'); drop(4, 'k'); drop(4, 'q'); drop(63, 'K'); drop(56, 'Q'); drop(7, 'k'); drop(0, 'q');
  s.last = [m.f, m.t];
}

export const covua: Engine<CoVua> = {
  kind: 'covua', title: 'Cờ vua', minPlayers: 2, maxPlayers: 2, hz: 0,
  init(players, now) { return { kind: 'covua', players: players.slice(0, 2), over: false, winner: null, v: 0, b: START, turn: 0, castle: 'KQkq', ep: -1, half: 0, until: now + MOVE_MS, last: null, check: false, taken: '', result: '' }; },
  act(s, id, a, now) {
    const msg = obj(a), p = s.players.indexOf(id);
    if (s.over || p < 0) return;
    if (msg.quit) { s.over = true; s.winner = s.players[1 - p]; s.result = 'Bỏ cuộc'; s.v++; return; }
    if (p !== s.turn || typeof msg.from !== 'number' || typeof msg.to !== 'number') return;
    const want = typeof msg.promo === 'string' ? msg.promo.toLowerCase() : 'q';
    const ms = legalFrom(s, msg.from).filter((m) => m.t === msg.to);
    const m = ms.find((x) => !x.promo || x.promo.toLowerCase() === want) ?? ms[0];
    if (!m) return;
    play(s, m);
    s.turn = (1 - s.turn) as 0 | 1; s.until = now + MOVE_MS;
    s.check = inCheck(s.b, s.turn);
    const replies = legalMoves(s, s.turn);
    if (!replies.length) { s.over = true; s.winner = s.check ? s.players[p] : null; s.result = s.check ? 'Chiếu hết!' : 'Hết nước đi, hòa'; }
    else if (s.half >= 100) { s.over = true; s.winner = null; s.result = 'Hòa (50 nước)'; }
    else if (/^[Kk.]+$/.test(s.b)) { s.over = true; s.winner = null; s.result = 'Hòa (chỉ còn hai vua)'; }
    s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    s.over = true; s.winner = s.players[1 - s.turn]; s.result = 'Hết giờ'; s.v++;
  },
};

// NPC: 2-ply on material with a little centre bonus, captures looked at first.
const VAL: Record<string, number> = { p: 100, n: 300, b: 320, r: 500, q: 900, k: 0 };
function evalB(b: string, sd: number) {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const ch = b[i]; if (ch === '.') continue;
    const c = C(i), r = R(i), centre = 3.5 - Math.max(Math.abs(c - 3.5), Math.abs(r - 3.5));
    const x = VAL[ch.toLowerCase()] + (ch.toLowerCase() === 'k' ? 0 : centre * 6);
    v += side(ch) === sd ? x : -x;
  }
  return v;
}
export function chessBot(s: CoVua): { from: number; to: number } | null {
  const sd = s.turn, ms = legalMoves(s, sd);
  if (!ms.length) return null;
  let best = ms[0], bestV = -1e9;
  for (const m of ms) {
    const s1 = { ...s, b: applyMv(s.b, m), ep: -1 };
    const replies = legalMoves(s1, 1 - sd);
    let worst: number;
    if (!replies.length) worst = inCheck(s1.b, 1 - sd) ? 1e7 : 0;
    else { worst = 1e9; for (const r2 of replies) worst = Math.min(worst, evalB(applyMv(s1.b, r2), sd)); }
    const v = worst + Math.random() * 8;
    if (v > bestV) { bestV = v; best = m; }
  }
  return { from: best.f, to: best.t };
}
export const GLYPH: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
