// Bầu cua cá cọp (Tết). Whoever starts the game is nhà cái: they shake the bowl, everyone else bets
// play-coins on 6 faces, then the dealer lifts the bowl. No real money, ever.
import { obj, type BaseState, type Engine } from './types.ts';

export const FACES = ['Nai', 'Bầu', 'Gà', 'Cá', 'Cua', 'Tôm'] as const;
export const CHIPS = [5, 10, 20] as const;
export const SHAKE_WAIT_MS = 20000, SHAKING_MS = 2200, BET_MS = 15000, SHOW_MS = 4500;
export const START_COINS = 100, DEALER_COINS = 300;

export interface BauCua extends BaseState {
  kind: 'baucua';
  dealer: string;
  phase: 'shake' | 'shaking' | 'bet' | 'show';
  until: number;
  round: number;
  coins: Record<string, number>;
  bets: Record<string, number[]>;
  ready: string[];
  dice: number[] | null; // only filled when the bowl is lifted
  delta: Record<string, number>;
  quiet: number;
}

// The dice under the bowl are kept off the broadcast state so nobody can peek.
const hidden = new WeakMap<BauCua, number[]>();
const blankBets = (ps: string[]) => Object.fromEntries(ps.map((p) => [p, [0, 0, 0, 0, 0, 0]]));
export const bettors = (s: BauCua) => s.players.filter((p) => p !== s.dealer);

function shake(s: BauCua, now: number) {
  hidden.set(s, [0, 0, 0].map(() => Math.floor(Math.random() * 6)));
  s.phase = 'shaking'; s.until = now + SHAKING_MS; s.dice = null; s.delta = {};
}
function open(s: BauCua, now: number) {
  const dice = hidden.get(s) ?? [0, 0, 0];
  s.dice = dice; s.phase = 'show'; s.until = now + SHOW_MS;
  let any = false;
  for (const p of bettors(s)) {
    let d = 0;
    s.bets[p].forEach((stake, f) => {
      if (!stake) return;
      any = true;
      const hits = dice.filter((x) => x === f).length;
      if (hits) { s.coins[p] += stake + stake * hits; s.coins[s.dealer] -= stake * hits; d += stake * hits; }
      else { s.coins[s.dealer] += stake; d -= stake; }
    });
    s.delta[p] = d;
  }
  s.delta[s.dealer] = -bettors(s).reduce((n, p) => n + (s.delta[p] ?? 0), 0);
  s.quiet = any ? 0 : s.quiet + 1;
}

export const baucua: Engine<BauCua> = {
  kind: 'baucua', title: 'Bầu cua', minPlayers: 2, maxPlayers: 8, hz: 0,
  init: (players, now) => ({ kind: 'baucua', players, dealer: players[0], over: false, winner: null, v: 0, phase: 'shake', until: now + SHAKE_WAIT_MS, round: 1,
    coins: Object.fromEntries(players.map((p, i) => [p, i === 0 ? DEALER_COINS : START_COINS])), bets: blankBets(players), ready: [], dice: null, delta: {}, quiet: 0 }),
  act(s, id, a, now) {
    const m = obj(a);
    if (s.over || !s.players.includes(id)) return;
    if (id === s.dealer) {
      if (m.shake && s.phase === 'shake') { shake(s, now); s.v++; }
      else if (m.open && s.phase === 'bet') { open(s, now); s.v++; }
      return;
    }
    if (s.phase !== 'bet') return;
    if (typeof m.face === 'number' && Number.isInteger(m.face) && m.face >= 0 && m.face < 6) {
      const amt = CHIPS.includes(m.amt as 5) ? (m.amt as number) : 5;
      if (s.coins[id] < amt) return;
      s.coins[id] -= amt; s.bets[id][m.face] += amt; s.v++;
    } else if (m.clear) {
      s.coins[id] += s.bets[id].reduce((x, y) => x + y, 0); s.bets[id] = [0, 0, 0, 0, 0, 0]; s.v++;
    } else if (m.ready && !s.ready.includes(id)) { s.ready.push(id); s.v++; }
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    if (s.phase === 'shake') shake(s, now); // the dealer dozed off: shake for them
    else if (s.phase === 'shaking') { s.phase = 'bet'; s.until = now + BET_MS; }
    else if (s.phase === 'bet') open(s, now);
    else {
      if (s.quiet >= 1) {
        s.over = true;
        s.winner = [...s.players].sort((a, b) => s.coins[b] - s.coins[a])[0] ?? null;
      } else {
        s.round++; s.phase = 'shake'; s.until = now + SHAKE_WAIT_MS; s.bets = blankBets(s.players); s.ready = []; s.dice = null; s.delta = {};
        for (const p of bettors(s)) if (s.coins[p] < 5) s.coins[p] += 50; // lì xì lộc to keep playing
      }
    }
    s.v++;
  },
};
