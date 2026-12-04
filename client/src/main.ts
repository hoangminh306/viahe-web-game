// VIAHE Online: game loop, world state, input and UI wiring.
import { W, H, WALK, TABLES, SEATS, COUNTER, MENU, SHIRTS, CITIES } from './config';
import { ROOM_RE, type PlayerState, type RoomWeather, type EmoteKind } from '../../shared/protocol';
import { rand, pick } from './draw/util';
import { drawPerson, drawCup, drawNameTag, drawBubble } from './draw/people';
import { paintStreet, drawSky, drawStreet, drawTree, drawNightLights } from './draw/street';
import { drawTable, drawStool, drawCat, drawBike, type Bike } from './draw/props';
import { drawVendor, VENDORS, type VendorDef } from './draw/vendors';
import { Net } from './net';
import { fetchWeather, locate, simulated, darkness, type Place } from './weather';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// ---------- canvas
const cv = $<HTMLCanvasElement>('cv');
const ctx = cv.getContext('2d')!;
const DPR = Math.min(2, window.devicePixelRatio || 1);
cv.width = W * DPR; cv.height = H * DPR;
ctx.scale(DPR, DPR);
paintStreet(DPR);
document.fonts?.ready.then(() => paintStreet(DPR));

// ---------- actors
interface Actor {
  id: string; n: string; c: string;
  x: number; y: number; tx: number; ty: number;
  seat: number | null; goSeat: number | null; dr: number | null;
  say: string; sayAt: number; emo: string; emoAt: number;
  kind: 'me' | 'npc' | 'player';
  lines?: string[]; next?: number; hidden?: boolean;
}
const actor = (o: Partial<Actor> & Pick<Actor, 'id' | 'n' | 'c' | 'kind'>): Actor => ({
  x: 560, y: 300, tx: 560, ty: 300, seat: null, goSeat: null, dr: null, say: '', sayAt: -1e9, emo: '', emoAt: -1e9, ...o,
});

const me = actor({ id: 'me', n: store.get('vh_n') ?? '', c: store.get('vh_c') ?? SHIRTS[0], kind: 'me' });
const bots: Actor[] = [
  actor({ id: 'b1', n: 'Chú Tư', c: '#6B5B45', kind: 'npc', x: 200, tx: 200, lines: ['Trời nay oi quá ha', 'Ly đen đá như cũ nghen', 'Hồi đó quán vỉa hè đông lắm'] }),
  actor({ id: 'b2', n: 'Bé Na', c: '#D97A9A', kind: 'npc', x: 450, y: 330, tx: 450, ty: 330, lines: ['Trà sữa ở đây ngon xỉu', 'Mai thi rồi mà ngồi đây nè', 'Ai chơi oẳn tù tì hông?'] }),
  actor({ id: 'b3', n: 'Anh Khoa', c: '#3B6EA8', kind: 'npc', x: 760, y: 360, tx: 760, ty: 360, lines: ['Deadline dí quá ra đây ngồi xíu', 'Mưa vầy ngồi cà phê là chuẩn', 'Wifi quán pass gì vậy ta'] }),
];
bots.forEach((b, i) => (b.next = 2 + i * 3));
const peers = new Map<string, Actor>();
const staff = { x: COUNTER.x + COUNTER.w / 2, y: COUNTER.y + 10, say: '', sayAt: -1e9 };
const cat = { x: 470, y: 304, heartAt: -1e9, say: '', sayAt: -1e9 };
let bikes: Bike[] = [];
let vendor: { def: VendorDef; x: number; y: number; say: string; sayAt: number; lastCall: number } | null = null;
let nextVendor = 12, nextBike = 1;
const rain: { x: number; y: number; v: number }[] = [];
let order: { i: number; at: number; dur: number } | null = null;
const now = () => performance.now();
const sayOn = (o: { say: string; sayAt: number }, text: string) => { o.say = text; o.sayAt = now(); };

function seatTaken(id: number, except?: Actor) {
  const all = [me, ...bots.filter((b) => !b.hidden), ...peers.values()];
  return all.some((a) => a !== except && (a.seat === id || a.goSeat === id));
}
function walkTo(a: Actor, x: number, y: number) {
  a.tx = Math.max(WALK.x0, Math.min(WALK.x1, x));
  a.ty = Math.max(WALK.y0, Math.min(WALK.y1, y));
}
function step(a: Actor, dt: number, speed: number) {
  const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
  if (d < 2) { a.x = a.tx; a.y = a.ty; return true; }
  const s = Math.min(d, speed * dt);
  a.x += (dx / d) * s; a.y += (dy / d) * s;
  return false;
}
const isSitting = (a: Actor) => a.seat !== null && a.goSeat === null && Math.hypot(a.x - SEATS[a.seat].x, a.y - SEATS[a.seat].y) < 3;

// ---------- weather
let place: Place = CITIES.find((c) => c.name === store.get('vh_city')) ?? CITIES[0];
let localW: RoomWeather = simulated(place.name);
let roomW: RoomWeather | null = null;
let override: string = 'auto';
let isHost = true;
function weather(): RoomWeather {
  if (override !== 'auto') return { ...(roomW ?? localW), kind: override as RoomWeather['kind'] };
  return isHost || !roomW ? localW : roomW;
}
async function refreshWeather() {
  try { localW = await fetchWeather(place); } catch { localW = simulated(place.name + ' (giả lập)'); }
  if (isHost) net.weather(localW);
  chips();
}

// ---------- network
const serverUrl: string | null = import.meta.env.MODE === 'preview' ? null
  : (import.meta.env.VITE_SERVER_URL as string | undefined) ?? (import.meta.env.DEV ? `ws://${location.hostname}:2567` : null);
let myId = '';
const net = new Net(serverUrl, {
  welcome(id, host) { myId = id; isHost = host; if (host) net.weather(localW); pushMove(true); if (me.dr !== null) net.drink(me.dr); },
  snap(players: PlayerState[], w) {
    roomW = w;
    const seen = new Set<string>();
    for (const p of players) {
      if (p.id === myId) continue;
      seen.add(p.id);
      let a = peers.get(p.id);
      if (!a) { a = actor({ id: p.id, n: p.n, c: p.c, kind: 'player', x: p.x, y: p.y }); peers.set(p.id, a); }
      a.n = p.n; a.c = p.c; a.tx = p.tx; a.ty = p.ty; a.seat = p.seat; a.dr = p.dr; a.goSeat = null;
      if (Math.hypot(a.x - p.x, a.y - p.y) > 120) { a.x = p.x; a.y = p.y; }
    }
    for (const id of [...peers.keys()]) if (!seen.has(id)) peers.delete(id);
    chips();
  },
  say(id, text) { const a = peers.get(id); if (a) sayOn(a, text); },
  emo(id, k) { const a = peers.get(id); if (a) { a.emo = k; a.emoAt = now(); } },
  error(code) {
    if (code === 'full') sayOn(staff, 'Phòng này đủ 12 người rồi, bạn vào phòng khác nha!');
    if (code === 'seat_taken') { me.seat = null; me.goSeat = null; sayOn(staff, 'Ghế đó có người ngồi rồi nè!'); }
    if (code === 'rate') sayOn(staff, 'Từ từ thôi, nói chậm lại xíu nha!');
  },
  status() { chips(); },
});
function pushMove(force = false) { if (me.n) net.move(me.x, me.y, me.tx, me.ty, me.goSeat ?? me.seat, force); }

// ---------- update
function update(dt: number) {
  const arrived = step(me, dt, 130);
  if (arrived && me.goSeat !== null) { me.seat = me.goSeat; me.goSeat = null; pushMove(true); } else pushMove();

  const others = peers.size;
  bots.forEach((b, i) => {
    b.hidden = i >= Math.max(0, 3 - others);
    if (b.hidden) { b.seat = null; b.goSeat = null; return; }
    if (step(b, dt, 70) && b.goSeat !== null) { b.seat = b.goSeat; b.goSeat = null; }
    b.next! -= dt;
    if (b.next! > 0) return;
    b.next = rand(9, 20);
    const r = Math.random();
    if (b.seat !== null && r < 0.55) sayOn(b, pick(b.lines!));
    else if (b.seat !== null && r < 0.75) { b.seat = null; b.dr = null; walkTo(b, rand(40, 920), rand(300, 430)); }
    else if (b.seat === null) {
      const free = SEATS.filter((s) => !seatTaken(s.id, b));
      if (free.length) { const s = pick(free); b.goSeat = s.id; b.tx = s.x; b.ty = s.y; b.dr = Math.floor(rand(0, 9)); }
    }
  });
  for (const p of peers.values()) step(p, dt, 160);

  // traffic
  nextBike -= dt;
  if (nextBike <= 0) {
    nextBike = rand(1.2, 4);
    const dir = Math.random() < 0.5 ? 1 : -1;
    bikes.push({ x: dir > 0 ? -40 : W + 40, y: dir > 0 ? 482 : 524, dir, v: rand(140, 230), body: pick(['#B23A48', '#3B6EA8', '#E8DCC4', '#2E5E3E', '#222', '#E9C46A']), helmet: pick(['#C8342C', '#F2C230', '#3B6EA8', '#FFFFFF', '#2E8B57']), pillion: Math.random() < 0.35 });
  }
  bikes.forEach((b) => (b.x += b.dir * b.v * dt));
  bikes = bikes.filter((b) => b.x > -80 && b.x < W + 80);

  // street vendors walk right to left along the curb
  nextVendor -= dt;
  if (!vendor && nextVendor <= 0) { vendor = { def: pick(VENDORS), x: W + 80, y: 444, say: '', sayAt: -1e9, lastCall: -1e9 }; }
  if (vendor) {
    vendor.x -= vendor.def.speed * dt;
    if (now() - vendor.lastCall > 7500 && vendor.x > 120 && vendor.x < W - 40) { vendor.lastCall = now(); sayOn(vendor, vendor.def.call); }
    if (vendor.x < -120) { vendor = null; nextVendor = rand(30, 60); }
  }

  if (weather().kind === 'rain') {
    while (rain.length < 180) rain.push({ x: rand(0, W), y: rand(-540, 0), v: rand(500, 700) });
    rain.forEach((r) => { r.y += r.v * dt; r.x -= r.v * dt * 0.15; if (r.y > H) { r.y = rand(-60, 0); r.x = rand(0, W + 80); } });
  } else rain.length = 0;

  if (order && now() > order.at) {
    me.dr = order.i; net.drink(me.dr);
    sayOn(staff, `Ly ${MENU[order.i].name.toLowerCase()} của ${me.n} nè!`);
    order = null; $<HTMLButtonElement>('billb').disabled = false;
  }
}

// ---------- render
function render(t: number) {
  const w = weather(), dk = darkness(), n = now();
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, dk, w.kind);
  drawStreet(ctx);
  drawPerson(ctx, { x: staff.x, y: staff.y, shirt: '#2E5E3E', apron: true, hair: '#17140F' }, t);

  const ents: { y: number; f: () => void }[] = [];
  TABLES.forEach((tb) => ents.push({ y: tb.y - 1, f: () => drawTable(ctx, tb) }));
  SEATS.forEach((s) => ents.push({ y: s.y - 0.5, f: () => drawStool(ctx, s) }));
  const people = [me, ...bots.filter((b) => !b.hidden), ...peers.values()].filter((p) => p.n);
  for (const p of people) {
    const sit = isSitting(p);
    const emote = n - p.emoAt < 2200 ? p.emo : '';
    const walking = Math.hypot(p.tx - p.x, p.ty - p.y) > 2;
    ents.push({ y: p.y, f: () => drawPerson(ctx, { x: p.x, y: p.y, shirt: p.c, sitting: sit, walking, emote, hair: p.kind === 'npc' ? '#4A3A2C' : undefined }, t) });
    if (p.dr !== null && sit && MENU[p.dr]) {
      const s = SEATS[p.seat!], tb = TABLES[s.t];
      const cx = tb.x + (s.x - tb.x) * 0.45;
      ents.push({ y: tb.y - 0.9, f: () => drawCup(ctx, cx, tb.y - 20, MENU[p.dr!].color) });
    }
  }
  ents.push({ y: cat.y, f: () => drawCat(ctx, cat, t, n) });
  ents.push({ y: 350, f: () => drawTree(ctx) });
  ents.sort((a, b) => a.y - b.y).forEach((e) => e.f());

  if (vendor) drawVendor(ctx, vendor.def.kind, vendor.x, vendor.y, t);
  bikes.forEach((b) => drawBike(ctx, b, dk));

  if (w.kind !== 'sun') { ctx.fillStyle = w.kind === 'rain' ? 'rgba(40,50,64,.26)' : 'rgba(70,74,80,.16)'; ctx.fillRect(0, 0, W, H); }
  else if (dk < 0.1) { ctx.fillStyle = 'rgba(255,200,120,.06)'; ctx.fillRect(0, 0, W, H); }
  if (dk > 0) { ctx.fillStyle = `rgba(12,14,30,${dk})`; ctx.fillRect(0, 0, W, H); }
  drawNightLights(ctx, dk, t);
  if (rain.length) {
    ctx.strokeStyle = 'rgba(210,225,240,.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
    rain.forEach((r) => { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + 3, r.y - 14); }); ctx.stroke();
  }

  for (const p of people) drawNameTag(ctx, p.x, p.y, p.kind === 'me' ? `${p.n} (bạn)` : p.n, p.kind);
  for (const p of people) drawBubble(ctx, p.x, (isSitting(p) ? p.y - 10 : p.y) - 70, p.say, n - p.sayAt);
  drawBubble(ctx, staff.x, staff.y - 70, staff.say, n - staff.sayAt);
  drawBubble(ctx, cat.x + 14, cat.y - 34, cat.say, n - cat.sayAt);
  if (vendor) drawBubble(ctx, vendor.x, vendor.y - 110, vendor.say, n - vendor.sayAt);
  if (order) {
    const pct = 1 - (order.at - n) / order.dur;
    ctx.fillStyle = '#FFFDF7'; ctx.beginPath(); ctx.roundRect(COUNTER.x + 15, COUNTER.y - 70, 100, 8, 4); ctx.fill();
    ctx.fillStyle = '#C46A2B'; ctx.beginPath(); ctx.roundRect(COUNTER.x + 15, COUNTER.y - 70, 100 * pct, 8, 4); ctx.fill();
  }
}

const WX_NAME = { sun: 'Nắng', cloud: 'Âm u', rain: 'Mưa' } as const;
function chips() {
  const d = new Date(), w = weather();
  $('clock').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const sky = darkness() > 0.3 && w.kind === 'sun' ? 'Trời quang' : WX_NAME[w.kind];
  $('wx').textContent = `${w.city} · ${sky} · ${w.tempC}°C`;
  const ppl = $('ppl');
  if (!net.enabled) ppl.textContent = 'Chơi một mình (chưa có máy chủ)';
  else if (net.status !== 'online') ppl.textContent = 'Đang kết nối…';
  else ppl.textContent = peers.size ? `${peers.size + 1} người trong phòng` : 'Chỉ có bạn trong phòng';
}

let last = now(), acc = 0;
function loop(t: number) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  update(dt); render(t / 1000);
  acc += dt; if (acc > 5) { acc = 0; chips(); }
  requestAnimationFrame(loop);
}

// ---------- input on the canvas
function toWorld(e: PointerEvent) { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
cv.addEventListener('pointerdown', (e) => {
  if (!me.n) return;
  const p = toWorld(e);
  if (p.x > COUNTER.x - 20 && p.x < COUNTER.x + COUNTER.w + 20 && p.y > COUNTER.y - 40 && p.y < COUNTER.y + COUNTER.h + 20) return openMenu();
  if (Math.hypot(p.x - cat.x, p.y - cat.y + 8) < 26) { cat.heartAt = now(); sayOn(cat, 'Meo~'); return; }
  if (vendor && Math.abs(p.x - vendor.x) < 60 && p.y > 360) {
    sayOn(me, vendor.def.buy); net.say(vendor.def.buy);
    const v = vendor; setTimeout(() => { if (vendor === v) sayOn(v, v.def.reply); }, 1200);
    return;
  }
  let best: (typeof SEATS)[number] | null = null, bd = 26;
  for (const s of SEATS) { const d = Math.hypot(p.x - s.x, p.y - (s.y - 14)); if (d < bd && !seatTaken(s.id, me)) { bd = d; best = s; } }
  if (best) { me.seat = null; me.goSeat = best.id; me.tx = best.x; me.ty = best.y; }
  else { me.seat = null; me.goSeat = null; walkTo(me, p.x, p.y); }
  pushMove(true);
});

// ---------- dialogs
const show = (id: string, on: boolean) => $(id).classList.toggle('on', on);
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('.ov')!.classList.remove('on')));
function openMenu() {
  const w = weather(), ul = $('menul');
  ul.textContent = '';
  MENU.forEach((m, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    const ok = !m.only || (m.only === 'hot' && w.tempC >= 33) || (m.only === 'rain' && w.kind === 'rain');
    b.disabled = !ok || !!order;
    const a = document.createElement('span'); a.textContent = m.name;
    if (m.only) { const s = document.createElement('small'); s.textContent = m.only === 'hot' ? 'Chỉ bán khi trời trên 33°C' : 'Chỉ bán khi trời mưa'; a.appendChild(s); }
    const pr = document.createElement('span'); pr.className = 'pr'; pr.textContent = `${m.price}.000đ`;
    b.append(a, pr);
    b.addEventListener('click', () => {
      show('menuov', false);
      order = { i, at: now() + 7000, dur: 7000 };
      sayOn(staff, `Có ngay! ${m.name}`);
      const line = `Cho em ly ${m.name.toLowerCase()} nha`; sayOn(me, line); net.say(line);
    });
    li.appendChild(b); ul.appendChild(li);
  });
  show('menuov', true);
}
$('billb').addEventListener('click', () => {
  if (me.dr === null) return;
  const m = MENU[me.dr];
  $('billt').textContent = `${m.name} · ${m.price}.000đ. Bạn ủng hộ quán hay để quán mời?`;
  $('billn').textContent = '';
  show('billov', true);
});
$('donb').addEventListener('click', () => { $('billn').textContent = 'Cảm ơn bạn! Mã QR ủng hộ (VietQR/Momo) sẽ được gắn ở bước tiếp theo.'; });
$('freeb').addEventListener('click', () => {
  show('billov', false); sayOn(staff, 'Bill này quán mời nha!');
  me.dr = null; net.drink(null); $<HTMLButtonElement>('billb').disabled = true;
});

// ---------- chat and emotes
$('chatf').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = $<HTMLInputElement>('msg'), v = inp.value.trim();
  if (!v || !me.n) return;
  sayOn(me, v); net.say(v); inp.value = '';
});
document.querySelectorAll<HTMLButtonElement>('[data-emo]').forEach((b) => b.addEventListener('click', () => {
  if (!me.n) return;
  const k = b.dataset.emo as EmoteKind;
  me.emo = k; me.emoAt = now(); net.emo(k);
  if (k === 'cheers') sayOn(me, me.seat !== null ? 'Một, hai, ba, dô!' : 'Dô!');
  if (k === 'laugh') sayOn(me, 'Haha');
}));

// ---------- weather controls
const citysel = $<HTMLSelectElement>('citysel');
CITIES.forEach((c) => { const o = document.createElement('option'); o.value = c.name; o.textContent = c.name; citysel.appendChild(o); });
citysel.value = CITIES.some((c) => c.name === place.name) ? place.name : CITIES[0].name;
citysel.addEventListener('change', () => { place = CITIES.find((c) => c.name === citysel.value) ?? CITIES[0]; store.set('vh_city', place.name); refreshWeather(); });
$('locb').addEventListener('click', () => {
  locate().then((p) => { place = p; refreshWeather(); }, () => { $('locb').textContent = 'Không lấy được vị trí'; });
});
$<HTMLSelectElement>('wsel').addEventListener('change', (e) => { override = (e.target as HTMLSelectElement).value; chips(); });
setInterval(refreshWeather, 15 * 60 * 1000);

// ---------- rooms
function roomFromHash() {
  const h = location.hash.slice(1).toLowerCase();
  if (ROOM_RE.test(h)) return h;
  const c = `ban-${Math.random().toString(36).slice(2, 6)}`;
  history.replaceState(null, '', `#${c}`);
  return c;
}
let roomCode = roomFromHash();
function enterRoom(code: string) {
  roomCode = code; peers.clear(); isHost = true; roomW = null;
  $('roomc').textContent = `Mã phòng: ${code}`;
  if (me.n) net.join(code, me.n, me.c);
  chips();
}
$('roomf').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = $<HTMLInputElement>('roomi');
  const v = inp.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
  if (!ROOM_RE.test(v)) return;
  inp.value = ''; history.replaceState(null, '', `#${v}`); enterRoom(v);
});
window.addEventListener('hashchange', () => { const h = location.hash.slice(1).toLowerCase(); if (ROOM_RE.test(h) && h !== roomCode) enterRoom(h); });
$('copyb').addEventListener('click', () => {
  const link = `${location.origin}${location.pathname}#${roomCode}`;
  navigator.clipboard.writeText(link).then(() => ($('copyb').textContent = 'Đã copy!'), () => ($('copyb').textContent = roomCode));
  setTimeout(() => ($('copyb').textContent = 'Copy link mời'), 2000);
});

// ---------- hello dialog
const sw = $('sw');
SHIRTS.forEach((c) => {
  const b = document.createElement('button');
  b.type = 'button'; b.style.background = c;
  b.setAttribute('aria-label', `Áo màu ${c}`); b.setAttribute('aria-pressed', String(c === me.c));
  b.addEventListener('click', () => { me.c = c; sw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
  sw.appendChild(b);
});
$<HTMLInputElement>('nm').value = me.n;
show('hello', true);
$('hf').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $<HTMLInputElement>('nm').value.trim().slice(0, 16);
  if (!v) return;
  me.n = v; store.set('vh_n', v); store.set('vh_c', me.c);
  show('hello', false);
  sayOn(staff, `Chào ${v}! Ngồi đâu cũng được nha`);
  enterRoom(roomCode);
});

$('roomc').textContent = `Mã phòng: ${roomCode}`;
refreshWeather();
chips();
requestAnimationFrame(loop);
