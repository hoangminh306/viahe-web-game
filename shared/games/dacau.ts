// Đá cầu: the shuttlecock flies to one player at a time; tap "Đá!" as it comes down (a timing window
// around its landing) to kick it on to someone else. Drop it and you lose a heart; last one standing wins.
// Alone, you keep it up yourself (tâng cầu) and chase a high score.
import { obj, type BaseState, type Engine } from './types.ts';

export const LIVES = 3;
export const EARLY = 450, LATE = 300, PERFECT = 120; // ms around the landing
export const flightMs = (rally: number) => Math.max(850, 1700 - rally * 45);
export interface DaCau extends BaseState {
  kind: 'dacau';
  to: string; // who the shuttle is coming to
  from: string;
  sentAt: number; land: number; // host clock
  lives: Record<string, number>;
  score: Record<string, number>;
  rally: number; best: number;
  line: string; lineAt: number;
  kickAt: Record<string, number>; // for the kick animation
  dropAt: number; // shuttle on the ground until the next serve
}
const alive = (s: DaCau) => s.players.filter((p) => s.lives[p] > 0);
function serve(s: DaCau, to: string, now: number) {
  s.from = to; s.to = to; s.rally = 0; s.sentAt = now; s.land = now + 1900; s.dropAt = 0;
}
function next(s: DaCau, id: string) {
  const a = alive(s);
  if (a.length <= 1) return id;
  const others = a.filter((p) => p !== id);
  return others[Math.floor(Math.random() * others.length)];
}
export const dacau: Engine<DaCau> = {
  kind: 'dacau', title: 'Đá cầu', minPlayers: 1, maxPlayers: 6, hz: 0,
  init(players, now) {
    const s: DaCau = { kind: 'dacau', players, over: false, winner: null, v: 0, to: players[0], from: players[0], sentAt: now, land: now, lives: Object.fromEntries(players.map((p) => [p, LIVES])), score: Object.fromEntries(players.map((p) => [p, 0])), rally: 0, best: 0, line: 'Ra vỉa hè đá cầu nè! Cầu rớt xuống thì bấm Đá cho đúng lúc nha!', lineAt: now, kickAt: {}, dropAt: 0 };
    serve(s, players[0], now + 1500);
    return s;
  },
  act(s, id, a, now) {
    const m = obj(a);
    if (m.quit && s.players.includes(id) && !s.over) {
      s.lives[id] = 0;
      if (s.to === id) serve(s, next(s, id), now + 800);
      const left = alive(s);
      if (s.players.length > 1 ? left.length <= 1 : !left.length) { s.over = true; s.winner = s.players.length > 1 ? left[0] ?? null : null; }
      s.v++; return;
    }
    if (s.over || !m.kick || s.to !== id || s.dropAt || s.lives[id] <= 0) return;
    const d = now - s.land;
    if (d < -EARLY) { // swung too early: the shuttle falls past
      s.lives[id]--; s.line = `Đá hụt rồi! ${'❤'.repeat(Math.max(0, s.lives[id]))}`; s.lineAt = now; s.dropAt = now; s.kickAt[id] = now; s.v++; return;
    }
    if (d > LATE) return; // the tick already counted it as dropped
    const perfect = Math.abs(d) < PERFECT;
    s.score[id] += perfect ? 2 : 1;
    s.rally++; s.best = Math.max(s.best, s.rally);
    s.kickAt[id] = now;
    s.line = perfect ? `Đẹp! ${pickOne(['Đá má trong chuẩn bài!', 'Ngọt như mía lùi!', 'Cú đá thần sầu!'])}` : pickOne(['Đỡ được!', 'Ổn áp!', 'Qua nè!', 'Tâng lên!']);
    s.lineAt = now;
    s.from = id; s.to = next(s, id); s.sentAt = now; s.land = now + flightMs(s.rally);
    s.v++;
  },
  tick(s, now) {
    if (s.over) return;
    if (s.dropAt) {
      if (now - s.dropAt < 1400) return;
      const left = alive(s);
      if (s.players.length > 1 ? left.length <= 1 : !left.length) { s.over = true; s.winner = s.players.length > 1 ? left[0] ?? null : null; s.line = s.winner ? 'Hết cầu rồi! Người trụ lại cuối cùng thắng!' : `Hết lượt! Chuỗi dài nhất: ${s.best} cú.`; s.v++; return; }
      const who = s.lives[s.to] > 0 ? s.to : left[0];
      serve(s, who, now); s.line = 'Giao cầu lại nè!'; s.lineAt = now; s.v++;
      return;
    }
    if (now - s.land > LATE) {
      s.lives[s.to]--; s.dropAt = now; s.line = `Rớt cầu rồi! ${s.rally ? `Chuỗi ${s.rally} cú.` : ''}`; s.lineAt = now; s.v++;
    }
  },
};
function pickOne<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }
