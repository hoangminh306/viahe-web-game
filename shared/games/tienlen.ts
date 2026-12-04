// Tiến lên miền Nam, 2–4 players, ranking only (no money). Card id = rank*4 + suit,
// rank 0..12 = 3,4,…,K,A,2 and suit 0..3 = ♠ ♣ ♦ ♥ (bích < chuồn < rô < cơ).
// Combos: lẻ, đôi, sám (3), tứ quý (4), sảnh (≥3 liên tiếp, không có 2), đôi thông (≥3 đôi liên tiếp, không có 2).
// Beat: same kind and length with a higher top card. Chặt heo: 3 đôi thông chặt 1 heo; tứ quý chặt heo, đôi heo, 3 đôi thông;
// 4 đôi thông chặt heo, đôi heo, 3 đôi thông, tứ quý. Passing keeps you out until the round resets.
// Each player only sees their own hand: hosts send view(s, id).
import { obj, type BaseState, type Engine } from './types.ts';

export const TURN_MS = 30000;
export type Kind = 'single' | 'pair' | 'triple' | 'quad' | 'straight' | 'dstraight';
export interface Combo { k: Kind; n: number; top: number; cards: number[] }
export interface TienLen extends BaseState {
  kind: 'tienlen';
  hands: number[][]; // hidden in views: only your own is filled, others are -1s
  counts: number[];
  turn: number;
  until: number;
  table: Combo | null; // what's on the table this round
  tableBy: number;
  passed: boolean[];
  finished: string[]; // player ids in finishing order
  log: { by: number; c: Combo | null }[]; // last plays (null = pass)
}
export const rankOf = (c: number) => c >> 2, suitOf = (c: number) => c & 3;
export const RANK_TXT = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUIT_TXT = ['♠', '♣', '♦', '♥'];

export function classify(cards: number[]): Combo | null {
  const cs = [...cards].sort((a, b) => a - b), n = cs.length, rs = cs.map(rankOf), top = cs[n - 1];
  if (!n) return null;
  const same = rs.every((r) => r === rs[0]);
  if (n === 1) return { k: 'single', n, top, cards: cs };
  if (same && n === 2) return { k: 'pair', n, top, cards: cs };
  if (same && n === 3) return { k: 'triple', n, top, cards: cs };
  if (same && n === 4) return { k: 'quad', n, top, cards: cs };
  if (rs.includes(12)) return null; // no 2 in runs
  if (n >= 3 && rs.every((r, i) => i === 0 || r === rs[i - 1] + 1)) return { k: 'straight', n, top, cards: cs };
  if (n >= 6 && n % 2 === 0) {
    let ok = true;
    for (let i = 0; i < n; i += 2) if (rs[i] !== rs[i + 1] || (i && rs[i] !== rs[i - 2] + 1)) ok = false;
    if (ok) return { k: 'dstraight', n: n / 2, top, cards: cs };
  }
  return null;
}
export function beats(c: Combo, t: Combo | null): boolean {
  if (!t) return true;
  if (c.k === t.k && c.n === t.n) return c.top > t.top;
  const heo = (t.k === 'single' || t.k === 'pair') && rankOf(t.top) === 12;
  if (c.k === 'dstraight' && c.n === 3) return heo && t.k === 'single';
  if (c.k === 'quad') return heo || (t.k === 'dstraight' && t.n === 3);
  if (c.k === 'dstraight' && c.n === 4) return heo || (t.k === 'dstraight' && t.n === 3) || t.k === 'quad';
  return false;
}

function nextTurn(s: TienLen, from: number) {
  const N = s.players.length;
  for (let k = 1; k <= N; k++) {
    const i = (from + k) % N;
    if (!s.counts[i]) continue; // finished
    if (i === s.tableBy) { // everyone else passed: round resets, the last player leads
      s.table = null; s.passed = s.passed.map(() => false); return i;
    }
    if (!s.passed[i]) return i;
  }
  return from;
}
function play(s: TienLen, p: number, c: Combo | null, now: number) {
  if (c) {
    s.hands[p] = s.hands[p].filter((x) => !c.cards.includes(x)); s.counts[p] = s.hands[p].length;
    s.table = c; s.tableBy = p;
  } else s.passed[p] = true;
  s.log = [...s.log.slice(-5), { by: p, c }];
  if (c && !s.counts[p]) {
    s.finished.push(s.players[p]);
    // first one out wins; the rest are ranked by cards left
    s.over = true; s.winner = s.players[p];
    const rest = s.players.map((id, i) => ({ id, n: s.counts[i] })).filter((x) => x.n).sort((a, b) => a.n - b.n);
    s.finished.push(...rest.map((x) => x.id));
    return;
  }
  // the player who just played is "tableBy"; when the turn comes back to them, the round resets
  if (c && s.counts[p] === 0) s.tableBy = -1;
  s.turn = nextTurn(s, p); s.until = now + TURN_MS;
}

export const tienlen: Engine<TienLen> = {
  kind: 'tienlen', title: 'Tiến lên', minPlayers: 2, maxPlayers: 4, hz: 0,
  init(players, now) {
    const ps = players.slice(0, 4), deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const hands = ps.map((_, i) => deck.slice(i * 13, i * 13 + 13).sort((a, b) => a - b));
    // the lowest card on the table goes first (3♠ with 4 players)
    let first = 0, low = 99;
    hands.forEach((h, i) => { if (h[0] < low) { low = h[0]; first = i; } });
    return { kind: 'tienlen', players: ps, over: false, winner: null, v: 0, hands, counts: hands.map((h) => h.length), turn: first, until: now + TURN_MS,
      table: null, tableBy: -1, passed: ps.map(() => false), finished: [], log: [] };
  },
  act(s, id, a, now) {
    const m = obj(a), p = s.players.indexOf(id);
    if (s.over || p < 0 || p !== s.turn) return;
    if (m.pass) { if (!s.table) return; play(s, p, null, now); s.v++; return; }
    if (!Array.isArray(m.cards) || !m.cards.length || m.cards.length > 13) return;
    const cards = [...new Set(m.cards as unknown[])].filter((x): x is number => typeof x === 'number' && s.hands[p].includes(x));
    if (cards.length !== m.cards.length) return;
    const c = classify(cards);
    if (!c || !beats(c, s.table)) return;
    play(s, p, c, now); s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    // out of time: pass, or if leading, play the smallest card
    if (s.table) play(s, s.turn, null, now); else play(s, s.turn, classify([s.hands[s.turn][0]]), now);
    s.v++;
  },
  view(s, id) {
    if (s.over) return s;
    const p = s.players.indexOf(id);
    return { ...s, hands: s.hands.map((h, i) => (i === p ? h : [])) };
  },
};

// All combos in a hand (bounded) that beat what's on the table.
export function options(hand: number[], t: Combo | null): Combo[] {
  const out: Combo[] = [], byRank = new Map<number, number[]>();
  for (const c of hand) { const r = rankOf(c); byRank.set(r, [...(byRank.get(r) ?? []), c]); }
  const push = (cards: number[]) => { const c = classify(cards); if (c && beats(c, t)) out.push(c); };
  for (const c of hand) push([c]);
  for (const g of byRank.values()) { for (let k = 2; k <= g.length; k++) push(g.slice(g.length - k)); if (g.length >= 2) push(g.slice(0, 2)); }
  const ranks = [...byRank.keys()].filter((r) => r < 12).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    const run: number[] = [], drun: number[] = [];
    for (let j = i; j < ranks.length && (j === i || ranks[j] === ranks[j - 1] + 1); j++) {
      const g = byRank.get(ranks[j])!;
      run.push(g[g.length - 1]); if (run.length >= 3) push([...run]);
      if (drun.length === (j - i) * 2 && g.length >= 2) { drun.push(g[0], g[g.length - 1]); if (drun.length >= 6) push([...drun]); }
    }
  }
  return out;
}
// NPC: lead with the lowest combo that uses the lowest card; follow with the cheapest combo that beats.
export function tlBot(s: TienLen, p: number): unknown {
  const hand = s.hands[p], opts = options(hand, s.table);
  if (!opts.length) return { pass: true };
  const cost = (c: Combo) => c.top + (c.k === 'quad' || c.k === 'dstraight' ? 200 : 0) + (rankOf(c.top) === 12 ? 80 : 0);
  if (!s.table) {
    const low = hand[0];
    const withLow = opts.filter((c) => c.cards.includes(low)).sort((a, b) => b.cards.length - a.cards.length || cost(a) - cost(b));
    return { cards: (withLow.find((c) => c.k !== 'quad') ?? withLow[0] ?? opts[0]).cards };
  }
  const c = opts.sort((a, b) => cost(a) - cost(b))[0];
  // keep the 2s and bombs unless someone is close to going out
  const danger = s.counts.some((n, i) => i !== p && n > 0 && n <= 3);
  if (cost(c) >= 80 && !danger && Math.random() < 0.7) return { pass: true };
  return { cards: c.cards };
}
