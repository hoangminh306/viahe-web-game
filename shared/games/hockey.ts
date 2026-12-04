// Air hockey on a portrait table. Player 0 defends the bottom goal, player 1 the top.
// Clients send their mallet position in table coordinates; the server moves the puck.
import { obj, type BaseState, type Engine } from './types.ts';

export const TW = 300, TH = 480, GOAL = 110, MR = 22, PR = 14, TO_WIN = 5, GAME_MS = 150000;
const MAXV = 900;

export interface Hockey extends BaseState {
  kind: 'hockey';
  puck: { x: number; y: number; vx: number; vy: number };
  mal: { x: number; y: number; px: number; py: number; vx: number; vy: number }[];
  score: [number, number];
  pauseUntil: number;
  endAt: number;
  scoredBy: number; // -1 none
  stillFor: number; // seconds the puck has barely moved
}

const reset = (s: Hockey, toward: 0 | 1, now: number) => {
  s.puck = { x: TW / 2, y: TH / 2 + (toward === 0 ? 40 : -40), vx: 0, vy: 0 };
  s.pauseUntil = now + 1200;
};

export const hockey: Engine<Hockey> = {
  kind: 'hockey', title: 'Air hockey', minPlayers: 2, maxPlayers: 2, hz: 30,
  init(players, now) {
    const s: Hockey = { kind: 'hockey', players: players.slice(0, 2), over: false, winner: null, v: 0,
      puck: { x: TW / 2, y: TH / 2 + 40, vx: 0, vy: 0 },
      mal: [{ x: TW / 2, y: TH - 60, px: TW / 2, py: TH - 60, vx: 0, vy: 0 }, { x: TW / 2, y: 60, px: TW / 2, py: 60, vx: 0, vy: 0 }],
      score: [0, 0], pauseUntil: now + 2500, endAt: now + GAME_MS, scoredBy: -1, stillFor: 0 };
    return s;
  },
  act(s, id, a) {
    const i = s.players.indexOf(id), m = obj(a);
    if (i < 0 || s.over) return;
    if (m.quit) { s.over = true; s.winner = s.players[1 - i]; s.v++; return; }
    if (typeof m.x !== 'number' || typeof m.y !== 'number' || !isFinite(m.x) || !isFinite(m.y)) return;
    const k = s.mal[i];
    k.x = Math.max(MR, Math.min(TW - MR, m.x));
    k.y = i === 0 ? Math.max(TH / 2 + MR, Math.min(TH - MR, m.y)) : Math.max(MR, Math.min(TH / 2 - MR, m.y));
  },
  tick(s, now, dt) {
    if (s.over || dt <= 0) return;
    s.v++;
    for (const k of s.mal) { k.vx = (k.x - k.px) / dt; k.vy = (k.y - k.py) / dt; k.px = k.x; k.py = k.y; }
    if (now >= s.endAt) { s.over = true; s.winner = s.score[0] === s.score[1] ? null : s.players[s.score[0] > s.score[1] ? 0 : 1]; return; }
    if (now < s.pauseUntil) return;
    const p = s.puck;
    // sub-steps keep fast hits from tunnelling
    const steps = 4, h = dt / steps;
    for (let n = 0; n < steps; n++) {
      p.x += p.vx * h; p.y += p.vy * h;
      if (p.x < PR) { p.x = PR; p.vx = Math.abs(p.vx) * 0.9; }
      if (p.x > TW - PR) { p.x = TW - PR; p.vx = -Math.abs(p.vx) * 0.9; }
      const inGoal = Math.abs(p.x - TW / 2) < GOAL / 2;
      if (p.y < PR && !inGoal) { p.y = PR; p.vy = Math.abs(p.vy) * 0.9; }
      if (p.y > TH - PR && !inGoal) { p.y = TH - PR; p.vy = -Math.abs(p.vy) * 0.9; }
      if (p.y < -PR || p.y > TH + PR) {
        const scorer = p.y < 0 ? 0 : 1;
        s.score[scorer]++; s.scoredBy = scorer;
        if (s.score[scorer] >= TO_WIN) { s.over = true; s.winner = s.players[scorer]; return; }
        reset(s, scorer === 0 ? 1 : 0, now);
        return;
      }
      for (const k of s.mal) {
        const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < MR + PR) {
          const nx = dx / d, ny = dy / d;
          p.x = k.x + nx * (MR + PR); p.y = k.y + ny * (MR + PR);
          const rvx = p.vx - k.vx, rvy = p.vy - k.vy, vn = rvx * nx + rvy * ny;
          if (vn < 0) { p.vx -= 1.9 * vn * nx; p.vy -= 1.9 * vn * ny; }
          p.vx += k.vx * 0.25; p.vy += k.vy * 0.25;
        }
      }
    }
    p.vx *= Math.pow(0.6, dt); p.vy *= Math.pow(0.6, dt);
    // A puck stuck in a corner (or pinned under a mallet) gets a nudge back toward the middle.
    s.stillFor = Math.hypot(p.vx, p.vy) < 25 ? s.stillFor + dt : 0;
    if (s.stillFor > 2.5) {
      s.stillFor = 0;
      const dx = TW / 2 - p.x, dy = TH / 2 - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * 260 + (Math.random() - 0.5) * 80; p.vy = (dy / d) * 260;
      for (const k of s.mal) { const kd = Math.hypot(p.x - k.x, p.y - k.y); if (kd < MR + PR + 6) { p.x += (dx / d) * 8; p.y += (dy / d) * 8; } }
    }
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > MAXV) { p.vx *= MAXV / sp; p.vy *= MAXV / sp; }
  },
};
