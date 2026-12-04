// Cờ tướng (xiangqi). Board 9 columns × 10 rows, index = r*9 + c, row 0 at the top (black), row 9 at the bottom (red).
// Pieces: uppercase = red (đi trước), lowercase = black. K tướng, A sĩ, E tượng, H mã, R xe, C pháo, P tốt.
// Full rules: palace, elephant eye and river, horse leg, cannon screen, soldiers sideways after the river,
// generals may not face each other, no move may leave your own general in check. No legal move = you lose.
import { obj, type BaseState, type Engine } from './types.ts';

export const MOVE_MS = 60000;
export interface CoTuong extends BaseState {
  kind: 'cotuong';
  b: string; // 90 chars, '.' empty
  turn: 0 | 1; // 0 = red (players[0]), 1 = black
  until: number;
  last: [number, number] | null;
  check: boolean;
  taken: string; // captured pieces, in order
}
const START = 'rheakaehr' + '.........' + '.c.....c.' + 'p.p.p.p.p' + '.........' + '.........' + 'P.P.P.P.P' + '.C.....C.' + '.........' + 'RHEAKAEHR';
const isRed = (ch: string) => ch >= 'A' && ch <= 'Z';
const side = (ch: string) => (ch === '.' ? -1 : isRed(ch) ? 0 : 1);
const rc = (i: number) => [Math.floor(i / 9), i % 9] as const;
const at = (r: number, c: number) => r * 9 + c;
const inB = (r: number, c: number) => r >= 0 && r < 10 && c >= 0 && c < 9;
const inPalace = (r: number, c: number, sd: number) => c >= 3 && c <= 5 && (sd === 0 ? r >= 7 : r <= 2);

// Pseudo-legal targets for the piece on i.
function pseudo(b: string, i: number): number[] {
  const ch = b[i], sd = side(ch), [r, c] = rc(i), out: number[] = [];
  const add = (rr: number, cc: number) => { if (inB(rr, cc) && side(b[at(rr, cc)]) !== sd) out.push(at(rr, cc)); };
  switch (ch.toLowerCase()) {
    case 'k': for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inPalace(r + dr, c + dc, sd)) add(r + dr, c + dc); break;
    case 'a': for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (inPalace(r + dr, c + dc, sd)) add(r + dr, c + dc); break;
    case 'e': for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
      const rr = r + dr, cc = c + dc;
      if (!inB(rr, cc) || (sd === 0 ? rr < 5 : rr > 4)) continue; // may not cross the river
      if (b[at(r + dr / 2, c + dc / 2)] !== '.') continue; // blocked eye
      add(rr, cc);
    } break;
    case 'h': for (const [dr, dc, lr, lc] of [[2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0], [1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1]]) {
      if (inB(r + lr, c + lc) && b[at(r + lr, c + lc)] === '.') add(r + dr, c + dc);
    } break;
    case 'r': case 'c': for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let rr = r + dr, cc = c + dc, jumped = false;
      while (inB(rr, cc)) {
        const t = b[at(rr, cc)];
        if (ch.toLowerCase() === 'r') { if (t === '.') out.push(at(rr, cc)); else { if (side(t) !== sd) out.push(at(rr, cc)); break; } }
        else if (!jumped) { if (t === '.') out.push(at(rr, cc)); else jumped = true; }
        else if (t !== '.') { if (side(t) !== sd) out.push(at(rr, cc)); break; }
        rr += dr; cc += dc;
      }
    } break;
    case 'p': {
      const f = sd === 0 ? -1 : 1; add(r + f, c);
      const crossed = sd === 0 ? r <= 4 : r >= 5;
      if (crossed) { add(r, c + 1); add(r, c - 1); }
    } break;
  }
  return out;
}
function kingAt(b: string, sd: number) { return b.indexOf(sd === 0 ? 'K' : 'k'); }
export function inCheck(b: string, sd: number) {
  const k = kingAt(b, sd); if (k < 0) return true;
  // flying general
  const ok = kingAt(b, 1 - sd);
  if (ok >= 0 && ok % 9 === k % 9) {
    let clear = true;
    for (let i = Math.min(k, ok) + 9; i < Math.max(k, ok); i += 9) if (b[i] !== '.') { clear = false; break; }
    if (clear) return true;
  }
  for (let i = 0; i < 90; i++) if (side(b[i]) === 1 - sd && pseudo(b, i).includes(k)) return true;
  return false;
}
const apply = (b: string, f: number, t: number) => { const a = b.split(''); a[t] = a[f]; a[f] = '.'; return a.join(''); };
export function legalFrom(b: string, i: number): number[] {
  const sd = side(b[i]); if (sd < 0) return [];
  return pseudo(b, i).filter((t) => !inCheck(apply(b, i, t), sd));
}
export function allMoves(b: string, sd: number) {
  const out: [number, number][] = [];
  for (let i = 0; i < 90; i++) if (side(b[i]) === sd) for (const t of legalFrom(b, i)) out.push([i, t]);
  return out;
}

export const cotuong: Engine<CoTuong> = {
  kind: 'cotuong', title: 'Cờ tướng', minPlayers: 2, maxPlayers: 2, hz: 0,
  init(players, now) { return { kind: 'cotuong', players: players.slice(0, 2), over: false, winner: null, v: 0, b: START, turn: 0, until: now + MOVE_MS, last: null, check: false, taken: '' }; },
  act(s, id, a, now) {
    const m = obj(a), p = s.players.indexOf(id);
    if (s.over || p < 0) return;
    if (m.quit) { s.over = true; s.winner = s.players[1 - p]; s.v++; return; }
    if (p !== s.turn || typeof m.from !== 'number' || typeof m.to !== 'number') return;
    if (side(s.b[m.from]) !== p || !legalFrom(s.b, m.from).includes(m.to)) return;
    if (s.b[m.to] !== '.') s.taken += s.b[m.to];
    s.b = apply(s.b, m.from, m.to); s.last = [m.from, m.to];
    s.turn = (1 - s.turn) as 0 | 1; s.until = now + MOVE_MS;
    s.check = inCheck(s.b, s.turn);
    if (!allMoves(s.b, s.turn).length) { s.over = true; s.winner = s.players[p]; }
    s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    s.over = true; s.winner = s.players[1 - s.turn]; s.v++; // out of time
  },
};

// NPC: 2-ply search on material plus a little for advanced soldiers.
const VAL: Record<string, number> = { k: 10000, r: 90, c: 45, h: 40, e: 20, a: 20, p: 10 };
function evalB(b: string, sd: number) {
  let v = 0;
  for (let i = 0; i < 90; i++) {
    const ch = b[i]; if (ch === '.') continue;
    let x = VAL[ch.toLowerCase()];
    if (ch.toLowerCase() === 'p') { const r = Math.floor(i / 9); if (isRed(ch) ? r <= 4 : r >= 5) x += 10; }
    v += side(ch) === sd ? x : -x;
  }
  return v;
}
export function xqBot(s: CoTuong): { from: number; to: number } | null {
  const sd = s.turn, moves = allMoves(s.b, sd);
  if (!moves.length) return null;
  let best = moves[0], bestV = -1e9;
  for (const [f, t] of moves) {
    const b1 = apply(s.b, f, t);
    const replies = allMoves(b1, 1 - sd);
    let worst = replies.length ? 1e9 : 1e8; // no reply = we mate them
    if (replies.length) for (const [f2, t2] of replies) worst = Math.min(worst, evalB(apply(b1, f2, t2), sd));
    const v = worst + Math.random() * 3;
    if (v > bestV) { bestV = v; best = [f, t]; }
  }
  return { from: best[0], to: best[1] };
}
export const NAMES: Record<string, string> = { K: '帥', A: '仕', E: '相', H: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', e: '象', h: '馬', r: '車', c: '砲', p: '卒' };
