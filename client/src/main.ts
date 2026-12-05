// VIAHE Online: game loop, world state, input and UI wiring.
import { rr, FONT } from './draw/util';
import { love, type LoveResult } from './games/love';
import { initStories, openStories, blackoutNow, forceBlackout, blackoutWindow } from './stories';
import { api as feedApi } from './street-info';
import { initFood, onRoll, onPoll, pollNow, openFood } from './food';
import { onQueue, initWatch, onYt, openWatch, floatReact, watching } from './watch';
import { W, H, WALK, TABLES, SEATS, COUNTER, MENU, SHIRTS, CITIES } from './config';
import { ROOM_RE, skyLabel, type PlayerState, type RoomWeather, type EmoteKind } from '../../shared/protocol';
import { rand, pick } from './draw/util';
import { drawPerson, drawCup, drawNameTag, drawBubble, faceFrom, faceFor, faceCode, FACE_KEYS, FACE_OPTS, type Face } from './draw/people';
import { paintStreet, drawSky, drawStreet, drawTree, drawNightLights } from './draw/street';
import { drawTable, drawStool, drawCat, drawBike, type Bike } from './draw/props';
import { loadArt, hasArt } from './draw/art';
import { drawVendor, VENDORS, type VendorDef } from './draw/vendors';
import { Net } from './net';
import { fetchWeather, locate, simulated, darkness, type Place } from './weather';
import { isTet, countdownText, drawTetBack, drawTetFront, newLion, updateLion, drawLion, lionDancing, LION_Y, type DecorMode, type Lion } from './tet';
import { QUE, drawQue, renderQueCard, drawCards, meaning, SUITS, RANKS, POSITIONS, drawTarot, TAROT_POS, numerology, NUM_LABEL, NUM_MEAN, YEAR_MEAN, type Numbers } from './games/fortune';
import { RpsPanel, resolveLocal, randomPick, PICK_MS } from './games/rps';
import { drawHandBadge } from './draw/hands';
import { CAL, GUITAR, drawCalendar, drawGuitarist } from './draw/spots';
import { toLunar } from './lunar';
import { currentSlot, nextSlot, strum } from './schedule';
import { openCalendar, openSchedule } from './cafe-day';
import { ALTAR, TELLER, RADIO, NEWS, BOARD, drawAltar, drawTeller, drawShake, burst, drawBits, drawRadio, drawNewsStand, drawBoard } from './draw/spots';
import { Cams, drawCamBubble } from './cam';
import { actions, initNotes, openNotes, setNotes, noteCount, initBookings, openBookings, setBookings, heldNow, bookingsNow, catState, setCat } from './social';
import { NOTEB, drawNoteBoard, drawHeld, drawCanopy, CANOPY, glowBox, drawGlowHouse, MARQUEE, drawMarquee } from './draw/spots';
import { catNeed, catAct as catActLocal, catTick } from '../../shared/cat';
import { initRooms, setRoomInfo, onKnock, renderPeople, token } from './rooms';
import { setApiBase, initRadio, onRadio, openRadio, openNews, openFootball, openLottery, primeFootball, nextVN, vnName, playing as radioOn } from './street-info';
import { snapSelfie, renderPhoto, preloadSegmenter } from './games/photo';
import { ensurePermission } from './permission';
import { PushToTalk, play } from './voice';
import { EMOJI, isEmoji, drawEmoji, drawTalking, EMOJI_MS } from './draw/emoji';
import { GameOverlay, LocalGame, GAME_TITLE } from './games/table';
import { startArrival, stepArrival, drawArrival, drawParked, type Arrival, type Parked } from './travel';
import { isTrungThuSeason, drawMoon, drawTrungThuBack, newParade, updateParade, drawParade, PARADE_SONGS, newMatch, updateMatch, drawTV, drawFlags, newStorm, updateStorm, drawStorm, CHEERS, SIGHS, TV, type Parade, type Storm } from './events';
import type { ArrivalKind } from '../../shared/protocol';
import { ENGINES, type GameKind, type BaseState } from '../../shared/games/index.ts';
import { PHOTO_COUNTDOWN_MS, EMOJIS, type RpsPick, type Photo, type PhotoPart } from '../../shared/protocol';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// ---------- canvas
const cv = $<HTMLCanvasElement>('cv');
const ctx = cv.getContext('2d')!;
const DPR = Math.min(2, window.devicePixelRatio || 1);
// On phones the scene is shown at full height and you drag sideways to see the whole street;
// on wider screens the whole 960×540 world fits. k = CSS px per world unit, camX = left edge in world units.
const view = { k: 1, camX: 0, mobile: false, freeUntil: 0 };
const viewW = () => (view.mobile ? cv.clientWidth / view.k : W);
function resize() {
  view.mobile = window.innerWidth < 760;
  document.body.classList.toggle('mobile', view.mobile);
  const cssW = cv.clientWidth || W;
  let cssH: number;
  if (view.mobile) {
    cssH = Math.round(Math.max(300, Math.min(560, window.innerHeight * 0.56, cssW * 1.5)));
    cv.style.height = `${cssH}px`;
    view.k = cssH / H;
    if (cssW / view.k >= W) { view.k = cssW / W; cssH = Math.round(H * view.k); cv.style.height = `${cssH}px`; } // landscape tablets: fit width
  } else { cv.style.height = ''; cssH = cssW * H / W; view.k = cssW / W; }
  cv.width = Math.round(cssW * DPR); cv.height = Math.round(cssH * DPR);
  view.camX = Math.max(0, Math.min(W - viewW(), view.camX));
}
resize();
window.addEventListener('resize', resize);
paintStreet(DPR * Math.max(1, view.k));
document.fonts?.ready.then(() => paintStreet(DPR));

// ---------- actors
interface Actor {
  id: string; n: string; c: string;
  x: number; y: number; tx: number; ty: number;
  seat: number | null; goSeat: number | null; dr: number | null;
  say: string; sayAt: number; emo: string; emoAt: number;
  kind: 'me' | 'npc' | 'player';
  lines?: string[]; next?: number; hidden?: boolean;
  jumpAt?: number; shakeAt?: number; pending?: 'xam' | 'bai' | 'glow' | null; talkUntil?: number;
  arrive?: Arrival | null; riding?: boolean;
  f?: string; // look code
  cam?: boolean;
}
const actor = (o: Partial<Actor> & Pick<Actor, 'id' | 'n' | 'c' | 'kind'>): Actor => ({
  x: 560, y: 300, tx: 560, ty: 300, seat: null, goSeat: null, dr: null, say: '', sayAt: -1e9, emo: '', emoAt: -1e9, ...o,
});

// every actor's look: chosen ones from their code, everyone else gets a stable random one from their name
const faceOf = (a: Actor) => faceFrom(a.f) ?? faceFor(a.n || a.id);
const spawnX = Math.round(rand(470, 660));
const me = actor({ id: 'me', n: store.get('vh_n') ?? '', c: store.get('vh_c') ?? SHIRTS[0], kind: 'me', x: spawnX, tx: spawnX, y: 300 + Math.round(rand(0, 30)) });
me.f = store.get('vh_face') ?? faceCode(faceFor(String(Math.random())));
me.ty = me.y;
const bots: Actor[] = [
  actor({ id: 'b1', n: 'Chú Tư', c: '#6B5B45', kind: 'npc', x: 200, tx: 200, lines: ['Trời nay oi quá ha', 'Ly đen đá như cũ nghen', 'Hồi đó quán vỉa hè đông lắm'] }),
  actor({ id: 'b2', n: 'Bé Na', c: '#D97A9A', kind: 'npc', x: 450, y: 330, tx: 450, ty: 330, lines: ['Trà sữa ở đây ngon xỉu', 'Mai thi rồi mà ngồi đây nè', 'Ai chơi oẳn tù tì hông?'] }),
  actor({ id: 'b3', n: 'Anh Khoa', c: '#3B6EA8', kind: 'npc', x: 760, y: 360, tx: 760, ty: 360, lines: ['Deadline dí quá ra đây ngồi xíu', 'Mưa vầy ngồi cà phê là chuẩn', 'Wifi quán pass gì vậy ta'] }),
];
bots.forEach((b, i) => (b.next = 2 + i * 3));
const peers = new Map<string, Actor>();
const STAFF_HOME = { x: COUNTER.x + COUNTER.w / 2, y: COUNTER.y + 10 };
const STAFF_DOOR = { x: STAFF_HOME.x, y: 296 };
interface StaffTask { kind: 'deliver' | 'bill' | 'home'; cup?: string; done?: () => void; to?: () => { x: number; y: number } }
const staff = { x: STAFF_HOME.x, y: STAFF_HOME.y, say: '', sayAt: -1e9, n: 'Chị nhân viên', c: '#2E5E3E', task: null as StaffTask | null, legs: 0 };
// The staff walks out through the door to the customer, then back behind the counter.
function staffGo(task: StaffTask) { staff.task = task; }
function staffStep(dt: number) {
  const t = staff.task;
  if (!t) return;
  const who = t.to?.() ?? me;
  const target = t.kind === 'home' ? STAFF_HOME : { x: who.x + (who.x > 880 ? -26 : 26), y: who.y + 4 };
  const inside = staff.y < STAFF_DOOR.y - 2;
  // leave or enter the shop through the door first
  const wp = t.kind === 'home' ? (Math.abs(staff.x - STAFF_DOOR.x) > 3 && !inside ? STAFF_DOOR : target) : inside ? STAFF_DOOR : target;
  const dx = wp.x - staff.x, dy = wp.y - staff.y, d = Math.hypot(dx, dy);
  const sp = 125 * dt;
  staff.legs += dt;
  if (d > sp) { staff.x += (dx / d) * sp; staff.y += (dy / d) * sp; return; }
  staff.x = wp.x; staff.y = wp.y;
  if (wp !== target) return;
  staff.task = null;
  t.done?.();
}
const cat = { x: 470, y: 304, heartAt: -1e9, say: '', sayAt: -1e9, pose: 'lie' as 'lie' | 'walk' | 'sit', dir: 1 as 1 | -1, tx: 470, ty: 304, next: 6, seat: null as number | null };
const parked: Parked[] = [];
let parade: Parade | null = null, nextParade = 15;
const match = newMatch();
let storm: Storm | null = null;
const trungthu = () => decor === 'trungthu' || (decor === 'auto' && isTrungThuSeason());
const bongda = () => decor === 'bongda';
const teller = { x: TELLER.x, y: TELLER.y, say: '', sayAt: -1e9, n: 'Cô Sáu' };
const newsman = { x: NEWS.x, y: NEWS.y, say: '', sayAt: -1e9, n: 'Chú Ba báo' };
const guitarist = { x: GUITAR.x, y: GUITAR.y, say: '', sayAt: -1e9, n: 'Anh Tư' };
let strumAt = -1e9, lastSlot = '';
let newsWave = -1e9;
let lion: Lion | null = null, nextLion = 8;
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
let decor: DecorMode = 'auto';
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
  welcome(id, host) { myId = id; isHost = host; if (host) net.weather(localW); pushMove(true); if (me.dr !== null) net.drink(me.dr); if (me.arrive) net.emo(me.arrive.kind); },
  snap(players: PlayerState[], w) {
    roomW = w;
    const seen = new Set<string>();
    for (const p of players) {
      if (p.id === myId) continue;
      seen.add(p.id);
      let a = peers.get(p.id);
      if (!a) { a = actor({ id: p.id, n: p.n, c: p.c, kind: 'player', x: p.x, y: p.y }); peers.set(p.id, a); }
      if (a.cam && !p.cam) cams.gone(p.id);
      a.n = p.n; a.c = p.c; a.f = p.f; a.cam = p.cam; a.tx = p.tx; a.ty = p.ty; a.seat = p.seat; a.dr = p.dr; a.goSeat = null;
      if (Math.hypot(a.x - p.x, a.y - p.y) > 120) { a.x = p.x; a.y = p.y; }
    }
    for (const id of [...peers.keys()]) if (!seen.has(id)) peers.delete(id);
    cams.sync([...peers.keys()]);
    renderPeople([...peers.values()].map((a) => ({ id: a.id, n: a.n, c: a.c })), isHost, kickAsk);
    chips();
  },
  say(id, text) { const a = peers.get(id); if (a) sayOn(a, text); },
  emo(id, k) {
    const a = peers.get(id);
    if (!a) return;
    if (k.startsWith('arr_')) { const to = { x: a.tx, y: a.ty }; a.arrive = startArrival(k as ArrivalKind, to, now()); a.x = a.arrive.bx; a.y = a.arrive.by; return; }
    a.emo = k; a.emoAt = now(); floatReact(k);
    if (k === 'cheers') chainCheers(a);
  },
  error(code) {
    if (code === 'full') sayOn(staff, 'Phòng này đủ 12 người rồi, bạn vào phòng khác nha!');
    if (code === 'seat_taken') { me.seat = null; me.goSeat = null; sayOn(staff, 'Ghế đó có người ngồi rồi nè!'); }
    if (code === 'rate') sayOn(staff, 'Từ từ thôi, nói chậm lại xíu nha!');
    if (code === 'rps_alone') sayOn(staff, 'Cần ít nhất 2 người ngồi cùng bàn mới oẳn tù tì được nha!');
    if (code === 'game_busy') sayOn(staff, 'Bàn này đang chơi rồi, chơi xong ván rồi tính nha!');
    if (code === 'game_need_more') sayOn(staff, 'Trò này cần thêm người ngồi cùng bàn nha!');
    if (code === 'game_not_seated') sayOn(staff, 'Ngồi vào bàn rồi mới chơi được nha!');
    if (code === 'voice_bad') { miclbl.textContent = 'Giữ để nói'; sayOn(staff, 'Máy chủ không nhận được đoạn ghi âm đó, nói lại ngắn hơn chút nha!'); }
    if (code === 'banned') sayOn(staff, 'Phòng đó vừa mời bạn ra, chờ 10 phút rồi quay lại nha.');
    if (code === 'knock_gone') sayOn(staff, 'Quán đó đóng cửa mất rồi!');
    if (code === 'knock_here') sayOn(staff, 'Bạn đang ngồi trong quán này rồi mà!');
    if (code === 'knock_wait') sayOn(staff, 'Đã gõ cửa, chờ chủ quán trả lời nha…');
    if (code === 'photo_busy') sayOn(staff, 'Đợi xíu rồi chụp tấm nữa nha!');
    if (code === 'photo_not_seated') sayOn(staff, 'Ngồi vào bàn rồi chụp cho đẹp nha!');
    if (code === 'rps_busy') sayOn(staff, 'Bàn này đang oẳn tù tì rồi đó!');
    if (code === 'rps_not_seated') sayOn(staff, 'Ngồi vào bàn rồi mới oẳn tù tì được nha!');
  },
  status() { chips(); },
  rpsRound(_table, ids, ms, round) { onRpsRound(ids, ms, round, false); },
  rpsResult(_table, picks, winners, champion, draw) { onRpsResult(picks, winners, champion, draw); },
  photoCall(session, _table, ids, ms) { photoCall(session, ids, ms); },
  photo(p) { addPhoto(p, p.parts.some((x) => x.id === myId)); },
  photos(list) { list.forEach((p) => addPhoto(p, false)); },
  game(table, state, serverNow) {
    clockOffset = serverNow - Date.now();
    const mine = state && (state.players.includes(myId) || (me.seat !== null && SEATS[me.seat].t === table));
    if (!state) { if (gameTable === table) { overlay.close(); gameTable = -1; } return; }
    if (mine) { gameTable = table; overlay.show(state); }
    else if (state.over && state.winner) { const a = actorOf(state.winner); if (a && !a.jumpAt) { a.jumpAt = now(); } }
  },
  rtc(from, data) { void cams.signal(from, data); },
  knock(kid, n) { sayOn(staff, `${n} đang gõ cửa nè!`); onKnock(kid, n, (ok) => net.knockAns(kid, ok)); },
  knockRes(ok, room, name) {
    if (ok && room) { $('mapov').classList.remove('on'); sayOn(staff, `Được mời vào ${name || 'quán'} rồi, đi thôi!`); history.replaceState(null, '', `#${room}`); enterRoom(room); }
    else sayOn(staff, 'Chủ quán chưa cho vào, thử quán khác nha!');
  },
  kicked() {
    sayOn(staff, 'Chủ phòng đã mời bạn ra. Mình qua phòng riêng của bạn nha.');
    const c = `ban-${Math.random().toString(36).slice(2, 6)}`; history.replaceState(null, '', `#${c}`); enterRoom(c);
  },
  roomInfo(p) { setRoomInfo(p); },
  notes(list) { setNotes(list); },
  bookings(list) { setBookings(list); },
  cat(c, by, act, res) { setCat(c); if (by && act) catReact(by, act, res ?? 'ok'); },
  treat(from, to, dr) { treatArrives(actorOf(from), actorOf(to), dr); },
  tables(m) { merges = m; applyMerges(); },
  voiceOk(n) {
    miclbl.textContent = n ? `Đã gửi tới ${n} người` : 'Phòng chưa có ai khác';
    setTimeout(() => { if (!ptt.recording) miclbl.textContent = 'Giữ để nói'; }, 2000);
  },
  yt(v, t, by, op) { onYt(v, t, by, op); },
  ytq(list) { onQueue(list); },
  roll(by, seed, pool) { onRoll(by, seed, pool); if (by !== me.n) sayOn(staff, `${by} đang mở hòm "Ăn gì đây?", bấm 🍜 để xem cùng!`); },
  poll(p) {
    const was = pollNow(); onPoll(p);
    if (p && p.open && was?.id !== p.id && p.byId !== myId) sayOn(staff, `${p.by} hỏi cả quán: "${p.q}" Bấm 🍜 Ăn gì đây? để chọn nha!`);
    if (p && !p.open && was?.open) { const counts = p.opts.map((_, i) => Object.values(p.votes).filter((v) => v === i).length), top = Math.max(...counts); if (top > 0) sayOn(staff, `Chốt rồi nha: ${p.opts.filter((_, i) => counts[i] === top).join(' hoặc ')}!`); }
  },
  radio(m) {
    onRadio(m);
    if (m.url && m.by !== me.n) sayOn(staff, `${m.by} vừa mở ${m.title || 'nhạc'} nè!`);
  },
  voice(id, audio, text, ms) {
    const a = peers.get(id);
    if (!a) { void play(audio); if (text) sayOn(staff, `(tin nhắn thoại) ${text}`); return; }
    play(audio).then((ok) => { if (!ok) sayOn(staff, 'Bấm vào màn hình một cái để nghe tiếng bạn bè nha!'); });
    a.talkUntil = now() + ms;
    sayOn(a, text || '🎤 …');
  },
});const cams = new Cams((to, d) => net.rtc(to, d), (on) => { net.cam(on); camBtn(); });

function pushMove(force = false) {
  if (!me.n) return;
  if (me.arrive) { const to = me.arrive.to; net.move(to.x, to.y, to.x, to.y, null, force); return; } // others animate the ride themselves
  net.move(me.x, me.y, me.tx, me.ty, me.goSeat ?? me.seat, force);
}
function rideStep(a: Actor, dt: number) {
  if (!a.arrive) return false;
  const r = stepArrival(a.arrive, dt, now(), (p) => { parked.push(p); if (parked.length > 6) parked.shift(); }, a.c);
  a.x = r.x; a.y = r.y; a.tx = r.x; a.ty = r.y; a.riding = r.riding;
  if (a.arrive.done) { a.tx = a.arrive.to.x; a.ty = a.arrive.to.y; a.arrive = null; a.riding = false; if (a === me) pushMove(true); }
  return true;
}
function arriveBy(kind: ArrivalKind) {
  me.arrive = startArrival(kind, { x: me.x, y: me.y }, now());
  me.x = me.arrive.bx; me.y = me.arrive.by;
  net.emo(kind);
  if (kind === 'arr_xeom') setTimeout(() => sayOn(me, 'Cảm ơn anh tài xế nha!'), 2500);
}

// ---------- update
function update(dt: number) {
  const riding = rideStep(me, dt);
  const there = !riding && step(me, dt, 130);
  if (riding) { /* still arriving */ } else if (there && me.goSeat !== null) { me.seat = me.goSeat; me.goSeat = null; pushMove(true); } else pushMove();
  if (there && me.pending) { const k = me.pending; me.pending = null; arrived(k); }
  if (glowIn && now() - glowIn > 600 && !$('lookov').classList.contains('on')) glowOut();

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
  for (const p of peers.values()) if (!rideStep(p, dt)) step(p, dt, 160);
  catStep(dt);
  if (trungthu()) {
    nextParade -= dt;
    if (!parade && nextParade <= 0) { parade = newParade(); }
    if (parade) {
      if (now() - parade.sayAt > 5000 && parade.x > 200) sayOn(parade, pick(PARADE_SONGS));
      if (!updateParade(parade, dt)) { parade = null; nextParade = rand(60, 100); }
    }
  } else parade = null;
  if (bongda()) {
    const ev = updateMatch(match, dt, now());
    if (ev === 'home') { bots.forEach((b) => !b.hidden && sayOn(b, pick(CHEERS))); sayOn(staff, 'Vàooo! Đội nhà ghi bàn!'); burst(TV.x + TV.w / 2, TV.y, 40); }
    if (ev === 'away') { bots.forEach((b) => !b.hidden && Math.random() < 0.6 && sayOn(b, pick(SIGHS))); }
    if (ev === 'ft') {
      if (match.home > match.away) { storm = newStorm(); sayOn(staff, `Đội nhà thắng ${match.home}-${match.away}! Đi bão thôi!`); bots.forEach((b) => !b.hidden && sayOn(b, 'Vô địch! Vô địch!')); }
      else sayOn(staff, match.home === match.away ? 'Hòa rồi, tiếc ghê!' : 'Thua rồi, trận sau gỡ lại!');
    }
  }
  if (storm && !updateStorm(storm, dt)) storm = null;

  // traffic
  nextBike -= dt;
  if (nextBike <= 0) {
    nextBike = rand(1.2, 4) / (currentSlot(new Date())?.traffic ?? 1);
    const dir = Math.random() < 0.5 ? 1 : -1;
    bikes.push({ x: dir > 0 ? -40 : W + 40, y: dir > 0 ? 482 : 524, dir, v: rand(140, 230), body: pick(['#B23A48', '#3B6EA8', '#E8DCC4', '#2E5E3E', '#222', '#E9C46A']), helmet: pick(['#C8342C', '#F2C230', '#3B6EA8', '#FFFFFF', '#2E8B57']), pillion: Math.random() < 0.35 });
  }
  bikes.forEach((b) => (b.x += b.dir * b.v * dt));
  bikes = bikes.filter((b) => b.x > -80 && b.x < W + 80);

  // street vendors walk right to left along the curb
  nextVendor -= dt;
  if (!vendor && nextVendor <= 0) {
    const tet = isTet(decor);
    const pool = VENDORS.filter((v) => !v.tetOnly || tet);
    const slot = currentSlot(new Date());
    const fav = slot?.vendors ? pool.filter((v) => slot.vendors!.includes(v.kind)) : [];
    const def = tet && Math.random() < 0.4 ? VENDORS.find((v) => v.tetOnly)! : fav.length && Math.random() < 0.7 ? pick(fav) : pick(pool);
    vendor = { def, x: W + 80, y: 444, say: '', sayAt: -1e9, lastCall: -1e9 };
  }
  if (vendor) {
    vendor.x -= vendor.def.speed * dt;
    if (now() - vendor.lastCall > 7500 && vendor.x > 120 && vendor.x < W - 40) { vendor.lastCall = now(); sayOn(vendor, vendor.def.call); }
    if (vendor.x < -120) { vendor = null; nextVendor = currentSlot(new Date())?.vendors ? rand(14, 28) : rand(30, 60); }
  }

  // múa lân during Tết
  if (isTet(decor)) {
    nextLion -= dt;
    if (!lion && nextLion <= 0) { lion = newLion(); sayOn(lion, 'Tùng tùng xèng! Múa lân mừng xuân!'); }
    if (lion) {
      if (lionDancing(lion) && now() - lion.sayAt > 4000) sayOn(lion, pick(['Tùng tùng xèng!', 'Năm mới an khang!', 'Lân vô nhà, tiền vô như nước!']));
      if (!updateLion(lion, dt)) { lion = null; nextLion = rand(70, 110); }
    }
  } else lion = null;

  if (weather().kind === 'rain') {
    while (rain.length < 180) rain.push({ x: rand(0, W), y: rand(-540, 0), v: rand(500, 700) });
    rain.forEach((r) => { r.y += r.v * dt; r.x -= r.v * dt * 0.15; if (r.y > H) { r.y = rand(-60, 0); r.x = rand(0, W + 80); } });
  } else rain.length = 0;

  if (order && now() > order.at) {
    const i = order.i; order = null;
    sayOn(staff, 'Có nước rồi, chị mang ra nè!');
    staffGo({ kind: 'deliver', cup: MENU[i].color, done: () => {
      me.dr = i; net.drink(i);
      sayOn(staff, `Ly ${MENU[i].name.toLowerCase()} của ${me.n} nè!`);
      setTimeout(() => staffGo({ kind: 'home' }), 900);
    } });
  }
  staffStep(dt);
}

// ---------- the café cat: naps, wanders, hops onto empty stools, hops off when someone wants the seat
function catStep(dt: number) {
  if (cat.seat !== null && seatTaken(cat.seat)) { sayOn(cat, 'Meo!'); cat.seat = null; cat.pose = 'walk'; cat.tx = rand(60, 900); cat.ty = rand(300, 430); }
  const dx = cat.tx - cat.x, dy = cat.ty - cat.y, d = Math.hypot(dx, dy);
  if (d > 2) { cat.pose = 'walk'; cat.dir = dx >= 0 ? 1 : -1; const s = Math.min(d, 48 * dt); cat.x += (dx / d) * s; cat.y += (dy / d) * s; return; }
  if (cat.pose === 'walk') cat.pose = cat.seat !== null ? 'sit' : 'lie';
  cat.next -= dt;
  if (cat.next > 0) return;
  cat.next = rand(10, 22);
  const r = Math.random();
  if (r < 0.35) { cat.seat = null; cat.tx = rand(60, 900); cat.ty = rand(300, 432); }
  else if (r < 0.65) {
    const free = SEATS.filter((s) => !seatTaken(s.id));
    if (free.length) { const s = pick(free); cat.seat = s.id; cat.tx = s.x; cat.ty = s.y; }
  } else if (r < 0.8) {
    const p = catFavActor() ?? [me, ...peers.values()].filter((a) => a.n)[0];
    if (p) { cat.seat = null; cat.tx = p.x + 30; cat.ty = Math.min(432, p.y + 6); }
  } else { cat.pose = 'lie'; }
}

let glowIn = 0, glowSaved = false; // inside the Glow Up shop since (ms)

// ---------- cúp điện: the street goes dark for a few minutes once an evening; candles and stories
let blackoutOn = false, blackoutWarned = 0, lightsBack = 0;
function blackoutLevel(n: number) {
  const b = blackoutNow(roomCode, Date.now());
  // power coming back: the lights flicker a few times
  if (!b && lightsBack && n - lightsBack < 1200) return Math.floor((n - lightsBack) / 150) % 2 ? 1 : 0;
  return b ? 1 : 0;
}
function blackoutTick() {
  const b = blackoutNow(roomCode, Date.now());
  if (b && !blackoutOn) {
    blackoutOn = true; $('blkc').hidden = false;
    sayOn(staff, pick(['Ủa cúp điện rồi bà con ơi! Đợi xíu em thắp nến nha!', 'Trời ơi cúp điện! Ai có chuyện gì hay kể nghe đi!']));
    const teller = bots.find((x) => x.n && x.seat !== null) ?? bots.find((x) => x.n);
    if (teller) setTimeout(() => sayOn(teller, 'Tối thui vầy, để chú kể chuyện lạ có thật cho nghe nè. Bấm vô bàn có nến nha!'), 2500);
  } else if (!b && blackoutOn) {
    blackoutOn = false; $('blkc').hidden = true; lightsBack = now();
    sayOn(staff, 'Có điện lại rồi!!'); burst(SHOP_MID, 200, 40);
    for (const x of bots.filter((y) => y.n).slice(0, 3)) setTimeout(() => sayOn(x, pick(['Yeee có điện!', 'Đang tới đoạn hay mà!', 'Hú hồn!'])), 400 + Math.random() * 900);
  } else if (!b) {
    const w = blackoutWindow(roomCode), left = w.start - Date.now();
    if (left > 0 && left < 5 * 60_000 && blackoutWarned !== w.start) { blackoutWarned = w.start; sayOn(staff, 'Nghe nói khu mình sắp cúp điện đó nha, em chuẩn bị nến rồi!'); }
  }
}
setInterval(blackoutTick, 1000);
const SHOP_MID = 560;
function drawCandles(t: number, k: number) {
  const spots = [...TABLES.map((tb) => ({ x: tb.x, y: tb.y - 24 })), { x: COUNTER.x + COUNTER.w / 2, y: COUNTER.y + 8 }];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, s] of spots.entries()) {
    const fl = 0.85 + Math.sin(t * 11 + i * 2) * 0.08 + Math.sin(t * 23 + i) * 0.05;
    const g = ctx.createRadialGradient(s.x, s.y - 6, 2, s.x, s.y - 6, 95 * fl);
    g.addColorStop(0, `rgba(255,190,110,${0.55 * k})`); g.addColorStop(0.4, `rgba(255,150,70,${0.18 * k})`); g.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = g; ctx.fillRect(s.x - 110, s.y - 116, 220, 220);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const [i, s] of spots.entries()) {
    ctx.fillStyle = '#F5EEE0'; ctx.fillRect(s.x - 3, s.y - 8, 6, 10); // the candle
    const fl = Math.sin(t * 13 + i) * 1.2;
    ctx.fillStyle = '#FFB13B'; ctx.beginPath(); ctx.ellipse(s.x + fl * 0.3, s.y - 12, 2.6, 5 + fl * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF4C2'; ctx.beginPath(); ctx.ellipse(s.x + fl * 0.3, s.y - 11, 1.2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- render
function render(t: number) {
  const w = weather(), n = now(), blk = blackoutLevel(n), dk = Math.max(darkness(), blk * 0.86);
  ctx.setTransform(DPR * view.k, 0, 0, DPR * view.k, -view.camX * DPR * view.k, 0);
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, dk, w.kind);
  if (trungthu()) drawMoon(ctx, dk);
  drawStreet(ctx);
  drawGlowHouse(ctx, t, dk, glowIn > 0);
  { const w = watching(); if (w) drawMarquee(ctx, t, w.by, w.playing); }
  if (trungthu()) drawTrungThuBack(ctx, t);
  if (bongda()) { drawFlags(ctx, t); drawTV(ctx, match, n); }
  const staffOut = staff.y > STAFF_DOOR.y - 30;
  const drawStaff = () => {
    drawPerson(ctx, { x: staff.x, y: staff.y, shirt: '#2E5E3E', apron: true, hair: '#17140F', walking: !!staff.task }, t);
    if (staff.task?.cup) drawCup(ctx, staff.x + 14, staff.y - 18, staff.task.cup);
    if (staff.task?.kind === 'bill') { ctx.fillStyle = '#FFFDF7'; ctx.fillRect(staff.x + 8, staff.y - 34, 12, 16); ctx.fillStyle = '#C46A2B'; ctx.fillRect(staff.x + 10, staff.y - 30, 8, 2); ctx.fillRect(staff.x + 10, staff.y - 26, 6, 2); }
  };
  if (!staffOut) drawStaff();
  const tet = isTet(decor);
  if (tet) drawTetBack(ctx, t);

  const ents: { y: number; f: () => void }[] = [];
  TABLES.forEach((tb, i) => ents.push({ y: tb.y - 1, f: () => { drawTable(ctx, tb); const h = heldNow(i); if (h) drawHeld(ctx, tb, h); } }));
  ents.push({ y: NOTEB.y - 40, f: () => drawNoteBoard(ctx, noteCount()) });
  if (rainNow()) ents.push({ y: 300, f: () => drawCanopy(ctx, t, canopyK) });
  SEATS.forEach((s) => ents.push({ y: s.y - 0.5, f: () => drawStool(ctx, s) }));
  const people = [me, ...bots.filter((b) => !b.hidden), ...peers.values()].filter((p) => p.n);
  parked.forEach((pk) => ents.push({ y: pk.y, f: () => drawParked(ctx, pk) }));
  for (const p of people) {
    if (p === me && glowIn) continue;
    if (p.arrive) { const a = p.arrive; ents.push({ y: p.riding ? a.by + 10 : p.y, f: () => { drawArrival(ctx, a, p.c, t, !!p.riding, faceOf(p)); if (!p.riding) drawPerson(ctx, { x: p.x, y: p.y, shirt: p.c, walking: true, face: faceOf(p) }, t); } }); continue; }
    const sit = isSitting(p);
    const emote = n - p.emoAt < 2200 ? p.emo : '';
    const walking = Math.hypot(p.tx - p.x, p.ty - p.y) > 2;
    const ja = n - (p.jumpAt ?? -1e9);
    const lift = ja < 2400 ? Math.abs(Math.sin((ja / 400) * Math.PI)) * 28 : 0;
    ents.push({ y: p.y, f: () => drawPerson(ctx, { x: p.x, y: p.y, shirt: p.c, sitting: sit && lift === 0, walking, emote: lift ? 'wave' : isEmoji(emote) ? '' : emote, hair: p.kind === 'npc' ? '#4A3A2C' : undefined, aodai: tet, lift, face: faceOf(p), raincoat: raincoatFor(p) }, t) });
    if (p.dr !== null && sit && MENU[p.dr]) {
      const s = SEATS[p.seat!], tb = TABLES[s.t];
      const cx = tb.x + (s.x - tb.x) * 0.45;
      // on the painted table the top sits higher than on the code one
      const cy = hasArt('table') ? tb.y - 27 + (s.y > tb.y ? 3 : s.y < tb.y - 10 ? -3 : 0) : tb.y - 22;
      ents.push({ y: tb.y - 0.9, f: () => drawCup(ctx, cx, cy, MENU[p.dr!].color) });
    }
  }
  ents.push({ y: cat.pose === 'sit' && cat.seat !== null ? SEATS[cat.seat].y + 0.2 : cat.y, f: () => drawCat(ctx, cat, t, n) });
  if (staffOut) ents.push({ y: staff.y, f: drawStaff });
  ents.push({ y: ALTAR.y, f: () => drawAltar(ctx, t) });
  ents.push({ y: TELLER.y, f: () => drawTeller(ctx, t) });
  ents.push({ y: NEWS.y, f: () => drawNewsStand(ctx, t, (n - newsWave) / 1000 < 1 ? (n - newsWave) / 1000 : 0) });
  ents.push({ y: BOARD.y, f: () => drawBoard(ctx, nextVN ? `VN – ${vnName(nextVN.home === 'Vietnam' ? nextVN.away : nextVN.home)} ${new Date(nextVN.at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}` : 'Xem lịch tại đây') });
  ents.push({ y: COUNTER.y + 15, f: () => drawRadio(ctx, t, radioOn) });
  { const d = new Date(), l = toLunar(d.getDate(), d.getMonth() + 1, d.getFullYear()); ents.push({ y: CAL.y - 40, f: () => drawCalendar(ctx, d.getDate(), d.getMonth() + 1, `${l.day}/${l.month} âm`) }); }
  if (currentSlot(new Date())?.id === 'acoustic') ents.push({ y: GUITAR.y, f: () => drawGuitarist(ctx, t, n - strumAt < 5200) });
  ents.push({ y: 350, f: () => drawTree(ctx) });
  ents.sort((a, b) => a.y - b.y).forEach((e) => e.f());

  if (vendor) drawVendor(ctx, vendor.def.kind, vendor.x, vendor.y, t);
  if (lion) drawLion(ctx, lion, t, n);
  if (parade) drawParade(ctx, parade, t);
  bikes.forEach((b) => drawBike(ctx, b, dk, rainNow()));
  if (storm) drawStorm(ctx, storm, t);

  if (w.kind !== 'sun') { ctx.fillStyle = w.kind === 'rain' ? 'rgba(40,50,64,.26)' : 'rgba(70,74,80,.16)'; ctx.fillRect(0, 0, W, H); }
  else if (dk < 0.1) { ctx.fillStyle = 'rgba(255,200,120,.06)'; ctx.fillRect(0, 0, W, H); }
  if (dk > 0) { ctx.fillStyle = `rgba(12,14,30,${dk})`; ctx.fillRect(0, 0, W, H); }
  if (blk < 0.5) drawNightLights(ctx, dk, t);
  if (blk > 0) drawCandles(t, blk);
  if (dk > 0.15 && blk < 0.5) { drawGlowHouse(ctx, t, dk, glowIn > 0, true); const w = watching(); if (w) drawMarquee(ctx, t, w.by, w.playing); } // the neon stays bright at night
  if (rain.length) {
    ctx.strokeStyle = 'rgba(210,225,240,.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
    rain.forEach((r) => { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + 3, r.y - 14); }); ctx.stroke();
  }

  if (tet) drawTetFront(ctx, frameDt, dk, t);
  drawBits(ctx, frameDt);
  drawSpots(t, n);
  const shakeAge = n - (me.shakeAt ?? -1e9);
  if (shakeAge < 2300) drawShake(ctx, me.x, me.y - 60, shakeAge);
  if (reveal) {
    const age = n - reveal.at;
    if (age > 2600) reveal = null;
    else for (const [id, p] of Object.entries(reveal.picks)) {
      const a = id === 'staff' ? null : actorOf(id);
      if (a) drawHandBadge(ctx, p, a.x, (isSitting(a) ? a.y - 10 : a.y) - 90, age, reveal.out.has(id));
    }
  }
  for (const p of people) {
    if (p === me && glowIn) continue;
    const head = (isSitting(p) ? p.y - 10 : p.y) - 64;
    if (isEmoji(p.emo)) drawEmoji(ctx, p.emo, p.x, head, n - p.emoAt);
    if ((p === me && ptt.recording) || (p.talkUntil ?? 0) > n) drawTalking(ctx, p.x + 22, head + 6, t);
  }
  for (const p of people) drawNameTag(ctx, p.x, p.y, p.kind === 'me' ? `${p.n} (bạn)` : p.n, p.kind);
  for (const p of people) drawBubble(ctx, p.x, (isSitting(p) ? p.y - 10 : p.y) - 70, p.say, n - p.sayAt);
  // camera bubbles above heads
  for (const a of [me, ...peers.values()]) {
    const v = cams.videos.get(a === me ? 'me' : a.id); if (!v || a.hidden || a.arrive) continue;
    drawCamBubble(ctx, v, a.x, (isSitting(a) ? a.y - 10 : a.y) - 98);
  }
  drawBubble(ctx, staff.x, staff.y - 70, staff.say, n - staff.sayAt);
  drawBubble(ctx, cat.x + 14, cat.y - 34, cat.say, n - cat.sayAt);
  drawBubble(ctx, teller.x, teller.y - 90, teller.say, n - teller.sayAt);
  drawBubble(ctx, newsman.x, newsman.y - 62, newsman.say, n - newsman.sayAt);
  drawBubble(ctx, guitarist.x, guitarist.y - 66, guitarist.say, n - guitarist.sayAt);
  // the cat's wish, and a bowl or a ball of yarn while being looked after
  { const ic = catNeedIcon(); if (ic) { ctx.font = '14px serif'; ctx.textAlign = 'center'; ctx.globalAlpha = 0.6 + Math.sin(t * 4) * 0.3; ctx.fillText(ic, cat.x, cat.y - 34 + Math.sin(t * 3) * 2); ctx.globalAlpha = 1; } }
  if (catFx && n - catFx.at < 6000) {
    if (catFx.kind === 'bowl') { ctx.fillStyle = '#C8342C'; ctx.beginPath(); ctx.ellipse(cat.x + 16, cat.y + 2, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#C9A27A'; ctx.beginPath(); ctx.ellipse(cat.x + 16, cat.y, 6, 2, 0, 0, Math.PI * 2); ctx.fill(); }
    else { const k = (n - catFx.at) / 1000, yx = cat.x + Math.sin(k * 3) * 30; ctx.fillStyle = '#C46A2B'; ctx.beginPath(); ctx.arc(yx, cat.y - 2 - Math.abs(Math.sin(k * 6)) * 6, 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#8A3A1A'; ctx.lineWidth = 1; ctx.stroke(); cat.tx = yx; cat.ty = cat.y; }
  }
  // DZÔ! over a table when everyone has clinked
  if (dzoAt && n - dzoAt.at < 1800) {
    const k = (n - dzoAt.at) / 1800;
    ctx.save(); ctx.globalAlpha = 1 - k; ctx.font = `800 ${28 + k * 10}px Quicksand, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = '#FFFDF7'; ctx.strokeText('DZÔ!', dzoAt.x, dzoAt.y - k * 20);
    ctx.fillStyle = '#C46A2B'; ctx.fillText('DZÔ!', dzoAt.x, dzoAt.y - k * 20); ctx.restore();
  }
  if (lion) drawBubble(ctx, lion.x - 10, LION_Y - 120, lion.say, n - lion.sayAt);
  if (parade) drawBubble(ctx, parade.x - 90, 340, parade.say, n - parade.sayAt);
  drawRadial();
  if (vendor) drawBubble(ctx, vendor.x, vendor.y - 110, vendor.say, n - vendor.sayAt);
  if (order) {
    const pct = 1 - (order.at - n) / order.dur;
    ctx.fillStyle = '#FFFDF7'; ctx.beginPath(); ctx.roundRect(COUNTER.x + 15, COUNTER.y - 70, 100, 8, 4); ctx.fill();
    ctx.fillStyle = '#C46A2B'; ctx.beginPath(); ctx.roundRect(COUNTER.x + 15, COUNTER.y - 70, 100 * pct, 8, 4); ctx.fill();
  }
}

function chips() {
  const d = new Date(), w = weather();
  const lu = toLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
  $('clock').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${lu.day}/${lu.month} âm`;
  const sl = currentSlot(d), nx = nextSlot(d), ev = $('evc');
  ev.hidden = false;
  ev.textContent = sl ? `${sl.icon} ${sl.name}` : nx ? `Sắp tới ${nx.from}:00 ${nx.icon} ${nx.name}` : '🌙 Hết sự kiện hôm nay';
  ev.classList.toggle('live', !!sl);
  if (sl && sl.id !== lastSlot && me.n) sayOn(staff, `${sl.icon} Tới giờ ${sl.name.toLowerCase()} rồi!`);
  lastSlot = sl?.id ?? '';
  const sky = skyLabel(override !== 'auto' ? { ...w, code: undefined } : w, darkness() > 0.3);
  $('wx').textContent = `${w.city} · ${sky} · ${w.tempC}°C${override !== 'auto' ? ' (thử)' : !isHost && roomW ? ' · theo chủ phòng' : ''}`;
  const tc = $('tetc'), cd = countdownText();
  tc.hidden = !cd || !isTet(decor) && !cd.startsWith('Còn');
  tc.textContent = cd;
  const ppl = $('ppl');
  if (!net.enabled) ppl.textContent = 'Chơi một mình (chưa có máy chủ)';
  else if (net.failing) ppl.textContent = 'Không kết nối được máy chủ';
  else if (net.status !== 'online') ppl.textContent = 'Đang kết nối…';
  else ppl.textContent = peers.size ? `${peers.size + 1} người trong phòng` : 'Chỉ có bạn trong phòng';
}

let last = now(), acc = 0, frameDt = 0.016;
function loop(t: number) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t; frameDt = dt;
  update(dt); slideTables(dt); rainStep(dt); follow(dt); render(t / 1000); scrollHint();
  acc += dt; if (acc > 5) { acc = 0; chips(); }
  requestAnimationFrame(loop);
}

// camera: follow me on phones unless the player just dragged the street
function follow(dt: number) {
  if (!view.mobile) { view.camX = 0; return; }
  const vw = viewW(), maxX = W - vw;
  if (now() > view.freeUntil || me.goSeat !== null || Math.hypot(me.tx - me.x, me.ty - me.y) > 4) {
    const target = Math.max(0, Math.min(maxX, me.x - vw / 2));
    view.camX += (target - view.camX) * Math.min(1, dt * 4);
  }
  view.camX = Math.max(0, Math.min(maxX, view.camX));
}
// a thin bar along the bottom showing which part of the street is on screen
function scrollHint() {
  if (!view.mobile) return;
  const cssW = cv.clientWidth, cssH = cv.clientHeight, vw = viewW();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bw = cssW - 40, x0 = 20, y = cssH - 8;
  ctx.fillStyle = 'rgba(232,220,196,.35)'; ctx.beginPath(); ctx.roundRect(x0, y, bw, 4, 2); ctx.fill();
  ctx.fillStyle = 'rgba(232,220,196,.9)'; ctx.beginPath(); ctx.roundRect(x0 + (view.camX / W) * bw, y, (vw / W) * bw, 4, 2); ctx.fill();
}

// ---------- input on the canvas
function toWorld(e: PointerEvent) { const r = cv.getBoundingClientRect(); return { x: view.camX + (e.clientX - r.left) / view.k, y: (e.clientY - r.top) / view.k }; }
// Phones: a drag pans the street, a short touch is a tap. Desktop: act on press, as before.
let drag: { x: number; cam: number; moved: boolean; id: number } | null = null;
cv.addEventListener('pointerdown', (e) => {
  if (!view.mobile) return tap(e);
  drag = { x: e.clientX, cam: view.camX, moved: false, id: e.pointerId };
});
cv.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(dx) > 10) { drag.moved = true; try { cv.setPointerCapture(e.pointerId); } catch { /* fine */ } }
  if (drag.moved) { view.camX = Math.max(0, Math.min(W - viewW(), drag.cam - dx / view.k)); view.freeUntil = now() + 6000; }
});
cv.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d && !d.moved && e.pointerId === d.id) tap(e); });
cv.addEventListener('pointercancel', () => { drag = null; });
// ---------- what can be clicked: the same places tap() answers to, for hover outlines and hint glows
interface Spot { x0: number; y0: number; x1: number; y1: number; label: string; kind: 'place' | 'person' }
function hotspots(): Spot[] {
  const r = (x0: number, y0: number, x1: number, y1: number, label: string, kind: Spot['kind'] = 'place'): Spot => ({ x0, y0, x1, y1, label, kind });
  const out: Spot[] = [];
  if (me.n && !me.arrive && !glowIn) { const hy = (isSitting(me) ? me.y - 10 : me.y) - 44; out.push(r(me.x - 20, hy - 20, me.x + 20, me.y + 6, 'Bạn: vẫy tay, cụng ly, chơi game…', 'person')); }
  out.push(r(CAL.x - 16, CAL.y - 44, CAL.x + 16, CAL.y + 2, 'Lịch âm hôm nay'));
  out.push(r(NOTEB.x - 24, NOTEB.y - 34, NOTEB.x + 24, NOTEB.y + 4, 'Bảng lời nhắn'));
  for (const a of [...peers.values(), ...bots]) if (!a.hidden && a.n) { const top = (isSitting(a) ? a.y - 10 : a.y) - 62; out.push(r(a.x - 16, top, a.x + 16, a.y + 4, a.n, 'person')); }
  if (currentSlot(new Date())?.id === 'acoustic') out.push(r(GUITAR.x - 24, GUITAR.y - 62, GUITAR.x + 24, GUITAR.y + 6, 'Nghe anh đàn'));
  out.push(r(RADIO.x - 20, RADIO.y - 32, RADIO.x + 20, RADIO.y + 4, 'Đài radio'));
  out.push(r(BOARD.x - 26, BOARD.y - 60, BOARD.x + 26, BOARD.y + 6, 'Lịch bóng đá'));
  out.push(r(NEWS.x - 18, NEWS.y - 60, NEWS.x + 44, NEWS.y + 8, 'Mua báo'));
  out.push(r(ALTAR.x - 30, ALTAR.y - 70, ALTAR.x + 30, ALTAR.y + 10, 'Xin xăm'));
  out.push(r(TELLER.x - 55, TELLER.y - 80, TELLER.x + 35, TELLER.y + 10, 'Xem bói, tình duyên'));
  if (watching()) out.push(r(MARQUEE.x0, MARQUEE.y0, MARQUEE.x1, MARQUEE.y1, 'Xem chung'));
  { const G = glowBox(); out.push(r(G.x0, G.sign[1] - 4, G.x1, G.y + 4, 'Tiệm Glow Up: đổi diện mạo')); }
  out.push(r(COUNTER.x - 20, COUNTER.y - 40, COUNTER.x + COUNTER.w + 20, COUNTER.y + COUNTER.h + 20, 'Gọi món'));
  out.push(r(cat.x - 24, cat.y - 44, cat.x + 24, cat.y + 6, 'Mèo quán'));
  TABLES.forEach((t, i) => out.push(r(t.x - 34, t.y - (blackoutOn ? 60 : 40), t.x + 34, t.y + 4, blackoutOn ? '🕯️ Nghe kể chuyện' : `Bàn ${i + 1}`)));
  if (vendor) out.push(r(vendor.x - 60, 360, vendor.x + 60, 460, 'Gánh hàng rong'));
  return out;
}
let hover: Spot | null = null, hint: { s: Spot; at: number } | null = null, hintNext = 0;
const inSpot = (s: Spot, x: number, y: number) => x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1;
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || drag?.moved) return;
  const p = toWorld(e);
  hover = hotspots().find((s) => inSpot(s, p.x, p.y)) ?? null;
  cv.style.cursor = hover ? 'pointer' : '';
});
cv.addEventListener('pointerleave', () => { hover = null; cv.style.cursor = ''; });
// hover: a glowing outline and a name tag; every few seconds one place glows by itself as a hint
function drawSpots(t: number, n: number) {
  if (!hover && n > hintNext && me.n) {
    const places = hotspots().filter((s) => s.kind === 'place' && !s.label.startsWith('Bàn'));
    if (places.length) hint = { s: pick(places), at: n };
    hintNext = n + 6500 + Math.random() * 4000;
  }
  const one = (s: Spot, k: number, tag: boolean) => {
    const pad = 4, w = s.x1 - s.x0 + pad * 2, h = s.y1 - s.y0 + pad * 2;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.shadowColor = '#FFE27A'; ctx.shadowBlur = 12;
    ctx.strokeStyle = '#FFE27A'; ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 30;
    rr(ctx, s.x0 - pad, s.y0 - pad, w, h, 10); ctx.stroke();
    ctx.setLineDash([]); ctx.shadowBlur = 0;
    if (tag) {
      ctx.font = `700 11px ${FONT}`; const tw = ctx.measureText(s.label).width + 16, tx = Math.max(4, Math.min(W - tw - 4, (s.x0 + s.x1) / 2 - tw / 2)), ty = Math.max(4, s.y0 - pad - 24);
      ctx.fillStyle = '#17140Fe6'; rr(ctx, tx, ty, tw, 19, 9); ctx.fill();
      ctx.fillStyle = '#FFE27A'; ctx.textAlign = 'left'; ctx.fillText(s.label, tx + 8, ty + 13.5);
    }
    ctx.restore();
  };
  if (hover) one(hover, 0.75 + 0.25 * Math.sin(t * 6), true);
  else if (hint) {
    const age = n - hint.at;
    if (age > 1800) hint = null;
    else one(hint.s, Math.sin((age / 1800) * Math.PI), age > 300 && age < 1500);
  }
}
function tap(e: PointerEvent) {
  if (!me.n || me.arrive) return;
  const p = toWorld(e);
  if (radial) {
    const hit = radialRects().find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    radial = null;
    if (hit) { if (hit.item.off) sayOn(staff, `Cần ít nhất 2 người ngồi cùng bàn mới chơi ${hit.item.label.toLowerCase()} được nha!`); else doRadial(hit.item.k); return; }
  }
  const headY = (isSitting(me) ? me.y - 10 : me.y) - 44;
  if (Math.abs(p.x - me.x) < 20 && p.y > headY - 20 && p.y < me.y + 6) { radial = { at: now(), items: radialItems() }; if (me.seat !== null) preloadSegmenter(); return; }
  if (Math.abs(p.x - CAL.x) < 16 && p.y > CAL.y - 44 && p.y < CAL.y + 2) { openCalendar(); return; }
  if (Math.abs(p.x - NOTEB.x) < 24 && p.y > NOTEB.y - 34 && p.y < NOTEB.y + 4) { openNotes(); return; }
  const other = [...peers.values(), ...bots].find((a) => !a.hidden && a.n && Math.abs(p.x - a.x) < 16 && p.y > (isSitting(a) ? a.y - 10 : a.y) - 62 && p.y < a.y + 4);
  if (other) { personMenu(other); return; }
  if (currentSlot(new Date())?.id === 'acoustic' && Math.abs(p.x - GUITAR.x) < 24 && p.y > GUITAR.y - 62 && p.y < GUITAR.y + 6) {
    if (now() - strumAt > 5200) { strumAt = now(); strum(); sayOn(guitarist, pick(['Bài này anh mới viết hôm qua nè!', 'Nghe chill hông em?', 'Tặng cả quán một đoạn nha!'])); }
    return;
  }
  if (Math.abs(p.x - RADIO.x) < 20 && p.y > RADIO.y - 32 && p.y < RADIO.y + 4) { sayOn(staff, 'Muốn nghe đài nào, chọn đi nè!'); openRadio(); return; }
  if (Math.abs(p.x - BOARD.x) < 26 && p.y > BOARD.y - 60 && p.y < BOARD.y + 6) { openFootball(); return; }
  if (p.x > NEWS.x - 18 && p.x < NEWS.x + 44 && p.y > NEWS.y - 60 && p.y < NEWS.y + 8) { newsWave = now(); sayOn(newsman, pick(['Báo đây báo đây, tin mới nóng hổi!', 'Mua tờ báo đọc chơi con!', 'Báo sáng nay có tin hay lắm nè!'])); setTimeout(openNews, 500); return; }
  if (Math.abs(p.x - ALTAR.x) < 30 && p.y > ALTAR.y - 70 && p.y < ALTAR.y + 10) { goDo('xam', ALTAR.x + 34, ALTAR.y + 22); return; }
  if (Math.abs(p.x - TELLER.x + 10) < 45 && p.y > TELLER.y - 80 && p.y < TELLER.y + 10) { goDo('bai', TELLER.x - 52, TELLER.y + 26); return; }
  if (blackoutOn && TABLES.some((tb) => Math.abs(p.x - tb.x) < 34 && p.y > tb.y - 60 && p.y < tb.y + 4) && !SEATS.some((s) => Math.hypot(p.x - s.x, p.y - s.y) < 16)) { openStories(); return; }
  if (watching() && p.x > MARQUEE.x0 && p.x < MARQUEE.x1 && p.y > MARQUEE.y0 && p.y < MARQUEE.y1) { openWatch(); return; }
  const GLOW = glowBox();
  if (p.x > GLOW.x0 && p.x < GLOW.x1 && p.y > GLOW.sign[1] - 4 && p.y < GLOW.y + 4 && !glowIn) { sayOn(me, pick(['Đi glow up cái nè!', 'Đổi vibe xíu cho slay!', 'Vô tiệm makeover cái đã!'])); goDo('glow', GLOW.x, GLOW.y + 10); return; }
  if (lion && Math.abs(p.x - lion.x) < 70 && p.y > LION_Y - 90 && p.y < LION_Y + 10) {
    sayOn(me, 'Lì xì lấy hên nè!'); net.say('Lì xì lân lấy hên nè!');
    lion.bowAt = now(); burst(lion.x - 10, LION_Y - 70, 30);
    const l = lion; setTimeout(() => sayOn(l, 'Năm mới phát tài, vạn sự như ý!'), 600);
    return;
  }
  me.pending = null;
  if (p.x > COUNTER.x - 20 && p.x < COUNTER.x + COUNTER.w + 20 && p.y > COUNTER.y - 40 && p.y < COUNTER.y + COUNTER.h + 20) return openMenu();
  if (Math.hypot(p.x - cat.x, p.y - cat.y + (cat.pose === 'sit' ? 20 : 8)) < 26) { cat.heartAt = now(); sayOn(cat, pick(['Meo~', 'Meoo', 'Rừ rừ…'])); catMenu(); return; }
  { const tb = TABLES.findIndex((t) => Math.abs(p.x - t.x) < 34 && p.y > t.y - 40 && p.y < t.y + 4); if (tb >= 0 && !SEATS.some((s) => s.t === tb && Math.hypot(p.x - s.x, p.y - s.y) < 16)) { tableMenu(tb); return; } }
  if (bongda() && p.x > TV.x - 6 && p.x < TV.x + TV.w + 6 && p.y > TV.y - 6 && p.y < TV.y + TV.h + 14) { const l = pick(CHEERS); sayOn(me, l); net.say(l); return; }
  if (vendor && Math.abs(p.x - vendor.x) < 60 && p.y > 360) {
    sayOn(me, vendor.def.buy); net.say(vendor.def.buy);
    const v = vendor; setTimeout(() => { if (vendor === v) sayOn(v, v.def.kind === 'veso' ? 'Kết quả chiều nay đây con, dò đi!' : v.def.reply); }, 1200);
    if (v.def.kind === 'veso') setTimeout(openLottery, 900);
    return;
  }
  let best: (typeof SEATS)[number] | null = null, bd = 26;
  for (const s of SEATS) { const d = Math.hypot(p.x - s.x, p.y - (s.y - 14)); if (d < bd && !seatTaken(s.id, me)) { bd = d; best = s; } }
  if (best) { me.seat = null; me.goSeat = best.id; me.tx = best.x; me.ty = best.y; }
  else { me.seat = null; me.goSeat = null; walkTo(me, p.x, p.y); }
  pushMove(true);
}

// ---------- dialogs
const show = (id: string, on: boolean) => $(id).classList.toggle('on', on);
// Open a dialog and replay its entrance animation.
function replay(id: string) {
  const ov = $(id), d = ov.querySelector('.dlg');
  d?.classList.remove('reveal'); void (d as HTMLElement | null)?.offsetWidth; d?.classList.add('reveal');
  ov.classList.add('on');
}
document.querySelectorAll<HTMLElement>('.ov:not(.light):not(#photoov):not(#hello)').forEach((ov) => ov.addEventListener('click', (e) => { if (e.target === ov) ov.classList.remove('on'); }));
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('.ov')!.classList.remove('on')));
function openMenu() {
  const w = weather(), ul = $('menul');
  ul.textContent = '';
  MENU.forEach((m, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    if (m.only === 'trungthu' && !trungthu()) return; // seasonal items only show in season
    const ok = !m.only || m.only === 'trungthu' || (m.only === 'hot' && w.tempC >= 33) || (m.only === 'rain' && w.kind === 'rain');
    b.disabled = !ok || !!order;
    const a = document.createElement('span'); a.textContent = m.name;
    if (m.only) { const s = document.createElement('small'); s.textContent = m.only === 'hot' ? 'Chỉ bán khi trời trên 33°C' : m.only === 'rain' ? 'Chỉ bán khi trời mưa' : 'Món mùa Trung thu'; a.appendChild(s); }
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
function openBill() {
  if (me.dr === null || staff.task) return;
  sayOn(staff, 'Dạ, chị ra tính tiền liền!');
  staffGo({ kind: 'bill', done: () => { sayOn(staff, 'Dạ tính tiền nha!'); showBill(); } });
}
function showBill() {
  if (me.dr === null) return;
  const m = MENU[me.dr];
  $('billt').textContent = `${m.name} · ${m.price}.000đ. Bạn ủng hộ quán hay để quán mời?`;
  $('billn').textContent = '';
  replay('billov');
}
$('donb').addEventListener('click', () => { $('billn').textContent = 'Cảm ơn bạn! Mã QR ủng hộ (VietQR/Momo) sẽ được gắn ở bước tiếp theo.'; });
$('freeb').addEventListener('click', () => {
  show('billov', false); sayOn(staff, 'Bill này quán mời nha! Lần sau ghé tiếp nha!');
  me.dr = null; net.drink(null);
  setTimeout(() => staffGo({ kind: 'home' }), 1200);
});
document.querySelector('#billov')!.addEventListener('click', (e) => { if (e.target === e.currentTarget && !staff.task && staff.y > STAFF_DOOR.y - 30) staffGo({ kind: 'home' }); });

// ---------- chat and emotes
$('chatf').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = $<HTMLInputElement>('msg'), v = inp.value.trim();
  if (!v || !me.n) return;
  sayOn(me, v); net.say(v); inp.value = '';
});

// ---------- emoji reactions
initWatch({ online: () => net.online, send: (op, id, pos) => net.yt(op, id, pos), queue: (op, id) => net.ytq(op, id), myId: () => (net.online ? myId : 'me'), isHost: () => isHost || !net.online, myName: () => me.n, react: (k) => { if (!me.n) return; me.emo = k as EmoteKind; me.emoAt = now(); net.emo(k as EmoteKind); } }, (line) => sayOn(staff, line));
// offline there is no server to keep the poll: keep it here
let localPoll: import('../../shared/protocol').Poll | null = null;
initFood({
  online: () => net.online, roll: (seed, pool) => net.roll(seed, pool), myId: () => (net.online ? myId : 'me'), myName: () => me.n, isHost: () => isHost || !net.online, say: (line) => { sayOn(me, line); net.say(line); },
  poll: (op, a) => {
    if (net.online) { net.poll(op, a); return; }
    if (op === 'new') localPoll = { id: String(Date.now()), q: a?.q ?? '', opts: a?.opts ?? [], votes: {}, names: {}, by: me.n, byId: 'me', open: true, at: Date.now() };
    else if (localPoll && op === 'vote' && localPoll.open) { localPoll.votes.me = a?.i ?? 0; localPoll.names.me = me.n; for (const b of bots) if (b.n && Math.random() < 0.8) { localPoll.votes[b.n] = Math.floor(Math.random() * localPoll.opts.length); localPoll.names[b.n] = b.n; } }
    else if (localPoll && op === 'close') localPoll.open = false;
    onPoll(localPoll ? { ...localPoll, votes: { ...localPoll.votes } } : null);
  },
});
void openFood;
initStories({ news: () => feedApi<{ items: { title: string; link: string; paper: string }[] }>('/api/strange'), told: (st) => { const line = `Đang nghe ${st.teller.toLowerCase()} kể: "${st.title}" 🕯️`; sayOn(me, line); net.say(line); } });
$('blkc').addEventListener('click', () => openStories());
const emojiBar = $('emojis');
for (const k of EMOJIS) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = EMOJI[k].g; b.setAttribute('aria-label', EMOJI[k].label); b.title = EMOJI[k].label;
  b.addEventListener('click', () => {
    if (!me.n) return;
    me.emo = k; me.emoAt = now(); net.emo(k);
    if (k === 'party') burst(me.x, me.y - 70, 24);
  });
  emojiBar.appendChild(b);
}
void EMOJI_MS;

// ---------- push-to-talk
const ptt = new PushToTalk();
const micb = $<HTMLButtonElement>('micb'), miclbl = $('miclbl');
let micTimer = 0, micArmed = false;
navigator.permissions?.query({ name: 'microphone' as PermissionName }).then((st) => { micArmed = st.state === 'granted'; }, () => {});
async function micDown(e: Event) {
  e.preventDefault();
  if (!me.n || ptt.recording) return;
  if (!micArmed) { micArmed = await ensurePermission('microphone'); return; } // first time: just ask
  if (!(await ptt.start())) { micArmed = false; return; }
  micb.classList.add('rec');
  const t0 = now();
  micTimer = window.setInterval(() => { miclbl.textContent = `Đang nói… ${Math.floor((now() - t0) / 1000)}s`; }, 250);
  miclbl.textContent = 'Đang nói… 0s';
}
async function micUp() {
  if (!ptt.recording) return;
  clearInterval(micTimer); micb.classList.remove('rec'); miclbl.textContent = 'Đang gửi…';
  const clip = await ptt.stop();
  miclbl.textContent = 'Giữ để nói';
  if (!clip) { sayOn(staff, ptt.tooBig ? 'Đoạn nói hơi dài, nói ngắn lại chút nha!' : 'Giữ nút lâu hơn chút rồi nói nha!'); return; }
  if (!net.online) { sayOn(me, clip.text || '🎤 …'); sayOn(staff, 'Đang mất kết nối máy chủ nên bạn bè chưa nghe được, chờ xíu nha!'); return; }
  sayOn(me, clip.text || '🎤 …');
  net.voice(clip.audio, clip.text, clip.ms);
}
ptt.onAutoStop = () => { void micUp(); };
micb.addEventListener('pointerdown', micDown);
micb.addEventListener('pointerup', micUp);
micb.addEventListener('pointercancel', micUp);
micb.addEventListener('pointerleave', micUp);
micb.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('blur', () => { void micUp(); });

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
$<HTMLSelectElement>('decsel').addEventListener('change', (e) => { decor = (e.target as HTMLSelectElement).value as DecorMode; chips(); });

// ---------- who is who (for games)
type Talker = { say: string; sayAt: number; n?: string; x?: number; y?: number };
function talker(id: string): Talker | null {
  if (id === 'me' || id === myId) return me;
  if (id === 'staff') return staff;
  return peers.get(id) ?? bots.find((b) => b.id === id) ?? null;
}
const actorOf = (id: string): Actor | null => (id === 'me' || id === myId ? me : peers.get(id) ?? bots.find((b) => b.id === id) ?? null);
const nameOf = (id: string) => talker(id)?.n ?? 'ai đó';
// People seated at my table, me included (real players online, NPCs offline).
function tablemates(): string[] {
  if (me.seat === null) return [];
  const grp = groupOfTable(SEATS[me.seat].t);
  const onT = (a: Actor) => a.seat !== null && a.goSeat === null && grp.includes(SEATS[a.seat].t);
  if (net.online) return [myId, ...[...peers.values()].filter(onT).map((a) => a.id)];
  return ['me', ...bots.filter((b) => !b.hidden && onT(b)).map((b) => b.id)];
}

// ---------- oẳn tù tì: losers drop out, winners replay until one champion
const rpsPanel = new RpsPanel();
let reveal: { at: number; picks: Record<string, RpsPick>; out: Set<string> } | null = null;
let localRps: { ids: string[]; round: number; mine: RpsPick | null } | null = null;
function onRpsRound(ids: string[], ms: number, round: number, local: boolean) {
  const meKey = local ? 'me' : myId;
  if (round === 1) sayOn(staff, 'Oẳn tù tì ra cái gì ra cái này!');
  if (!ids.includes(meKey)) return;
  rpsPanel.open(ms, round, ids.length, (p) => { if (local && localRps) localRps.mine = p; else net.rpsPick(p); });
}
function onRpsResult(picks: Record<string, RpsPick>, winners: string[], champion: string | null, draw: boolean) {
  rpsPanel.close();
  const out = new Set(draw ? [] : Object.keys(picks).filter((id) => !winners.includes(id)));
  reveal = { at: now(), picks, out };
  setTimeout(() => {
    if (draw) sayOn(staff, 'Hòa rồi, oẳn lại nha!');
    else if (champion) {
      const a = actorOf(champion);
      if (a) { a.jumpAt = now(); sayOn(a, 'Yeah! Thắng rồi!'); burst(a.x, a.y - 60); }
      sayOn(staff, `${nameOf(champion)} vô địch oẳn tù tì!`);
    } else sayOn(staff, `Còn ${winners.length} người, oẳn tiếp!`);
  }, 900);
}
function startRps() {
  const mates = tablemates();
  if (mates.length < 2) { sayOn(staff, 'Cần ít nhất 2 người ngồi cùng bàn mới oẳn tù tì được nha!'); return; }
  if (net.online) { net.rpsStart(); return; }
  localRps = { ids: mates, round: 0, mine: null };
  localRound();
}
function localRound() {
  const g = localRps;
  if (!g) return;
  g.round += 1; g.mine = null;
  onRpsRound(g.ids, PICK_MS, g.round, true);
  setTimeout(() => {
    const picks: Record<string, RpsPick> = {};
    for (const id of g.ids) picks[id] = id === 'me' ? g.mine ?? randomPick() : randomPick();
    const o = resolveLocal(g.ids, picks);
    onRpsResult(picks, o.winners, o.champion, o.draw);
    if (o.champion) { localRps = null; return; }
    if (!o.draw) g.ids = o.winners;
    setTimeout(localRound, 2600);
  }, PICK_MS + 200);
}

// ---------- radial menu around my character
interface RItem { k: string; label: string; off?: boolean }
let radial: { at: number; items: RItem[] } | null = null;
function radialItems(sub = false): RItem[] {
  const mates = tablemates().length;
  if (sub) return [
    { k: 'rps', label: 'Oẳn tù tì', off: mates < 2 },
    { k: 'g:baucua', label: 'Bầu cua (bạn làm cái)', off: mates < 2 && net.online },
    { k: 'g:caro', label: 'Cờ caro', off: mates < 2 && net.online },
    { k: 'g:noitu', label: 'Nối từ', off: mates < 2 && net.online },
    { k: 'g:hockey', label: 'Air hockey', off: mates < 2 && net.online },
    { k: 'g:dovui', label: 'Đố vui Việt Nam' },
    { k: 'g:oanquan', label: 'Ô ăn quan', off: mates < 2 && net.online },
    { k: 'g:cotuong', label: 'Cờ tướng', off: mates < 2 && net.online },
    { k: 'g:covua', label: 'Cờ vua', off: mates < 2 && net.online },
    { k: 'g:veve', label: 'Vẽ đoán chữ', off: mates < 2 && net.online },
    { k: 'g:loto', label: 'Lô tô' },
    { k: 'g:dacau', label: 'Đá cầu' },
    { k: 'g:tienlen', label: 'Tiến lên (chỉ tính hạng)', off: mates < 2 && net.online },
    { k: 'back', label: '‹ Quay lại' },
  ];
  const it: RItem[] = [{ k: 'wave', label: 'Vẫy tay' }, { k: 'cheers', label: 'Cụng ly' }, { k: 'laugh', label: 'Cười' }];
  if (overlay.running && overlay.hidden) it.push({ k: 'regame', label: 'Xem lại game' });
  else if (me.seat !== null) it.push({ k: 'games', label: 'Trò chơi ›' });
  if (me.seat !== null) it.push({ k: 'photo', label: 'Chụp hình' });
  if (me.dr !== null) it.push({ k: 'bill', label: 'Tính tiền' });
  return it;
}
// The menu is a column of pills next to my character (left side when near the right edge).
function radialRects() {
  if (!radial) return [];
  ctx.font = '700 14px Quicksand, sans-serif';
  const h = 32, gap = 6, n = radial.items.length;
  const w = Math.max(...radial.items.map((it) => ctx.measureText(it.label).width)) + 32;
  const right = me.x < W - w - 60;
  const x = right ? me.x + 28 : me.x - 28 - w;
  const head = (isSitting(me) ? me.y - 10 : me.y) - 50;
  const y0 = Math.max(8, Math.min(H - 8 - n * (h + gap), head - (n * (h + gap)) / 2));
  return radial.items.map((item, i) => ({ item, x, y: y0 + i * (h + gap), w, h, i, right }));
}
function drawRadial() {
  if (!radial) return;
  const age = now() - radial.at;
  for (const r of radialRects()) {
    const k = Math.min(1, Math.max(0, (age - r.i * 40) / 180));
    if (k <= 0) continue;
    const s = k < 1 ? 0.6 + 0.5 * k - 0.1 * k * k : 1;
    ctx.save(); ctx.translate(r.x + r.w / 2 + (1 - k) * (r.right ? -24 : 24), r.y + r.h / 2); ctx.scale(s, s); ctx.globalAlpha = k;
    const hot = r.item.k === 'photo' || r.item.k === 'games' || r.item.k === 'rps' || r.item.k.startsWith('g:');
    ctx.fillStyle = r.item.off ? '#D9D2C4' : hot ? '#C46A2B' : '#FFFDF7';
    ctx.beginPath(); ctx.roundRect(-r.w / 2, -r.h / 2, r.w, r.h, 15); ctx.fill();
    ctx.strokeStyle = '#17140F33'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = r.item.off ? '#8A8276' : hot ? '#FFFFFF' : '#17140F';
    ctx.font = '700 14px Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(r.item.label, 0, 5);
    ctx.restore();
  }
}
function doRadial(k: string) {
  radial = null;
  if (k === 'wave' || k === 'cheers' || k === 'laugh') {
    me.emo = k; me.emoAt = now(); net.emo(k as EmoteKind);
    if (k === 'cheers') { sayOn(me, me.seat !== null ? 'Một, hai, ba, dô!' : 'Dô!'); chainCheers(me); }
    if (k === 'laugh') sayOn(me, 'Haha');
  } else if (k === 'games') radial = { at: now(), items: radialItems(true) };
  else if (k === 'back') radial = { at: now(), items: radialItems() };
  else if (k === 'regame') overlay.reopen();
  else if (k === 'look') openLook();
  else if (k.startsWith('g:')) startGame(k.slice(2) as GameKind);
  else if (k === 'rps') startRps();
  else if (k === 'photo') startPhoto();
  else if (k === 'bill') openBill();
}

// ---------- table games (bầu cua, caro, nối từ, air hockey)
let clockOffset = 0, gameTable = -1;
let local: LocalGame | null = null;
const gctx = {
  get me() { return net.online ? myId : 'me'; },
  nameOf: (id: string) => (id === 'me' || id === myId ? `${me.n} (bạn)` : nameOf(id)),
  colorOf: (id: string) => (id === 'staff' ? staff.c : actorOf(id)?.c ?? '#888'),
  act: (a: unknown) => { if (local) local.act('me', a); else net.gameAct(a); },
  serverNow: () => (local ? Date.now() : Date.now() + clockOffset),
};
const overlay = new GameOverlay(gctx, (s: BaseState) => {
  const title = GAME_TITLE[s.kind];
  if (!s.winner) { sayOn(staff, `${title}: hòa!`); return; }
  if (currentSlot(new Date())?.id === 'co' && (s.kind === 'cotuong' || s.kind === 'covua')) for (const b of bots) { b.emo = 'cheers'; b.emoAt = now(); }
  const a = s.winner === 'staff' ? null : actorOf(s.winner);
  if (a) { a.jumpAt = now(); burst(a.x, a.y - 60); sayOn(a, 'Yeah! Thắng rồi!'); }
  sayOn(staff, `${gctx.nameOf(s.winner).replace(' (bạn)', '')} thắng ${title.toLowerCase()}!`);
}, (s) => {
  // Closing a 2-player game you're in counts as giving up; offline games just stop.
  if (!s || s.over) return;
  const mine = s.players.includes(gctx.me);
  if (mine && (s.kind === 'caro' || s.kind === 'hockey' || s.kind === 'oanquan' || s.kind === 'cotuong' || s.kind === 'covua')) gctx.act({ quit: true });
  else if (local) { local.stop(); local = null; overlay.close(); }
});
function startGame(kind: GameKind) {
  if (me.seat === null) { sayOn(staff, 'Ngồi vào bàn rồi mới chơi được nha!'); return; }
  if (net.online) { net.gameStart(kind); return; }
  if (local) { if (!local.s.over) { overlay.reopen(); return; } local.stop(); local = null; overlay.close(); }
  const eng = ENGINES[kind];
  let players = tablemates();
  if (players.length < eng.minPlayers) players.push('staff'); // offline: the staff joins so you can try it
  players = players.slice(0, eng.maxPlayers);
  local = new LocalGame(kind, players, players.filter((p) => p !== 'me'), (s) => {
    if (!s) { overlay.close(); local = null; return; }
    overlay.show(s);
  });
  sayOn(staff, kind === 'baucua' ? 'Bầu cua cá cọp đây! Đặt đi đặt đi!' : `Chơi ${GAME_TITLE[kind].toLowerCase()} nha!`);
}

// ---------- walking somewhere to do something
function goDo(kind: 'xam' | 'bai' | 'glow', x: number, y: number) {
  me.seat = null; me.goSeat = null; walkTo(me, x, y); me.pending = kind; pushMove(true);
}
function arrived(kind: 'xam' | 'bai' | 'glow') {
  if (kind === 'glow') { glowIn = now(); glowSaved = false; setTimeout(() => { if (glowIn) openLook(); }, 450); return; }
  if (kind === 'xam') {
    const q = todaysQue();
    if (q) { sayOn(me, `Hôm nay xin được quẻ số ${q.no} rồi`); showQue(q); return; }
    me.shakeAt = now();
    setTimeout(() => {
      const q2 = drawQue();
      store.set('vh_xam', JSON.stringify({ d: today(), no: q2.no }));
      const line = `Xin được quẻ số ${q2.no}, ${q2.rank.toLowerCase()}!`;
      sayOn(me, line); net.say(line); burst(me.x, me.y - 90, 18);
      showQue(q2);
    }, 2100);
  } else {
    sayOn(teller, 'Bài Tây hay Tarot nè con?');
    setTimeout(pickDeck, 500);
  }
}

// ---------- xin xăm (one per day)
const today = () => new Date().toDateString();
function todaysQue() {
  try { const o = JSON.parse(store.get('vh_xam') ?? 'null'); if (o && o.d === today()) return QUE.find((x) => x.no === o.no) ?? null; } catch { /* ignore */ }
  return null;
}
function showQue(q: (typeof QUE)[number]) {
  const card = renderQueCard(q, me.n || 'Khách VIAHE');
  $<HTMLCanvasElement>('xamcv').getContext('2d')!.drawImage(card, 0, 0);
  const a = $<HTMLAnchorElement>('xamsave');
  try { a.href = card.toDataURL('image/png'); a.hidden = false; } catch { a.hidden = true; }
  replay('xamov');
}

// ---------- bói bài: pick a deck (two fanned decks on the table), the teller deals three and turns them one by one
function pickDeck() {
  const box = $('cards'); box.textContent = ''; box.classList.remove('numwrap');
  $('baititle').textContent = 'Chọn bộ bài';
  for (const [k, label] of [['tay', 'Bài Tây'], ['tarot', 'Tarot'], ['so', 'Thần số học'], ['love', 'Tình duyên']] as const) {
    const d = document.createElement('button'); d.type = 'button'; d.className = 'deck ' + k;
    for (let i = 0; i < 5; i++) d.appendChild(document.createElement('i'));
    const b = document.createElement('b'); b.textContent = label; d.appendChild(b);
    d.onclick = () => { d.classList.add('chosen'); setTimeout(() => (k === 'tay' ? dealCards() : k === 'tarot' ? dealTarot() : k === 'love' ? loveForm() : numForm()), 450); };
    box.appendChild(d);
  }
  replay('baiov');
}
// ---------- bói tình duyên: two people → a heart with a %, then one card per aspect
function loveForm() {
  const box = $('cards'); box.textContent = ''; box.classList.add('numwrap');
  $('baititle').textContent = 'Bói tình duyên';
  const f = document.createElement('form'); f.className = 'numform loveform';
  const person = (who: string, keyN: string, keyD: string) => {
    const fs = document.createElement('fieldset'); const lg = document.createElement('legend'); lg.textContent = who;
    const nm = document.createElement('input'); nm.placeholder = 'Tên'; nm.maxLength = 40; nm.required = true; nm.value = store.get(keyN) ?? '';
    const dt = document.createElement('input'); dt.type = 'date'; dt.required = true; dt.value = store.get(keyD) ?? ''; dt.max = new Date().toISOString().slice(0, 10); dt.min = '1900-01-01'; dt.setAttribute('aria-label', `Ngày sinh ${who}`);
    fs.append(lg, nm, dt); return { fs, nm, dt };
  };
  const a = person('Bạn', 'vh_num_n', 'vh_num_d'), b = person('Người ấy', 'vh_love_n', 'vh_love_d');
  const heart = document.createElement('div'); heart.className = 'lovemid'; heart.textContent = '💞';
  const go = document.createElement('button'); go.className = 'btn pri'; go.type = 'submit'; go.textContent = 'Cô coi giùm tụi con';
  const note = document.createElement('p'); note.className = 'small'; note.textContent = 'Tên và ngày sinh chỉ dùng trên máy bạn, không gửi đi đâu, cả quán chỉ thấy con số %. Xem cho vui thôi nha!';
  f.append(a.fs, heart, b.fs, go, note);
  f.onsubmit = (e) => {
    e.preventDefault();
    const da = new Date(`${a.dt.value}T12:00:00`), db = new Date(`${b.dt.value}T12:00:00`);
    if (!a.nm.value.trim() || !b.nm.value.trim() || isNaN(da.getTime()) || isNaN(db.getTime())) return;
    store.set('vh_num_n', a.nm.value.trim()); store.set('vh_num_d', a.dt.value); store.set('vh_love_n', b.nm.value.trim()); store.set('vh_love_d', b.dt.value);
    loveShow(a.nm.value.trim(), b.nm.value.trim(), love({ name: a.nm.value.trim(), d: da }, { name: b.nm.value.trim(), d: db }));
  };
  box.appendChild(f);
  replay('baiov');
}
function loveShow(na: string, nb: string, r: LoveResult) {
  const box = $('cards'); box.textContent = '';
  const top = document.createElement('div'); top.className = 'lovetop';
  const names = document.createElement('p'); names.className = 'lovenames'; names.textContent = `${na} 💗 ${nb}`;
  const h = document.createElement('div'); h.className = 'loveheart';
  const pct = document.createElement('b'); pct.textContent = '0%'; h.appendChild(pct);
  const band = document.createElement('small'); band.className = 'loveband'; band.textContent = r.band;
  top.append(names, h, band); box.appendChild(top);
  const t0 = performance.now();
  const tick = (ms: number) => { const k = Math.min(1, (ms - t0) / 1600); pct.textContent = `${Math.round(r.score * (1 - (1 - k) ** 3))}%`; if (k < 1) requestAnimationFrame(tick); else { h.classList.add('done'); burst(teller.x, teller.y - 70, 24); } };
  requestAnimationFrame(tick);
  r.aspects.forEach((x, i) => {
    const c = document.createElement('div'); c.className = 'numcard lovecard' + (x.pts >= 8 ? ' good' : x.pts < 0 ? ' bad' : ''); c.style.animationDelay = `${1.7 + i * 0.35}s`;
    const lbl = document.createElement('small'); lbl.textContent = x.title;
    const vs = document.createElement('b'); vs.textContent = `${x.a}  ·  ${x.b}`;
    const p = document.createElement('p'); p.textContent = x.verdict;
    c.append(lbl, vs, p); box.appendChild(c);
  });
  const adv = document.createElement('p'); adv.className = 'loveadv'; adv.style.animationDelay = `${1.7 + r.aspects.length * 0.35}s`; adv.textContent = `Cô dặn: ${r.advice}`;
  box.appendChild(adv);
  setTimeout(() => { const line = `Bói tình duyên ra ${r.score}% nè! (${r.band.toLowerCase()})`; sayOn(me, line); net.say(line); sayOn(teller, r.score >= 78 ? 'Duyên trời định rồi đó con!' : 'Tình là do mình vun nghen con!'); }, 2000);
}
// ---------- thần số học: name + birthday → six numbers, revealed one by one
function numForm() {
  const box = $('cards'); box.textContent = ''; box.classList.add('numwrap');
  $('baititle').textContent = 'Thần số học';
  const f = document.createElement('form'); f.className = 'numform';
  const nm = document.createElement('input'); nm.placeholder = 'Họ và tên đầy đủ (theo giấy khai sinh)'; nm.maxLength = 60; nm.required = true;
  nm.value = store.get('vh_num_n') ?? '';
  const dt = document.createElement('input'); dt.type = 'date'; dt.required = true; dt.value = store.get('vh_num_d') ?? '';
  dt.max = new Date().toISOString().slice(0, 10); dt.min = '1900-01-01'; dt.setAttribute('aria-label', 'Ngày sinh');
  const go = document.createElement('button'); go.className = 'btn pri'; go.type = 'submit'; go.textContent = 'Cô xem giùm con';
  const note = document.createElement('p'); note.className = 'small'; note.textContent = 'Tên và ngày sinh chỉ dùng trên máy bạn, không gửi đi đâu. Xem cho vui thôi nha!';
  f.append(nm, dt, go, note);
  f.onsubmit = (e) => {
    e.preventDefault();
    const d = new Date(`${dt.value}T12:00:00`);
    if (!nm.value.trim() || isNaN(d.getTime())) return;
    store.set('vh_num_n', nm.value.trim()); store.set('vh_num_d', dt.value);
    numShow(numerology(nm.value, d));
  };
  box.appendChild(f);
  replay('baiov');
}
function numShow(n: Numbers) {
  const box = $('cards'); box.textContent = '';
  (Object.keys(NUM_LABEL) as (keyof Numbers)[]).forEach((k, i) => {
    const c = document.createElement('div'); c.className = 'numcard'; c.style.animationDelay = `${i * 0.35}s`;
    const big = document.createElement('b'); big.textContent = String(n[k]);
    const lbl = document.createElement('small'); lbl.textContent = NUM_LABEL[k];
    const p = document.createElement('p'); p.textContent = k === 'year' ? YEAR_MEAN[n[k]] : NUM_MEAN[n[k]];
    c.append(big, lbl, p); box.appendChild(c);
  });
  setTimeout(() => { const line = `Số chủ đạo của mình là ${n.life} nè!`; sayOn(me, line); net.say(line); sayOn(teller, 'Thần số học xem cho vui thôi nghen con!'); }, 2400);
}
function dealTarot() {
  const box = $('cards'); box.textContent = ''; box.classList.remove('numwrap');
  $('baititle').textContent = 'Tarot 3 lá';
  const cards = drawTarot(3);
  cards.forEach(({ t, rev }, i) => {
    const el = document.createElement('div'); el.className = 'card tarot' + (rev ? ' rev' : '');
    const inner = document.createElement('div'); inner.className = 'in';
    const back = document.createElement('div'); back.className = 'b';
    const face = document.createElement('div'); face.className = 'f';
    const sym = document.createElement('span'); sym.className = 'sym'; sym.textContent = t.sym;
    const nm = document.createElement('em'); nm.textContent = `${t.n}. ${t.vi}`;
    face.append(sym, nm);
    inner.append(back, face);
    const pos = document.createElement('small'); pos.textContent = `${TAROT_POS[i]}${rev ? ' · ngược' : ''}`;
    const txt = document.createElement('p'); txt.textContent = rev ? t.rev : t.up;
    el.append(inner, pos, txt);
    box.appendChild(el);
    setTimeout(() => el.classList.add('up'), 1100 + i * 1100);
  });
  setTimeout(() => {
    const line = `Rút Tarot: ${cards.map((c) => c.t.vi).join(', ')}`;
    sayOn(me, line); net.say(line); sayOn(teller, 'Lá bài chỉ để tham khảo thôi nghen!');
  }, 4400);
}
function dealCards() {
  const box = $('cards'); box.textContent = ''; box.classList.remove('numwrap');
  $('baititle').textContent = 'Bài Tây 3 lá';
  const cards = drawCards(3);
  cards.forEach((c, i) => {
    const el = document.createElement('div'); el.className = 'card';
    const inner = document.createElement('div'); inner.className = 'in';
    const back = document.createElement('div'); back.className = 'b';
    const face = document.createElement('div'); face.className = 'f' + (SUITS[c.suit].red ? ' red' : '');
    face.textContent = `${RANKS[c.rank]}${SUITS[c.suit].s}`;
    inner.append(back, face);
    const pos = document.createElement('small'); pos.textContent = POSITIONS[i];
    const txt = document.createElement('p'); txt.textContent = meaning(c);
    el.append(inner, pos, txt);
    box.appendChild(el);
    setTimeout(() => el.classList.add('up'), 1300 + i * 1100);
  });
  setTimeout(() => {
    const line = `Bói được ${cards.map((c) => `${RANKS[c.rank]}${SUITS[c.suit].s}`).join(' ')}`;
    sayOn(me, line); net.say(line); sayOn(teller, 'Năm nay hên lắm đó con!');
  }, 4600);
}

// ---------- group photo
let photoBusy = false;
function startPhoto() {
  if (me.seat === null) { sayOn(staff, 'Ngồi vào bàn rồi chụp cho đẹp nha!'); return; }
  if (net.online) { net.photoStart(); return; }
  // offline: me + NPCs at the table
  const ids = tablemates();
  photoCall('local', ids, PHOTO_COUNTDOWN_MS, true);
}
async function photoCall(session: string, ids: string[], ms: number, local = false) {
  const meKey = local ? 'me' : myId;
  sayOn(staff, 'Nhìn vô đây nè, cười lên!');
  if (!ids.includes(meKey) || photoBusy) return;
  photoBusy = true;
  preloadSegmenter();
  const allowed = await ensurePermission('camera');
  const img = await snapSelfie(ms, allowed);
  photoBusy = false;
  if (!local) { net.photoPart(session, img); return; }
  const parts: PhotoPart[] = ids.map((id) => {
    const a = actorOf(id)!;
    return { id, n: a.n, c: a.c, seat: a.seat, dr: a.dr, img: id === 'me' ? img : null };
  });
  addPhoto({ id: `local-${Date.now()}`, table: me.seat !== null ? SEATS[me.seat].t : 0, at: Date.now(), parts }, true);
}
const photos: { id: string; url: string }[] = [];
async function addPhoto(p: Photo, open: boolean) {
  if (photos.some((x) => x.id === p.id)) return;
  const w = weather();
  const canvas = await renderPhoto(p, { backdrop: backdrop(), city: w.city, weather: `${skyLabel(override !== 'auto' ? { ...w, code: undefined } : w, darkness(new Date(p.at)) > 0.3)} ${w.tempC}°C` });
  const url = canvas.toDataURL('image/jpeg', 0.9);
  photos.push({ id: p.id, url });
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'new';
  const im = document.createElement('img'); im.src = url; im.alt = 'Ảnh chụp chung';
  btn.appendChild(im); btn.addEventListener('click', () => viewPhoto(url));
  $('thumbs').prepend(btn); $('wall').hidden = false;
  if (open) viewPhoto(url);
}
function viewPhoto(url: string) {
  $<HTMLImageElement>('viewimg').src = url;
  $<HTMLAnchorElement>('viewsave').href = url;
  replay('viewov');
}
// The café as it looks right now, without people, for the photo backdrop.
function backdrop() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const b = c.getContext('2d')!;
  drawSky(b, darkness(), weather().kind); drawStreet(b);
  if (isTet(decor)) drawTetBack(b, 0);
  return c;
}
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
  if (me.n) net.join(code, me.n, me.c, me.f, token());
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

// ---------- character creator: live preview + one row per part
const LOOK_LABEL: Record<(typeof FACE_KEYS)[number], string> = { skin: 'Màu da', hair: 'Kiểu tóc', hairColor: 'Màu tóc', eyes: 'Mắt', nose: 'Mũi', mouth: 'Miệng', acc: 'Phụ kiện' };
let draft = faceFrom(me.f) ?? faceFor(me.n);
let lookAnim = 0;
function openLook(initial?: Face) {
  draft = initial ? { ...initial } : faceFrom(me.f) ?? faceFor(me.n);
  const rows = $('lookrows'); rows.textContent = '';
  for (const k of FACE_KEYS) {
    const opts = FACE_OPTS[k] as readonly string[];
    const row = document.createElement('div'); row.className = 'lrow';
    const lbl = document.createElement('span'); lbl.className = 'llbl'; lbl.textContent = LOOK_LABEL[k];
    row.appendChild(lbl);
    if (k === 'skin' || k === 'hairColor') {
      const sws = document.createElement('div'); sws.className = 'lsw';
      opts.forEach((c, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', `${LOOK_LABEL[k]} ${i + 1}`);
        b.setAttribute('aria-pressed', String(draft[k] === i));
        b.onclick = () => { draft[k] = i; sws.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); };
        sws.appendChild(b);
      });
      row.appendChild(sws);
    } else {
      const prev = document.createElement('button'), next = document.createElement('button'), val = document.createElement('b');
      prev.type = next.type = 'button'; prev.textContent = '‹'; next.textContent = '›'; prev.className = next.className = 'lstep';
      prev.setAttribute('aria-label', `${LOOK_LABEL[k]} trước`); next.setAttribute('aria-label', `${LOOK_LABEL[k]} sau`);
      const show = () => { val.textContent = opts[draft[k]]; };
      prev.onclick = () => { draft[k] = (draft[k] + opts.length - 1) % opts.length; show(); };
      next.onclick = () => { draft[k] = (draft[k] + 1) % opts.length; show(); };
      show(); row.append(prev, val, next);
    }
    rows.appendChild(row);
  }
  $('looktt').textContent = glowIn ? 'Tiệm Glow Up ✨' : 'Tạo nhân vật';
  $('looksub').textContent = glowIn ? 'Ngồi xuống ghế, đổi vibe cho slay nha. Bên cạnh là bạn trong gương đó!' : 'Chọn từng phần, nhân vật bên cạnh đổi theo.';
  $('looksave').textContent = glowIn ? 'Chốt vibe này 💅' : 'Xong';
  $('lookrnd').textContent = glowIn ? '🎲 Random một vibe' : '🎲 Ngẫu nhiên';
  replay('lookov');
  cancelAnimationFrame(lookAnim);
  const cvp = $<HTMLCanvasElement>('lookcv'), g = cvp.getContext('2d')!;
  const tick = (ms: number) => {
    if (!$('lookov').classList.contains('on')) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cvp.width, cvp.height);
    g.fillStyle = '#E8DCC4'; g.beginPath(); g.ellipse(160, 352, 90, 20, 0, 0, Math.PI * 2); g.fill();
    g.setTransform(4.2, 0, 0, 4.2, 160, 352);
    const t = ms / 1000;
    drawPerson(g, { x: 0, y: 0, shirt: me.c, face: draft, emote: Math.floor(t / 3) % 3 === 2 ? 'wave' : '' }, t);
    lookAnim = requestAnimationFrame(tick);
  };
  lookAnim = requestAnimationFrame(tick);
}
$('lookb').addEventListener('click', () => openLook());
$('lookrnd').addEventListener('click', () => {
  const f = { ...draft };
  for (const k of FACE_KEYS) f[k] = Math.floor(Math.random() * FACE_OPTS[k].length);
  if (Math.random() < 0.5) f.acc = 0;
  openLook(f);
});
$('looksave').addEventListener('click', () => {
  me.f = faceCode(draft); store.set('vh_face', me.f);
  if (me.n) net.look(me.f, me.c);
  $('lookov').classList.remove('on');
  if (glowIn) { glowSaved = true; glowOut(); } else sayOn(me, 'Nhìn mới chưa nè!');
});
// walking out of the Glow Up shop: sparkles if the look changed
function glowOut() {
  if (!glowIn) return;
  glowIn = 0; me.y = glowBox().y + 16; pushMove(true);
  if (glowSaved) {
    burst(me.x, me.y - 50, 46);
    const l = pick(['Glow up thành công! ✨', 'Đổi vibe xong, slay chưa nè!', 'Lên đồ mới, ai nhìn cũng mê!', 'Main character là tui đây!']);
    sayOn(me, l); net.say(l);
  } else sayOn(me, pick(['Thôi để bữa khác glow up…', 'Vibe cũ vẫn ổn áp mà!']));
}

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
  const remembered = store.get('vh_travel');
  if (remembered && store.get('vh_travel_skip') === '1') go(remembered as ArrivalKind);
  else replay('travelov');
});
function go(kind: ArrivalKind) {
  show('travelov', false);
  arriveBy(kind);
  enterRoom(roomCode);
  setTimeout(() => sayOn(staff, `Chào ${me.n}! Bấm vào nhân vật của bạn để vẫy tay, chơi game nha`), 3000);
}
document.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.go as ArrivalKind;
  store.set('vh_travel', k);
  store.set('vh_travel_skip', $<HTMLInputElement>('travelskip').checked ? '1' : '0');
  go(k);
}));

$('roomc').textContent = `Mã phòng: ${roomCode}`;
refreshWeather();
chips();
requestAnimationFrame(loop);

void loadArt();
setApiBase(serverUrl);
initRadio({ send: (url, title, credit) => net.radio(url, title, credit), online: () => net.online, say: (l) => sayOn(staff, l), myName: () => me.n });
primeFootball(); setInterval(primeFootball, 30 * 60 * 1000);

// test hook: #dev in the URL lets automated checks start a table game without clicking the canvas menu
if (location.hash.includes('dev')) (window as unknown as { vh: unknown }).vh = {
  blackout: () => forceBlackout(), startGame, pickDeck, view, openLottery, openNews, openFootball, openCalendar, openSchedule, vendorOn: () => !!vendor && vendor.x > 120 && vendor.x < 800,
  sit(id?: number) { // a given seat, or the first seat at a table with an NPC that nobody else is using
    const used = new Set(bots.flatMap((b) => [b.seat, b.goSeat]));
    const s = id !== undefined ? SEATS[id] : SEATS.find((x) => !used.has(x.id) && bots.some((b) => b.seat !== null && SEATS[b.seat].t === x.t)) ?? SEATS.find((x) => !used.has(x.id))!;
    me.seat = null; me.goSeat = s.id; me.tx = s.x; me.ty = s.y;
  },
};

// phones: the emoji row folds behind one button so the chat bar stays one line
$('emot').addEventListener('click', () => {
  const open = document.body.classList.toggle('emo-open');
  $('emot').setAttribute('aria-expanded', String(open));
});
$('emojis').addEventListener('click', () => { if (view.mobile) { document.body.classList.remove('emo-open'); $('emot').setAttribute('aria-expanded', 'false'); } });

// ---------- camera bubble toggle
function camBtn() { const b = $('camb'); b.classList.toggle('on', cams.on); b.setAttribute('aria-pressed', String(cams.on)); $('camlbl').textContent = cams.on ? 'Tắt camera' : 'Bật camera'; }
$('camb').addEventListener('click', async () => {
  if (cams.on) { cams.stop(); sayOn(me, 'Tắt camera rồi nha'); return; }
  if (!(await ensurePermission('camera'))) return;
  if (await cams.start([...peers.keys()])) sayOn(me, peers.size ? 'Mọi người thấy mình hông?' : 'Camera bật rồi, rủ bạn vào phòng thấy nhau nha!');
  else sayOn(staff, 'Không mở được camera, bạn kiểm tra quyền camera của trình duyệt nha!');
});

// ---------- room map, knocks and kicks
function kickAsk(id: string, n: string) {
  if (!confirm(`Mời ${n} ra khỏi phòng? Người này không vào lại được trong 10 phút.`)) return;
  net.kick(id); sayOn(staff, `Đã mời ${n} ra rồi.`);
}
initRooms({
  apiBase: () => (serverUrl ? serverUrl.replace(/^ws/, 'http').replace(/\/$/, '') : null),
  isHost: () => isHost,
  online: () => net.online,
  place: () => place,
  publish: (on, name) => net.roomPub(on, name, place.name, place.lat, place.lon),
  knock: (id) => net.knockAt(id),
  say: (l) => sayOn(staff, l),
});

// ---------- page background: a few presets, or the player's own picture (kept only in this browser)
const bgsel = $<HTMLSelectElement>('bgsel'), bgfile = $<HTMLInputElement>('bgfile');
function applyBg(k: string) {
  const img = store.get('vh_bgimg');
  if (k === 'anh' && !img) k = 'kem';
  document.body.dataset.bg = k;
  document.body.style.backgroundImage = k === 'anh' && img ? `linear-gradient(rgba(23,20,15,.12),rgba(23,20,15,.12)),url("${img}")` : '';
  ($('bganh') as HTMLOptionElement).hidden = !img;
  bgsel.value = k;
}
applyBg(store.get('vh_bg') ?? 'kem');
bgsel.addEventListener('change', () => { store.set('vh_bg', bgsel.value); applyBg(bgsel.value); });
$('bgup').addEventListener('click', () => bgfile.click());
bgfile.addEventListener('change', async () => {
  const f = bgfile.files?.[0]; bgfile.value = '';
  if (!f) return;
  // shrink to at most 1600px wide so it fits in the browser's storage
  const bmp = await createImageBitmap(f).catch(() => null);
  if (!bmp) { sayOn(staff, 'Ảnh này không mở được, thử ảnh khác nha!'); return; }
  const k = Math.min(1, 1600 / bmp.width), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  let url = c.toDataURL('image/jpeg', 0.8);
  if (url.length > 2_500_000) url = c.toDataURL('image/jpeg', 0.55);
  try { localStorage.setItem('vh_bgimg', url); } catch { sayOn(staff, 'Ảnh hơi nặng, chọn ảnh nhỏ hơn nha!'); return; }
  store.set('vh_bg', 'anh'); applyBg('anh'); sayOn(staff, 'Nền mới đẹp ghê!');
});

$('evc').addEventListener('click', () => openSchedule());

// ===================== room life =====================
// ---------- tap someone: treat them, clink glasses, wave
function personMenu(a: Actor) {
  const bot = a.kind === 'npc';
  const sameTable = me.seat !== null && a.seat !== null && groupOfTable(SEATS[me.seat].t).includes(SEATS[a.seat].t);
  actions(a.n, bot ? 'Khách quen của quán' : 'Đang ngồi cùng quán', [
    { icon: '🧋', label: 'Mời nước', sub: 'Chọn một món, nhân viên mang tới tận nơi', go: () => treatMenu(a) },
    { icon: '🥂', label: 'Cụng ly', sub: sameTable ? 'Cả bàn sẽ cụng theo' : 'Ngồi cùng bàn mới cụng được', off: !sameTable || me.dr === null, go: () => doRadial('cheers') },
    { icon: '👋', label: 'Vẫy tay chào', go: () => { doRadial('wave'); sayOn(me, `Chào ${a.n}!`); net.say(`Chào ${a.n}!`); } },
  ]);
}
function treatMenu(a: Actor) {
  actions(`Mời ${a.n} uống gì?`, 'Quán chưa mở thật nên ly này là quà trong game thôi nha', MENU.filter((m) => m.only !== 'trungthu' || trungthu()).slice(0, 9).map((m) => ({
    icon: '☕', label: m.name, go: () => {
      const dr = MENU.indexOf(m);
      if (net.online && a.kind !== 'npc') net.treatTo(a.id, dr);
      else { a.dr = dr; treatArrives(me, a, dr); }
    },
  })));
}
function treatArrives(from: Actor | null, to: Actor | null, dr: number) {
  if (!to) return;
  const fromName = from === me ? 'bạn' : from?.n ?? 'ai đó';
  sayOn(staff, `Có ${MENU[dr].name} ${fromName} mời ${to === me ? 'bạn' : to.n} nè!`);
  staffGo({ kind: 'deliver', cup: MENU[dr].color, to: () => to, done: () => {
    sayOn(to, to === me ? `Cảm ơn ${fromName} nha!` : pick(['Ôi cảm ơn nha!', 'Dzô cái nào!', 'Thương quá trời!']));
    if (to.kind === 'npc') to.dr = dr;
    setTimeout(() => staffGo({ kind: 'home' }), 900);
  } });
}

// ---------- cụng ly dây chuyền: one person raises a glass, the rest of the table follows one by one
let chain: { tables: number[]; ids: Set<string>; at: number } | null = null;
function chainCheers(a: Actor) {
  if (a.seat === null) return;
  const grp = groupOfTable(SEATS[a.seat].t), t = now();
  if (!chain || t - chain.at > 5000 || !chain.tables.includes(SEATS[a.seat].t)) chain = { tables: grp, ids: new Set(), at: t };
  chain.ids.add(a.id); chain.at = t;
  const atTable = [me, ...peers.values(), ...bots].filter((x) => !x.hidden && x.seat !== null && x.goSeat === null && grp.includes(SEATS[x.seat].t));
  // NPCs join in, a beat apart
  atTable.filter((x) => x.kind === 'npc' && !chain!.ids.has(x.id)).forEach((x, i) => setTimeout(() => {
    if (!chain || chain.ids.has(x.id)) return;
    x.emo = 'cheers'; x.emoAt = now(); chain.ids.add(x.id); chain.at = now(); sayOn(x, pick(['Dzô!', 'Zô zô!', 'Cạn nha!']));
    finish();
  }, 380 * (i + 1)));
  // me: a quick button to join
  if (a !== me && me.seat !== null && grp.includes(SEATS[me.seat].t) && !chain.ids.has(me.id)) showCheerBtn();
  finish();
  function finish() {
    if (!chain) return;
    if (atTable.length >= 2 && atTable.every((x) => chain!.ids.has(x.id))) {
      const tb = TABLES[grp[0]];
      dzoAt = { x: grp.reduce((s, g) => s + TABLES[g].x, 0) / grp.length, y: tb.y - 70, at: now() };
      sayOn(staff, 'Một, hai, ba, DZÔ!');
      chain = null;
    }
  }
}
let dzoAt: { x: number; y: number; at: number } | null = null;
function showCheerBtn() {
  const b = $('cheerb'); b.hidden = false;
  clearTimeout(cheerT); cheerT = window.setTimeout(() => { b.hidden = true; }, 4500);
}
let cheerT = 0;
$('cheerb').addEventListener('click', () => { $('cheerb').hidden = true; if (me.dr !== null) doRadial('cheers'); else sayOn(staff, 'Gọi nước trước rồi cụng nha!'); });

// ---------- ghép bàn
let merges: [number, number][] = [];
const BASE_T = TABLES.map((t) => ({ ...t })), BASE_S = SEATS.map((s) => ({ ...s }));
const goalT = TABLES.map((t) => ({ x: t.x, y: t.y })), goalS = SEATS.map((s) => ({ x: s.x, y: s.y }));
function groupOfTable(t: number): number[] {
  const g = new Set([t]);
  for (let ch = true; ch;) { ch = false; for (const [a, b] of merges) if (g.has(a) !== g.has(b)) { g.add(a); g.add(b); ch = true; } }
  return [...g].sort((a, b) => a - b);
}
function applyMerges() {
  BASE_T.forEach((t, i) => { goalT[i] = { x: t.x, y: t.y }; });
  BASE_S.forEach((s, i) => { goalS[i] = { x: s.x, y: s.y }; });
  for (const [a, b] of [...merges].sort((x, y) => x[0] - y[0])) {
    const A = goalT[a];
    goalT[b] = { x: A.x + 76, y: A.y };
    // the seats that would bump into each other move to the long sides
    for (let j = 0; j < 4; j++) { const bs = BASE_S[b * 4 + j]; goalS[b * 4 + j] = { x: goalT[b].x + (bs.x - BASE_T[b].x), y: goalT[b].y + (bs.y - BASE_T[b].y) }; }
    goalS[a * 4 + 1] = { x: A.x + 38, y: A.y - 30 };
    goalS[b * 4 + 0] = { x: A.x + 38, y: A.y + 28 };
  }
}
function slideTables(dt: number) {
  const k = Math.min(1, dt * 4);
  TABLES.forEach((t, i) => { t.x += (goalT[i].x - t.x) * k; t.y += (goalT[i].y - t.y) * k; });
  SEATS.forEach((s, i) => { s.x += (goalS[i].x - s.x) * k; s.y += (goalS[i].y - s.y) * k; });
  // people sitting move with their chairs
  for (const a of [me, ...peers.values(), ...bots]) if (a.seat !== null && a.goSeat === null && !a.arrive) { a.x = SEATS[a.seat].x; a.y = SEATS[a.seat].y; a.tx = a.x; a.ty = a.y; }
}
function tableMenu(tb: number) {
  const grp = groupOfTable(tb);
  const left = tb - 1, right = tb + 1;
  const items: Parameters<typeof actions>[2] = [
    { icon: '📅', label: 'Đặt bàn này', sub: 'Hẹn bạn bè ngồi đây vào giờ khác', go: () => openBookings(tb) },
  ];
  if (right <= 3 && !grp.includes(right)) items.push({ icon: '➡️', label: `Ghép với bàn ${right + 1}`, sub: 'Hai nhóm ngồi chung, chơi game chung', go: () => doMerge(tb, right) });
  if (left >= 0 && !grp.includes(left)) items.push({ icon: '⬅️', label: `Ghép với bàn ${left + 1}`, go: () => doMerge(left, tb) });
  if (grp.length > 1) items.push({ icon: '↔️', label: 'Tách bàn ra', go: () => { if (net.online) net.merge(tb, null); else { merges = merges.filter(([a, b]) => a !== tb && b !== tb); applyMerges(); } } });
  actions(`Bàn ${tb + 1}`, grp.length > 1 ? `Đang ghép với bàn ${grp.filter((g) => g !== tb).map((g) => g + 1).join(', ')}` : 'Bàn trống thì cứ ngồi, muốn đông vui thì ghép bàn', items);
}
function doMerge(a: number, b: number) {
  if (net.online) net.merge(a, b);
  else { if (local && !local.s.over) { sayOn(staff, 'Đang chơi dở, xong ván rồi ghép nha!'); return; } merges = [...merges, [a, b]]; applyMerges(); }
  sayOn(staff, 'Để em kéo bàn lại cho!');
}

// ---------- the cat: needs, feeding, petting, playing
let catOffline = { ...catState };
const catIcon: Record<string, string> = { food: '🐟', pet: '🤚', play: '🧶', sleep: '💤' };
let catFx: { kind: 'bowl' | 'yarn'; at: number } | null = null;
function catMenu() {
  const need = catNeed(net.online ? catState : catOffline);
  const fav = (net.online ? catState : catOffline).fav;
  const hint = need === 'food' ? 'Mèo đang đói meo' : need === 'pet' ? 'Mèo muốn được vuốt ve' : need === 'play' ? 'Mèo đang muốn chơi' : need === 'sleep' ? 'Mèo buồn ngủ, để nó ngủ nha' : 'Mèo đang vui';
  const go = (act: 'feed' | 'pet' | 'play') => {
    if (act === 'feed') catFx = { kind: 'bowl', at: now() };
    if (act === 'play') catFx = { kind: 'yarn', at: now() };
    if (net.online) net.catAct(act);
    else { const res = catActLocal(catOffline, act, me.n); catReact(me.n, act, res); }
  };
  actions('Mèo quán', `${hint}${fav ? ` · thích ${fav} nhất` : ''}`, [
    { icon: '🐟', label: 'Cho ăn cá khô', go: () => go('feed') },
    { icon: '🤚', label: 'Vuốt ve', go: () => go('pet') },
    { icon: '🧶', label: 'Chơi cuộn len', go: () => go('play') },
  ]);
}
function catReact(by: string, act: string, res: string) {
  if (act === 'feed') catFx = { kind: 'bowl', at: now() };
  if (act === 'play') catFx = { kind: 'yarn', at: now() };
  cat.heartAt = now();
  const line = res === 'happy' ? pick(['Meo meo! (vui lắm)', 'Rừ rừ rừ…', 'Meooo~ ♥']) : res === 'no' ? 'Meo. (no rồi)' : res === 'sleepy' ? 'Ngáp… meo…' : 'Meo~';
  sayOn(cat, line);
  if (by !== me.n && res === 'happy') sayOn(staff, `${by} vừa chăm mèo nè!`);
  // the cat walks over to the person who just looked after it
  const a = [me, ...peers.values()].find((x) => x.n === by);
  if (a && res !== 'sleepy') { cat.seat = null; cat.tx = a.x + 26; cat.ty = Math.min(432, a.y + 6); cat.next = 8; }
}
// offline: the cat's needs change slowly here too
setInterval(() => { if (!net.online) catTick(catOffline); }, 60_000);
function catNeedIcon() { return catIcon[catNeed(net.online ? catState : catOffline)] ?? ''; }
function catFavActor(): Actor | null {
  const fav = (net.online ? catState : catOffline).fav;
  return fav ? [me, ...peers.values()].find((a) => a.n === fav) ?? null : null;
}

// ---------- rain: the canopy rolls out over the middle tables, people outside wear raincoats
let canopyK = 0;
const RAINCOATS = ['#3B6EA8', '#C8342C', '#2E8B57', '#F2C230', '#7A4FA0'];
function rainNow() { return weather().kind === 'rain'; }
function underCanopy(x: number, y: number) { return x > CANOPY.x0 && x < CANOPY.x1 && y < CANOPY.y1 + 40; }
function raincoatFor(a: Actor): string | undefined {
  if (!rainNow() || canopyK < 0.5 || underCanopy(a.x, a.y)) return undefined;
  let h = 0; for (const ch of a.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return RAINCOATS[h % RAINCOATS.length];
}
function rainStep(dt: number) {
  canopyK += ((rainNow() ? 1 : 0) - canopyK) * Math.min(1, dt * 1.5);
  // NPCs who are just standing around step under the canopy when it rains
  if (rainNow()) for (const b of bots) if (b.seat === null && b.goSeat === null && !underCanopy(b.tx, b.ty)) { b.tx = rand(CANOPY.x0 + 30, CANOPY.x1 - 30); b.ty = rand(300, CANOPY.y1 + 20); }
}

// ---------- bookings: reminders when the time comes
const reminded = new Set<string>();
function bookingTick() {
  const t = Date.now();
  for (const b of bookingsNow()) {
    if (reminded.has(b.id)) continue;
    if (b.at - t < 5 * 60_000 && b.at - t > -10 * 60_000) {
      reminded.add(b.id);
      sayOn(staff, `⏰ ${b.n} hẹn ngồi bàn ${b.table + 1} lúc ${new Date(b.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}${b.note ? ` (${b.note})` : ''}!`);
    }
  }
}
setInterval(bookingTick, 20_000);

let offNotes: import('../../shared/protocol').Note[] = [];
initNotes({
  add: (text, color) => { if (net.online) net.noteAdd(text, color); else { offNotes = [...offNotes, { id: String(Date.now()), n: me.n, text, color, at: Date.now(), by: 'me' }]; setNotes(offNotes); } },
  del: (id) => { if (net.online) net.noteDel(id); else { offNotes = offNotes.filter((n) => n.id !== id); setNotes(offNotes); } },
  mine: (n) => n.n === me.n,
  canDel: (n) => isHost || n.n === me.n,
});
initBookings({
  book: (table, at, note) => {
    if (net.online) net.book(table, at, note);
    else setBookings([...bookingsNow(), { id: String(Date.now()), table, at, n: me.n, note, by: 'me' }].sort((a, b) => a.at - b.at));
    sayOn(staff, `Đặt bàn ${table + 1} rồi nha!`);
  },
  del: (id) => { if (net.online) net.bookDel(id); else setBookings(bookingsNow().filter((b) => b.id !== id)); },
  canDel: (b) => isHost || b.n === me.n,
});
$('notesb').addEventListener('click', openNotes);
$('bookb').addEventListener('click', () => openBookings());
