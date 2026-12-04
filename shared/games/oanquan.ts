// Ô ăn quan. Board is a ring of 12 cells: 0 = left quan, 1..5 = player 0's row, 6 = right quan, 7..11 = player 1's row.
// Each quan cell holds one big stone (worth 10) plus any small ones sown into it. Small stones are worth 1.
// A move: pick one of your own non-empty cells and a direction, sow one by one. Then look at the next cell:
//  - a non-empty citizen cell: pick it up and keep sowing;
//  - a quan cell: the turn ends;
//  - empty, then a non-empty cell: capture that one, and keep checking (empty, full, capture…);
//  - two empty cells in a row: the turn ends.
// When both quan cells are empty the game ends; each side keeps the stones left on its row.
// If your row is empty on your turn, you put 5 stones from your pile back (one per cell), borrowing if you're short.
import { obj, type BaseState, type Engine } from './types.ts';

export const MOVE_MS = 30000;
export interface Cell { d: number; q: number }
export type Step = { i: number; t: 'take' | 'sow' | 'cap' | 'refill' };
export interface OAnQuan extends BaseState {
  kind: 'oanquan';
  cells: Cell[];
  score: [number, number];
  turn: 0 | 1;
  until: number;
  before: Cell[] | null; // board before the last move, to replay it
  trace: Step[];
  lastBy: number;
}
export const rowOf = (p: 0 | 1) => (p === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11]);
const val = (c: Cell) => c.d + c.q * 10;
const clone = (c: Cell[]) => c.map((x) => ({ ...x }));

// Pure move on a board copy; returns the points won and the steps taken.
export function simulate(cells: Cell[], from: number, dir: 1 | -1) {
  const b = clone(cells), trace: Step[] = [];
  let pts = 0, i = from, hand = b[i].d;
  b[i].d = 0; trace.push({ i, t: 'take' });
  for (let guard = 0; guard < 400; guard++) {
    while (hand > 0) { i = (i + dir + 12) % 12; b[i].d++; hand--; trace.push({ i, t: 'sow' }); }
    const n1 = (i + dir + 12) % 12;
    if (val(b[n1]) > 0) {
      if (n1 === 0 || n1 === 6) break;
      i = n1; hand = b[i].d; b[i].d = 0; trace.push({ i, t: 'take' }); continue;
    }
    // empty next: capture chain
    let e = n1;
    for (;;) {
      const tgt = (e + dir + 12) % 12;
      if (val(b[tgt]) === 0) return { b, pts, trace };
      pts += val(b[tgt]); b[tgt] = { d: 0, q: 0 }; trace.push({ i: tgt, t: 'cap' });
      const nextE = (tgt + dir + 12) % 12;
      if (val(b[nextE]) !== 0) return { b, pts, trace };
      e = nextE;
    }
  }
  return { b, pts, trace };
}
export function legal(s: OAnQuan, p: 0 | 1) { return rowOf(p).filter((i) => s.cells[i].d > 0); }

function refillIfEmpty(s: OAnQuan) {
  const p = s.turn, row = rowOf(p);
  if (row.some((i) => s.cells[i].d > 0)) return;
  // borrow 5 from the other side if short (paid back from what you capture later, simplified: taken from their score)
  if (s.score[p] < 5) { const need = 5 - s.score[p]; s.score[p] += need; s.score[1 - p] -= need; }
  s.score[p] -= 5;
  for (const i of row) { s.cells[i].d = 1; s.trace.push({ i, t: 'refill' }); }
}
function finishIfDone(s: OAnQuan) {
  if (val(s.cells[0]) || val(s.cells[6])) return false;
  for (const p of [0, 1] as const) for (const i of rowOf(p)) { s.score[p] += s.cells[i].d; s.cells[i].d = 0; }
  s.over = true;
  s.winner = s.score[0] === s.score[1] ? null : s.players[s.score[0] > s.score[1] ? 0 : 1];
  return true;
}

export const oanquan: Engine<OAnQuan> = {
  kind: 'oanquan', title: 'Ô ăn quan', minPlayers: 2, maxPlayers: 2, hz: 0,
  init(players, now) {
    const cells: Cell[] = Array.from({ length: 12 }, (_, i) => (i === 0 || i === 6 ? { d: 0, q: 1 } : { d: 5, q: 0 }));
    return { kind: 'oanquan', players: players.slice(0, 2), over: false, winner: null, v: 0, cells, score: [0, 0], turn: 0, until: now + MOVE_MS, before: null, trace: [], lastBy: -1 };
  },
  act(s, id, a, now) {
    const m = obj(a), p = s.players.indexOf(id);
    if (s.over || p < 0) return;
    if (m.quit) { s.over = true; s.winner = s.players[1 - p]; s.v++; return; }
    if (p !== s.turn || typeof m.cell !== 'number' || (m.dir !== 1 && m.dir !== -1)) return;
    if (!legal(s, s.turn).includes(m.cell)) return;
    s.before = clone(s.cells); s.trace = [];
    const r = simulate(s.cells, m.cell, m.dir as 1 | -1);
    s.cells = r.b; s.score[p] += r.pts; s.trace = r.trace; s.lastBy = p;
    if (!finishIfDone(s)) { s.turn = (1 - s.turn) as 0 | 1; refillIfEmpty(s); s.until = now + MOVE_MS; }
    s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    const opts = legal(s, s.turn);
    oanquan.act(s, s.players[s.turn], { cell: opts[Math.floor(Math.random() * opts.length)], dir: Math.random() < 0.5 ? 1 : -1 }, now);
  },
};

// NPC: the move that wins the most right now, minus the best reply it leaves.
export function oaqBot(s: OAnQuan) {
  const p = s.turn;
  let best = { cell: legal(s, p)[0], dir: 1 as 1 | -1 }, bestV = -1e9;
  for (const cell of legal(s, p)) for (const dir of [1, -1] as const) {
    const r = simulate(s.cells, cell, dir);
    let reply = 0;
    for (const c2 of rowOf((1 - p) as 0 | 1)) if (r.b[c2].d > 0) for (const d2 of [1, -1] as const) reply = Math.max(reply, simulate(r.b, c2, d2).pts);
    const v = r.pts - reply * 0.8 + Math.random() * 0.5;
    if (v > bestV) { bestV = v; best = { cell, dir }; }
  }
  return best;
}
