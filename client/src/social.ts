// Room life: an action sheet for tapping people/tables/the cat, the notes wall, and table bookings.
import { NOTE_COLORS, type Note, type Booking, type CatState } from '../../shared/protocol';
const $ = (id: string) => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const replay = (id: string) => { const ov = $(id); ov.classList.remove('on'); void ov.offsetWidth; ov.classList.add('on'); };

// ---------- a small sheet of choices
export interface Act { label: string; sub?: string; icon?: string; off?: boolean; go: () => void }
export function actions(title: string, sub: string, items: Act[]) {
  $('acttitle').textContent = title; $('actsub').textContent = sub;
  const box = $('actlist'); box.textContent = '';
  for (const it of items) {
    const b = el('button', 'actbtn'); b.type = 'button'; b.disabled = !!it.off;
    b.append(el('span', 'ai', it.icon ?? '•'), el('b', '', it.label));
    if (it.sub) b.appendChild(el('small', '', it.sub));
    b.onclick = () => { $('actov').classList.remove('on'); it.go(); };
    box.appendChild(b);
  }
  replay('actov');
}

// ---------- notes wall
let notes: Note[] = [];
export const noteCount = () => notes.length;
export function setNotes(list: Note[]) { notes = list; if ($('notesov').classList.contains('on')) renderNotes(); }
let notesApi: { add: (text: string, color: string) => void; del: (id: string) => void; mine: (n: Note) => boolean; canDel: (n: Note) => boolean };
export function initNotes(api: typeof notesApi) {
  notesApi = api;
  const f = $('notef') as HTMLFormElement, inp = $('notein') as HTMLInputElement, sw = $('notesw');
  let color = NOTE_COLORS[0];
  for (const c of NOTE_COLORS) {
    const b = el('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', 'Màu giấy');
    b.setAttribute('aria-pressed', String(c === color));
    b.onclick = () => { color = c; sw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); };
    sw.appendChild(b);
  }
  f.addEventListener('submit', (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; api.add(t, color); inp.value = ''; });
}
export function openNotes() { renderNotes(); replay('notesov'); }
function renderNotes() {
  const wall = $('notewall'); wall.textContent = '';
  if (!notes.length) wall.appendChild(el('p', 'small', 'Chưa có ai để lại lời nhắn. Dán tờ đầu tiên đi!'));
  [...notes].reverse().forEach((n, i) => {
    const card = el('div', 'note'); card.style.background = n.color; card.style.setProperty('--r', `${((i * 37) % 7) - 3}deg`);
    card.append(el('p', '', n.text), el('small', '', `— ${n.n}, ${new Date(n.at).toLocaleDateString('vi-VN')}`));
    if (notesApi.canDel(n)) { const x = el('button', 'nx', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Gỡ lời nhắn'); x.onclick = () => notesApi.del(n.id); card.appendChild(x); }
    wall.appendChild(card);
  });
}

// ---------- bookings
let bookings: Booking[] = [];
export const bookingsNow = () => bookings;
export function setBookings(list: Booking[]) { bookings = list; if ($('bookov').classList.contains('on')) renderBookings(); }
let bookApi: { book: (table: number, at: number, note: string) => void; del: (id: string) => void; canDel: (b: Booking) => boolean };
export function initBookings(api: typeof bookApi) {
  bookApi = api;
  const f = $('bookf') as HTMLFormElement;
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const table = Number(($('booktbl') as HTMLSelectElement).value), when = ($('booktime') as HTMLInputElement).value, note = ($('booknote') as HTMLInputElement).value;
    const at = new Date(when).getTime();
    if (!when || isNaN(at)) return;
    api.book(table, at, note);
  });
}
export function openBookings(table?: number) {
  if (table !== undefined) ($('booktbl') as HTMLSelectElement).value = String(table);
  const t = new Date(Date.now() + 3600_000); t.setMinutes(0, 0, 0);
  const pad = (x: number) => String(x).padStart(2, '0');
  const inp = $('booktime') as HTMLInputElement;
  const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  inp.min = local(new Date()); inp.max = local(new Date(Date.now() + 7 * 86400_000));
  if (!inp.value) inp.value = local(t);
  renderBookings(); replay('bookov');
}
const when = (at: number) => new Date(at).toLocaleString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function renderBookings() {
  const box = $('booklist'); box.textContent = '';
  if (!bookings.length) { box.appendChild(el('p', 'small', 'Chưa có bàn nào được đặt.')); return; }
  for (const b of bookings) {
    const row = el('div', 'irow book');
    row.append(el('b', '', `Bàn ${b.table + 1} · ${when(b.at)}`), el('small', '', `${b.n}${b.note ? ` · ${b.note}` : ''}`));
    if (bookApi.canDel(b)) { const x = el('button', 'pkick', 'Hủy'); x.type = 'button'; x.onclick = () => bookApi.del(b.id); row.appendChild(x); }
    box.appendChild(row);
  }
}
// bookings for a table that start within the next hour, or started less than an hour ago
export function heldNow(table: number, now = Date.now()) { return bookings.find((b) => b.table === table && b.at - now < 3600_000 && now - b.at < 3600_000) ?? null; }

// ---------- the cat's needs (shared per room online; local offline)
export let catState: CatState = { hunger: 40, love: 50, energy: 70, fav: '', favN: 0, fedAt: 0 };
export function setCat(c: CatState) { catState = c; }
export function catNeedNow(): 'food' | 'pet' | 'play' | 'sleep' | '' {
  const c = catState;
  if (c.hunger > 70) return 'food';
  if (c.energy < 25) return 'sleep';
  if (c.love < 35) return 'pet';
  if (c.energy > 80 && c.hunger < 50) return 'play';
  return '';
}
