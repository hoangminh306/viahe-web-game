// "Trưa nay ăn gì?": a food box you open like a game crate — a reel of dishes races past and slows down
// on one (rarer dishes show up less). Everyone in the room watches the same reel (same seed). Plus a quick
// room poll ("Bình chọn nhanh") for when the box can't settle it.
import type { Poll } from '../../shared/protocol';
import { bell } from './games/sound';

type Tier = 0 | 1 | 2 | 3; // bình dân, ngon, đặc sản, huyền thoại
interface Dish { n: string; e: string; tier: Tier; meal: string; kind: 'nuoc' | 'kho' | 'com' | 'vat' }
// meal: s sáng, t trưa, c chiều/tối (any combination)
export const DISHES: Dish[] = [
  { n: 'Phở bò', e: '🍜', tier: 1, meal: 'stc', kind: 'nuoc' }, { n: 'Bún bò Huế', e: '🍜', tier: 1, meal: 'stc', kind: 'nuoc' },
  { n: 'Hủ tiếu Nam Vang', e: '🍜', tier: 1, meal: 'stc', kind: 'nuoc' }, { n: 'Bánh canh cua', e: '🦀', tier: 2, meal: 'tc', kind: 'nuoc' },
  { n: 'Bún riêu', e: '🍅', tier: 0, meal: 'st', kind: 'nuoc' }, { n: 'Bún mắm', e: '🐟', tier: 2, meal: 'tc', kind: 'nuoc' },
  { n: 'Mì Quảng', e: '🍜', tier: 1, meal: 'st', kind: 'nuoc' }, { n: 'Cao lầu', e: '🍜', tier: 2, meal: 'tc', kind: 'kho' },
  { n: 'Bún chả', e: '🥢', tier: 1, meal: 't', kind: 'kho' }, { n: 'Bún thịt nướng', e: '🥗', tier: 0, meal: 'tc', kind: 'kho' },
  { n: 'Bún đậu mắm tôm', e: '🧈', tier: 1, meal: 'tc', kind: 'kho' }, { n: 'Bún mọc', e: '🍥', tier: 0, meal: 'st', kind: 'nuoc' },
  { n: 'Cơm tấm sườn bì chả', e: '🍚', tier: 0, meal: 'stc', kind: 'com' }, { n: 'Cơm gà xối mỡ', e: '🍗', tier: 0, meal: 'tc', kind: 'com' },
  { n: 'Cơm chiên dương châu', e: '🍳', tier: 0, meal: 'tc', kind: 'com' }, { n: 'Cơm văn phòng', e: '🍱', tier: 0, meal: 't', kind: 'com' },
  { n: 'Cơm niêu cá kho tộ', e: '🐟', tier: 2, meal: 'tc', kind: 'com' }, { n: 'Cơm gà Hội An', e: '🐔', tier: 2, meal: 'tc', kind: 'com' },
  { n: 'Bánh mì thịt', e: '🥖', tier: 0, meal: 'stc', kind: 'kho' }, { n: 'Bánh mì chảo', e: '🍳', tier: 0, meal: 's', kind: 'kho' },
  { n: 'Xôi mặn', e: '🍙', tier: 0, meal: 's', kind: 'kho' }, { n: 'Bánh cuốn', e: '🥟', tier: 1, meal: 's', kind: 'kho' },
  { n: 'Cháo lòng', e: '🥣', tier: 0, meal: 'sc', kind: 'nuoc' }, { n: 'Bánh xèo', e: '🥞', tier: 1, meal: 'tc', kind: 'kho' },
  { n: 'Bánh khọt', e: '🥞', tier: 1, meal: 'tc', kind: 'vat' }, { n: 'Gỏi cuốn', e: '🌯', tier: 0, meal: 'tc', kind: 'vat' },
  { n: 'Bò lá lốt', e: '🌿', tier: 1, meal: 'c', kind: 'kho' }, { n: 'Lẩu thái', e: '🍲', tier: 2, meal: 'c', kind: 'nuoc' },
  { n: 'Lẩu mắm', e: '🍲', tier: 2, meal: 'c', kind: 'nuoc' }, { n: 'Lẩu dê', e: '🍲', tier: 2, meal: 'c', kind: 'nuoc' },
  { n: 'Ốc len xào dừa', e: '🐚', tier: 1, meal: 'c', kind: 'vat' }, { n: 'Hải sản nướng', e: '🦐', tier: 3, meal: 'c', kind: 'kho' },
  { n: 'Bò bít tết vỉa hè', e: '🥩', tier: 1, meal: 'c', kind: 'kho' }, { n: 'Gà nướng mật ong', e: '🍗', tier: 1, meal: 'c', kind: 'kho' },
  { n: 'Vịt quay', e: '🦆', tier: 2, meal: 'tc', kind: 'kho' }, { n: 'Bánh tráng trộn', e: '🥡', tier: 0, meal: 'c', kind: 'vat' },
  { n: 'Bánh tráng nướng', e: '🍕', tier: 0, meal: 'c', kind: 'vat' }, { n: 'Bột chiên', e: '🍳', tier: 0, meal: 'c', kind: 'vat' },
  { n: 'Phá lấu', e: '🍢', tier: 1, meal: 'c', kind: 'vat' }, { n: 'Chè thập cẩm', e: '🍧', tier: 0, meal: 'tc', kind: 'vat' },
  { n: 'Bún cá Châu Đốc', e: '🐟', tier: 2, meal: 'st', kind: 'nuoc' }, { n: 'Hủ tiếu Mỹ Tho', e: '🍜', tier: 2, meal: 'st', kind: 'nuoc' },
  { n: 'Bún chả cá Đà Nẵng', e: '🐟', tier: 2, meal: 'st', kind: 'nuoc' }, { n: 'Bánh đa cua Hải Phòng', e: '🦀', tier: 2, meal: 'st', kind: 'nuoc' },
  { n: 'Phở cuốn', e: '🌯', tier: 2, meal: 'tc', kind: 'vat' }, { n: 'Cá kho làng Vũ Đại', e: '🐟', tier: 3, meal: 'tc', kind: 'com' },
  { n: 'Lẩu cá kèo', e: '🍲', tier: 3, meal: 'c', kind: 'nuoc' }, { n: 'Cua rang me', e: '🦀', tier: 3, meal: 'c', kind: 'kho' },
  { n: 'Mì cay 7 cấp độ', e: '🌶️', tier: 1, meal: 'tc', kind: 'nuoc' }, { n: 'Cơm chay', e: '🥦', tier: 0, meal: 'stc', kind: 'com' },
];
const TIER = [{ name: 'Bình dân', c: '#4B8BD9' }, { name: 'Ngon', c: '#8B5CF6' }, { name: 'Đặc sản', c: '#E0457B' }, { name: 'Huyền thoại', c: '#E8B21F' }];
const WEIGHT = [62, 25, 10, 3];

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function draw(pool: number[], r: () => number) {
  // first a rarity, then a dish of that rarity (falling back to any tier the pool has)
  let x = r() * 100, tier = 0; for (; tier < 3 && x >= WEIGHT[tier]; tier++) x -= WEIGHT[tier];
  let of = pool.filter((i) => DISHES[i].tier === tier); for (let k = tier; !of.length && k >= 0; k--) of = pool.filter((i) => DISHES[i].tier === k);
  if (!of.length) of = pool;
  return of[Math.floor(r() * of.length)];
}
export function reel(seed: number, pool: number[]) { const r = rng(seed); return Array.from({ length: 64 }, () => draw(pool, r)); }
export const WIN_AT = 56;

export interface FoodNet { online(): boolean; roll(seed: number, pool: number[]): void; poll(op: 'new' | 'vote' | 'close', a?: { q?: string; opts?: string[]; i?: number }): void; myId(): string; myName(): string; isHost(): boolean; say(line: string): void }
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
let net: FoodNet;
let poll: Poll | null = null;
let rolling = false;
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let meal = 'all', kind = 'all';
const banned = new Set<number>(JSON.parse(store.get('vh_food_ban') ?? '[]') as number[]);
function pool() {
  return DISHES.map((_, i) => i).filter((i) => !banned.has(i) && (meal === 'all' || DISHES[i].meal.includes(meal)) && (kind === 'all' || DISHES[i].kind === kind));
}
function tick() { // the little clack of a card passing the marker
  try { const ac = (tick as unknown as { ac?: AudioContext }).ac ??= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 1800; g.gain.setValueAtTime(0.04, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.03); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.04); } catch { /* no audio */ }
}
function card(i: number) {
  const d = DISHES[i], c = el('div', 'fcard'); c.style.setProperty('--tier', TIER[d.tier].c);
  c.append(el('span', 'fe', d.e), el('b', '', d.n), el('small', '', TIER[d.tier].name)); return c;
}
// play the reel: the strip slides left and eases out with the winner under the marker
export function playRoll(by: string, seed: number, p: number[]) {
  const box = $('freel'), strip = el('div', 'fstrip'), items = reel(seed, p);
  items.forEach((i) => strip.appendChild(card(i)));
  box.querySelector('.fstrip')?.remove(); box.appendChild(strip); $('fwin').textContent = ''; $('fwin').className = 'fwin';
  $('fby').textContent = by === net.myName() ? 'Bạn đang mở hòm…' : `${by} đang mở hòm…`;
  rolling = true; ($('fopen') as HTMLButtonElement).disabled = true;
  requestAnimationFrame(() => {
    const cw = (strip.firstElementChild as HTMLElement).offsetWidth + 8, mid = box.clientWidth / 2;
    const jitter = (rng(seed ^ 0x9e37)() - 0.5) * cw * 0.7;
    const end = WIN_AT * cw + cw / 2 - mid + jitter, T = 6200, t0 = performance.now();
    let last = -1;
    const step = (ms: number) => {
      const k = Math.min(1, (ms - t0) / T), e = 1 - (1 - k) ** 4, x = end * e;
      strip.style.transform = `translateX(${-x}px)`;
      const idx = Math.floor((x + mid) / cw); if (idx !== last) { last = idx; tick(); }
      if (k < 1) requestAnimationFrame(step);
      else {
        const win = items[WIN_AT], d = DISHES[win];
        (strip.children[WIN_AT] as HTMLElement).classList.add('won');
        $('fwin').className = 'fwin on'; $('fwin').style.setProperty('--tier', TIER[d.tier].c);
        $('fwin').innerHTML = '';
        const map = el('a', 'btn', '🔎 Tìm quán gần đây') as HTMLAnchorElement; map.href = `https://www.google.com/maps/search/${encodeURIComponent(d.n + ' gần đây')}`; map.target = '_blank'; map.rel = 'noopener';
        const add = el('button', 'btn', '🗳️ Đưa vào bình chọn'); add.type = 'button'; add.onclick = () => { addOpt(d.n); showTab('poll'); };
        const ban = el('button', 'btn', '🙅 Không thích món này'); ban.type = 'button'; ban.onclick = () => { banned.add(win); store.set('vh_food_ban', JSON.stringify([...banned])); renderBans(); ban.disabled = true; ban.textContent = 'Đã bỏ khỏi hòm'; };
        const row = el('div', 'row'); row.append(map, add, ban);
        $('fwin').append(el('span', 'fe', d.e), el('b', '', d.n), el('small', '', `${TIER[d.tier].name}${d.tier === 3 ? ' · hiếm lắm đó!' : ''}`), row);
        $('fby').textContent = by === net.myName() ? 'Hòm đã mở!' : `${by} mở ra:`;
        bell(0, d.tier >= 2 ? 1760 : 1320); if (d.tier === 3) { bell(0.15, 2093); bell(0.3, 2637); }
        rolling = false; ($('fopen') as HTMLButtonElement).disabled = false;
        if (by === net.myName()) net.say(`Mở hòm "Trưa nay ăn gì": ra ${d.e} ${d.n}${d.tier === 3 ? ' (huyền thoại!)' : ''}!`);
      }
    };
    requestAnimationFrame(step);
  });
}
export function onRoll(by: string, seed: number, p: number[]) {
  if ($('foodov').classList.contains('on')) { showTab('box'); playRoll(by, seed, p); }
}
// ---------- poll
let draftOpts: string[] = [];
function addOpt(n: string) { if (draftOpts.length < 6 && !draftOpts.includes(n)) draftOpts.push(n); renderPoll(); }
export function onPoll(p: Poll | null) { poll = p; renderPoll(); }
function renderPoll() {
  const box = $('fpoll'); box.textContent = '';
  if (poll) {
    const counts = poll.opts.map((_, i) => Object.values(poll!.votes).filter((v) => v === i).length), total = Math.max(1, Object.keys(poll.votes).length);
    const mine = poll.votes[net.myId()], top = Math.max(...counts);
    box.appendChild(el('h3', 'isec', `${poll.open ? '🗳️' : '✅'} ${poll.q}`));
    box.appendChild(el('p', 'small', `${poll.by} hỏi · ${Object.keys(poll.votes).length} người đã chọn${poll.open ? '' : ' · đã chốt'}`));
    poll.opts.forEach((o, i) => {
      const b = el('button', 'pollopt' + (mine === i ? ' mine' : '') + (!poll!.open && counts[i] === top && top > 0 ? ' win' : '')); b.type = 'button'; b.disabled = !poll!.open;
      const fill = el('i'); fill.style.width = `${(counts[i] / total) * 100}%`;
      const who = Object.entries(poll!.votes).filter(([, v]) => v === i).map(([id]) => poll!.names[id]).join(', ');
      b.append(fill, el('b', '', o), el('span', '', `${counts[i]}${who ? ` · ${who}` : ''}`));
      b.onclick = () => net.poll('vote', { i });
      box.appendChild(b);
    });
    if (poll.open && (poll.byId === net.myId() || net.isHost())) { const c = el('button', 'btn pri', '✅ Chốt kết quả'); c.type = 'button'; c.onclick = () => net.poll('close'); box.appendChild(c); }
    box.appendChild(el('hr'));
  }
  // new poll form
  const f = el('form', 'pollform') as HTMLFormElement;
  const q = el('input') as HTMLInputElement; q.placeholder = 'Câu hỏi, vd: Tối nay ăn gì?'; q.maxLength = 80; q.value = store.get('vh_poll_q') ?? 'Trưa nay ăn gì?';
  const list = el('div', 'pollopts');
  draftOpts.forEach((o, i) => { const chip = el('button', 'ichip', `${o} ✕`); chip.type = 'button'; chip.onclick = () => { draftOpts.splice(i, 1); renderPoll(); }; list.appendChild(chip); });
  const add = el('input') as HTMLInputElement; add.placeholder = 'Thêm lựa chọn rồi Enter (tối đa 6)'; add.maxLength = 40;
  add.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (add.value.trim()) addOpt(add.value.trim()); setTimeout(() => (document.querySelector('.pollform input:last-of-type') as HTMLInputElement | null)?.focus(), 0); } };
  const quick = el('button', 'btn', '🎲 Lấy 4 món ngẫu nhiên'); quick.type = 'button';
  quick.onclick = () => { const p = pool(), r = rng(Date.now()); draftOpts = []; for (let k = 0; k < 30 && draftOpts.length < 4; k++) { const n = DISHES[draw(p, r)].n; if (!draftOpts.includes(n)) draftOpts.push(n); } renderPoll(); };
  const go = el('button', 'btn pri', 'Mở bình chọn'); go.type = 'submit';
  f.append(el('h3', 'isec', poll ? 'Hỏi câu khác' : 'Tạo bình chọn nhanh'), q, list, add, el('div', 'row'), go);
  (f.children[4] as HTMLElement).append(quick);
  f.onsubmit = (e) => {
    e.preventDefault(); if (add.value.trim()) addOpt(add.value.trim());
    if (draftOpts.length < 2) { add.setCustomValidity('Cần ít nhất 2 lựa chọn'); add.reportValidity(); return; }
    store.set('vh_poll_q', q.value.trim());
    net.poll('new', { q: q.value.trim() || 'Ăn gì đây?', opts: draftOpts }); draftOpts = [];
  };
  box.appendChild(f);
}
function renderBans() {
  const b = $('fbans'); b.textContent = '';
  if (!banned.size) return;
  b.appendChild(el('small', '', 'Đã bỏ khỏi hòm: '));
  for (const i of banned) { const c = el('button', 'ichip', `${DISHES[i].n} ↺`); c.type = 'button'; c.title = 'Cho lại vào hòm'; c.onclick = () => { banned.delete(i); store.set('vh_food_ban', JSON.stringify([...banned])); renderBans(); }; b.appendChild(c); }
}
function showTab(k: 'box' | 'poll') {
  document.querySelectorAll<HTMLElement>('#foodov .itab').forEach((t) => t.classList.toggle('on', t.dataset.k === k));
  $('fboxpane').hidden = k !== 'box'; $('fpoll').hidden = k !== 'poll';
}
export function openFood(tab: 'box' | 'poll' = 'box') { $('foodov').classList.add('on'); showTab(tab); renderPoll(); renderBans(); }
export const pollNow = () => poll;
export function initFood(n: FoodNet) {
  net = n;
  $('foodb').addEventListener('click', () => openFood());
  document.querySelectorAll<HTMLElement>('#foodov .itab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.k as 'box' | 'poll')));
  document.querySelectorAll<HTMLButtonElement>('#fmeal button').forEach((b) => b.addEventListener('click', () => { meal = b.dataset.v!; document.querySelectorAll('#fmeal button').forEach((x) => x.classList.toggle('on', x === b)); }));
  document.querySelectorAll<HTMLButtonElement>('#fkind button').forEach((b) => b.addEventListener('click', () => { kind = b.dataset.v!; document.querySelectorAll('#fkind button').forEach((x) => x.classList.toggle('on', x === b)); }));
  $('fopen').addEventListener('click', () => {
    if (rolling) return;
    const p = pool(); if (!p.length) { $('fby').textContent = 'Hòm trống trơn: bỏ bớt bộ lọc hoặc cho lại vài món nha.'; return; }
    const seed = Math.floor(Math.random() * 2 ** 31);
    if (net.online()) net.roll(seed, p); else playRoll(net.myName(), seed, p);
  });
  // preview a still reel so the box never looks empty
  const strip = el('div', 'fstrip'); reel(7, DISHES.map((_, i) => i)).slice(0, 12).forEach((i) => strip.appendChild(card(i))); $('freel').appendChild(strip);
}
