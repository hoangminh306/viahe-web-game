// The café cat's needs, shared by the server (rooms) and the client (playing alone).
import type { CatState } from './protocol.ts';

export const newCat = (): CatState => ({ hunger: 40, love: 50, energy: 70, fav: '', favN: 0, fedAt: 0 });

// the cat gets hungry, lonely and sleepy over time (called once a minute per active room)
export function catTick(c: CatState, mins = 1) {
  c.hunger = Math.min(100, c.hunger + 1.2 * mins);
  c.love = Math.max(0, c.love - 0.8 * mins);
  c.energy = Math.min(100, c.energy + (c.energy < 30 ? 2 : 0.3) * mins);
}
// what the cat wants most right now
export function catNeed(c: CatState): 'food' | 'pet' | 'play' | 'sleep' | '' {
  if (c.hunger > 70) return 'food';
  if (c.energy < 25) return 'sleep';
  if (c.love < 35) return 'pet';
  if (c.energy > 80 && c.hunger < 50) return 'play';
  return '';
}
export function catAct(c: CatState, act: string, who: string): string {
  const need = catNeed(c);
  if (act === 'feed') {
    if (c.hunger < 20) return 'no';
    c.hunger = Math.max(0, c.hunger - 55); c.fedAt = Date.now();
  } else if (act === 'pet') {
    if (need === 'sleep') return 'sleepy';
    c.love = Math.min(100, c.love + 25);
  } else if (act === 'play') {
    if (c.energy < 30) return 'sleepy';
    c.energy = Math.max(0, c.energy - 35); c.love = Math.min(100, c.love + 15); c.hunger = Math.min(100, c.hunger + 8);
  } else return 'no';
  // whoever looks after the cat most becomes its favourite
  if (who === c.fav) c.favN++; else if (c.favN <= 0) { c.fav = who; c.favN = 1; } else c.favN--;
  return need && (act === 'feed' ? need === 'food' : act === 'pet' ? need === 'pet' : need === 'play') ? 'happy' : 'ok';
}
