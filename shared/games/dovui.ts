// Đố vui Việt Nam: 8 multiple-choice questions, 15 s each. Correct = 100 points + up to 50 for speed.
// The right answer stays off the broadcast state until the reveal.
import { obj, type BaseState, type Engine } from './types.ts';
import { QUESTIONS } from './dovui-questions.ts';

export const ASK_MS = 15000, REVEAL_MS = 4000, ROUNDS = 8;

export interface DoVui extends BaseState {
  kind: 'dovui';
  phase: 'ask' | 'reveal';
  round: number;
  q: string; opts: string[];
  until: number;
  picks: Record<string, number>; // only who picked what after the reveal; before it, -1 means "answered"
  answer: number | null; // shown at reveal
  score: Record<string, number>;
  gained: Record<string, number>;
}
const secret = new WeakMap<DoVui, { order: number[]; answer: number; picks: Record<string, { i: number; at: number }> ; askedAt: number }>();

function ask(s: DoVui, now: number) {
  const sec = secret.get(s)!;
  const item = QUESTIONS[sec.order[s.round - 1]];
  // shuffle the options so the first one isn't always right
  const idx = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  s.q = item.q; s.opts = idx.map((i) => item.o[i]); sec.answer = idx.indexOf(0);
  s.phase = 'ask'; s.until = now + ASK_MS; s.answer = null; s.picks = {}; s.gained = {};
  sec.picks = {}; sec.askedAt = now;
}
function reveal(s: DoVui, now: number) {
  const sec = secret.get(s)!;
  s.phase = 'reveal'; s.until = now + REVEAL_MS; s.answer = sec.answer;
  for (const p of s.players) {
    const pk = sec.picks[p];
    if (!pk) continue;
    s.picks[p] = pk.i;
    if (pk.i === sec.answer) {
      const g = 100 + Math.round(50 * Math.max(0, 1 - (pk.at - sec.askedAt) / ASK_MS));
      s.score[p] += g; s.gained[p] = g;
    }
  }
}

export const dovui: Engine<DoVui> = {
  kind: 'dovui', title: 'Đố vui', minPlayers: 1, maxPlayers: 8, hz: 0,
  init(players, now) {
    const order = QUESTIONS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, ROUNDS);
    const s: DoVui = { kind: 'dovui', players, over: false, winner: null, v: 0, phase: 'ask', round: 1, q: '', opts: [], until: 0, picks: {}, answer: null,
      score: Object.fromEntries(players.map((p) => [p, 0])), gained: {} };
    secret.set(s, { order, answer: 0, picks: {}, askedAt: now });
    ask(s, now);
    return s;
  },
  act(s, id, a, now) {
    const m = obj(a), sec = secret.get(s);
    if (!sec || s.over || s.phase !== 'ask' || !s.players.includes(id) || sec.picks[id]) return;
    if (typeof m.pick !== 'number' || !Number.isInteger(m.pick) || m.pick < 0 || m.pick > 3) return;
    sec.picks[id] = { i: m.pick, at: now };
    s.picks[id] = -1; // answered, choice still hidden
    if (Object.keys(sec.picks).length === s.players.length) reveal(s, now);
    s.v++;
  },
  tick(s, now) {
    if (s.over || now < s.until) return;
    if (s.phase === 'ask') reveal(s, now);
    else if (s.round >= ROUNDS) { s.over = true; s.winner = [...s.players].sort((a, b) => s.score[b] - s.score[a])[0] ?? null; }
    else { s.round++; ask(s, now); }
    s.v++;
  },
};
// for NPC players offline
export const peekAnswer = (s: DoVui) => secret.get(s)?.answer ?? 0;
