// Bầu cua cá cọp (Tết): bet play-coins on 6 faces, the house shakes 3 dice. No real money, ever.
import { obj, type BaseState, type Engine } from './types.ts';

export const FACES = ['Nai', 'Bầu', 'Gà', 'Cá', 'Cua', 'Tôm'] as const;
export const CHIPS = [5, 10, 20] as const;
export const BET_MS = 12000, ROLL_MS = 2600, SHOW_MS = 4500, START_COINS = 100;

export interface BauCua extends BaseState {
  kind: 'baucua';
  phase: 'bet' | 'roll' | 'show';
  until: number;
  round: number;
  coins: Record<string, number>;
  bets: Record<string, number[]>;
  ready: string[];
  dice: number[] | null;
  delta: Record<string, number>;
  quiet: number; // rounds in a row with no bets
}

const blankBets = (ps: string[]) => Object.fromEntries(ps.map((p) => [p, [0, 0, 0, 0, 0, 0]]));

export const baucua: Engine<BauCua> = {
  kind: 'baucua', title: 'Bầu cua', minPlayers: 1, maxPlayers: 8, hz: 0,
  init: (players, now) => ({ kind: 'baucua', players, over: false, winner: null, v: 0, phase: 'bet', until: now + BET_MS, round: 1,
    coins: Object.fromEntries(players.map((p) => [p, START_COINS])), bets: blankBets(players), ready: [], dice: null, delta: {}, quiet: 0 }),
  act(s, id, a, now) {
    const m = obj(a);
    if (s.over || s.phase !== 'bet' || !s.players.includes(id)) return;
    if (typeof m.face === 'number' && Number.isInteger(m.face) && m.face >= 0 && m.face < 6) {
      const amt = CHIPS.includes(m.amt as 5) ? (m.amt as number) : 5;
      if (s.coins[id] < amt) return;
      s.coins[id] -= amt; s.bets[id][m.face] += amt; s.v++;
    } else if (m.clear) {
      s.coins[id] += s.bets[id].reduce((x, y) => x + y, 0); s.bets[id] = [0, 0, 0, 0, 0, 0]; s.v++;
    } else if (m.ready && !s.ready.includes(id)) {
      s.ready.push(id); s.v++;
      if (s.ready.length === s.players.length) s.until = now; // everyone done: shake now
    }
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    if (s.phase === 'bet') {
      s.phase = 'roll'; s.until = now + ROLL_MS;
      s.dice = [0, 0, 0].map(() => Math.floor(Math.random() * 6));
    } else if (s.phase === 'roll') {
      s.phase = 'show'; s.until = now + SHOW_MS;
      let any = false;
      for (const p of s.players) {
        let d = 0;
        s.bets[p].forEach((stake, f) => {
          if (!stake) return;
          any = true;
          const hits = s.dice!.filter((x) => x === f).length;
          if (hits) { s.coins[p] += stake + stake * hits; d += stake * hits; } else d -= stake;
        });
        s.delta[p] = d;
      }
      s.quiet = any ? 0 : s.quiet + 1;
    } else {
      if (s.quiet >= 1) {
        s.over = true;
        s.winner = [...s.players].sort((a, b) => s.coins[b] - s.coins[a])[0] ?? null;
      } else {
        s.round++; s.phase = 'bet'; s.until = now + BET_MS; s.bets = blankBets(s.players); s.ready = []; s.dice = null; s.delta = {};
        for (const p of s.players) if (s.coins[p] < 5) s.coins[p] += 50; // lì xì lộc to keep playing
      }
    }
    s.v++;
  },
};
