// Cờ caro 15×15: five in a row wins. 25 s per move; running out of time loses.
import { obj, type BaseState, type Engine } from './types.ts';

export const N = 15, MOVE_MS = 25000;

export interface Caro extends BaseState {
  kind: 'caro';
  board: string; // N*N chars: '.', 'x', 'o'
  turn: number; // index into players (0 = x)
  until: number;
  last: number;
  line: number[] | null;
}

function fiveFrom(b: string, i: number): number[] | null {
  const ch = b[i], r = Math.floor(i / N), c = i % N;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [i];
    for (const sg of [1, -1]) {
      let rr = r + dr * sg, cc = c + dc * sg;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === ch) { cells.push(rr * N + cc); rr += dr * sg; cc += dc * sg; }
    }
    if (cells.length >= 5) return cells;
  }
  return null;
}

export const caro: Engine<Caro> = {
  kind: 'caro', title: 'Cờ caro', minPlayers: 2, maxPlayers: 2, hz: 0,
  init: (players, now) => ({ kind: 'caro', players: players.slice(0, 2), over: false, winner: null, v: 0, board: '.'.repeat(N * N), turn: 0, until: now + MOVE_MS, last: -1, line: null }),
  act(s, id, a, now) {
    if (s.over) return;
    const m = obj(a);
    if (m.quit && s.players.includes(id)) { s.over = true; s.winner = s.players.find((p) => p !== id) ?? null; s.v++; return; }
    const cell = m.cell;
    if (s.players[s.turn] !== id || typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell >= N * N || s.board[cell] !== '.') return;
    const mark = s.turn === 0 ? 'x' : 'o';
    s.board = s.board.slice(0, cell) + mark + s.board.slice(cell + 1);
    s.last = cell;
    const line = fiveFrom(s.board, cell);
    if (line) { s.over = true; s.winner = id; s.line = line; }
    else if (!s.board.includes('.')) s.over = true;
    else { s.turn = 1 - s.turn; s.until = now + MOVE_MS; }
    s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    s.over = true; s.winner = s.players[1 - s.turn]; s.v++;
  },
};

// A small heuristic for NPC players offline: win, block, else play next to the action.
export function caroBot(s: Caro): number {
  const me = s.turn === 0 ? 'x' : 'o', them = me === 'x' ? 'o' : 'x';
  const score = (i: number, ch: string) => {
    let best = 0; const r = Math.floor(i / N), c = i % N;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      let run = 1;
      for (const sg of [1, -1]) { let rr = r + dr * sg, cc = c + dc * sg; while (rr >= 0 && rr < N && cc >= 0 && cc < N && s.board[rr * N + cc] === ch) { run++; rr += dr * sg; cc += dc * sg; } }
      best = Math.max(best, run);
    }
    return best;
  };
  let bi = -1, bs = -1;
  for (let i = 0; i < N * N; i++) {
    if (s.board[i] !== '.') continue;
    const near = [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1].some((d) => s.board[i + d] && s.board[i + d] !== '.');
    if (!near && s.last >= 0) continue;
    const v = score(i, me) * 10 + score(i, them) * 9 + Math.random();
    const sv = score(i, me) >= 5 ? 1000 : score(i, them) >= 5 ? 900 : v;
    if (sv > bs) { bs = sv; bi = i; }
  }
  return bi >= 0 ? bi : Math.floor((N * N) / 2);
}
