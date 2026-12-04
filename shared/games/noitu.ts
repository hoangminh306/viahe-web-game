// Nối từ: each word has two syllables and starts with the last syllable of the previous word
// ("cà phê" → "phê bình"). Others at the table can call "Sai!" within a few seconds to reject a made-up word.
import { obj, type BaseState, type Engine } from './types.ts';

export const TURN_MS = 25000, VETO_MS = 4000;
export const SEEDS = ['cà phê', 'vỉa hè', 'trà sữa', 'bánh mì', 'ghế nhựa', 'mưa rào', 'bạn bè', 'năm mới', 'hoa mai', 'phố cổ'];

export interface NoiTu extends BaseState {
  kind: 'noitu';
  alive: string[];
  turn: number; // index into alive
  words: { w: string; by: string }[];
  until: number;
  veto: { word: string; by: string; until: number; votes: string[] } | null;
  out: { id: string; why: 'time' | 'veto' }[];
}

export const norm = (w: string) => w.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const syl = (w: string) => w.split(' ');
export const lastSyl = (w: string) => syl(w)[1] ?? '';

function eliminate(s: NoiTu, id: string, why: 'time' | 'veto', now: number) {
  const i = s.alive.indexOf(id);
  if (i < 0) return;
  s.alive.splice(i, 1);
  s.out.push({ id, why });
  if (s.turn >= s.alive.length) s.turn = 0;
  else if (i < s.turn) s.turn--;
  if (s.alive.length <= 1) { s.over = true; s.winner = s.alive[0] ?? null; }
  s.until = now + TURN_MS;
}

export const noitu: Engine<NoiTu> = {
  kind: 'noitu', title: 'Nối từ', minPlayers: 2, maxPlayers: 8, hz: 0,
  init: (players, now) => ({ kind: 'noitu', players, over: false, winner: null, v: 0, alive: [...players], turn: 0,
    words: [{ w: SEEDS[Math.floor(Math.random() * SEEDS.length)], by: '' }], until: now + TURN_MS, veto: null, out: [] }),
  act(s, id, a, now) {
    if (s.over) return;
    const m = obj(a);
    if (m.veto && s.veto && id !== s.veto.by && s.alive.includes(id) && !s.veto.votes.includes(id)) {
      s.veto.votes.push(id); s.v++;
      const voters = s.alive.filter((p) => p !== s.veto!.by).length;
      if (s.veto.votes.length * 2 >= voters) { // half of the others say it's not a word
        const bad = s.veto; s.veto = null;
        s.words = s.words.filter((x) => !(x.w === bad.word && x.by === bad.by));
        eliminate(s, bad.by, 'veto', now);
      }
      return;
    }
    if (typeof m.word !== 'string' || s.veto || s.alive[s.turn] !== id) return;
    const w = norm(m.word).slice(0, 30);
    const prev = s.words[s.words.length - 1].w;
    if (!/^\p{L}+ \p{L}+$/u.test(w) || syl(w)[0] !== lastSyl(prev) || s.words.some((x) => x.w === w)) return;
    s.words.push({ w, by: id });
    s.veto = { word: w, by: id, until: now + VETO_MS, votes: [] };
    s.v++;
  },
  tick(s, now) {
    if (s.over) return;
    if (s.veto) {
      if (now >= s.veto.until) { s.veto = null; s.turn = (s.turn + 1) % s.alive.length; s.until = now + TURN_MS; s.v++; }
      return;
    }
    if (now >= s.until) { eliminate(s, s.alive[s.turn], 'time', now); s.v++; }
  },
};
