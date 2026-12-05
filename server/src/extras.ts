// Things a café keeps between visits: the notes wall, table bookings and the cat's mood.
// Kept per room code in memory and written to a small JSON file now and then, so they survive
// an empty room (and a restart, while the host keeps its disk). Old rooms are forgotten after 14 days.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Note, Booking, CatState } from '../../shared/protocol.ts';

export interface Keep { notes: Note[]; bookings: Booking[]; cat: CatState; touched: number }
const FILE = process.env.VIAHE_DATA ?? './data/cafe.json';
const DAY = 86400_000;
const store = new Map<string, Keep>();
try {
  const raw = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Keep>;
  for (const [k, v] of Object.entries(raw)) store.set(k, v);
} catch { /* first run */ }
let dirty = false;
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of store) {
    if (now - v.touched > 14 * DAY) { store.delete(k); dirty = true; continue; }
    // bookings an hour past their time are done
    const before = v.bookings.length; v.bookings = v.bookings.filter((b) => b.at > now - 3600_000); if (v.bookings.length !== before) dirty = true;
  }
  if (!dirty) return;
  dirty = false;
  try { mkdirSync(dirname(FILE), { recursive: true }); writeFileSync(FILE, JSON.stringify(Object.fromEntries(store))); } catch { /* read-only disk: memory only */ }
}, 30_000).unref();

export function keepOf(code: string): Keep {
  let k = store.get(code);
  if (!k) { k = { notes: [], bookings: [], cat: newCat(), touched: Date.now() }; store.set(code, k); }
  k.touched = Date.now();
  return k;
}
export { newCat, catTick, catNeed, catAct } from '../../shared/cat.ts';
import { newCat } from '../../shared/cat.ts';
export const markDirty = () => { dirty = true; };
