// VIAHE Online realtime server: plain WebSocket rooms, one room per café.
// Run: npm run dev:server  (PORT defaults to 2567)
import { createServer } from 'node:http';
import { handleApi, setRoomLister } from './feeds.ts';
import { keepOf, markDirty, catTick, catAct, type Keep } from './extras.ts';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  MAX_PLAYERS_PER_ROOM, SEAT_COUNT, MENU_COUNT, ROOM_RE, COLOR_RE, SEATS_PER_TABLE, PHOTO_IMG_MAX, PHOTO_COUNTDOWN_MS, VOICE_MAX_MS, VOICE_AUDIO_MAX, AUDIO_RE, normAudio, FACE_RE, isEmote, NOTE_COLORS, type PublicRoom, type Note, type Booking,
  type ClientMsg, type YtState, type Poll, type YtReq, YT_ID_RE, type ServerMsg, type PlayerState, type RoomWeather, type EmoteKind, type Photo, type PhotoPart,
} from '../../shared/protocol.ts';
import { cleanText } from './filter.ts';
import { resolve, isPick, PICK_MS, type RpsGame } from './rps.ts';
import { ENGINES, isGameKind, type BaseState } from '../../shared/games/index.ts';
import type { Engine } from '../../shared/games/types.ts';

const PORT = Number(process.env.PORT ?? 2567);
const TICK_MS = 100;
const W = 960;

interface Client {
  ws: WebSocket;
  state: PlayerState;
  room: Room | null;
  lastSay: number;
  lastPhoto: number;
  lastVoice: number;
  lastRadio: number;
  rtcWindow: number;
  rtcCount: number;
  lastKnock: number;
  lastNote: number;
  lastCat: number;
  lastTreat: number;
  lastYt: number;
  lastRoll: number;
  lastPoll: number;
  tok: string;
  alive: boolean;
}

interface PhotoSession { id: string; table: number; ids: string[]; parts: Map<string, string | null>; timer: NodeJS.Timeout }
const PHOTO_WAIT_MS = PHOTO_COUNTDOWN_MS + 40000; // countdown + permission prompt + first-time model download
const PHOTOS_KEPT = 8;
const IMG_RE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;

interface Room {
  code: string;
  clients: Set<Client>;
  host: Client | null;
  weather: RoomWeather | null;
  dirty: boolean;
  rps: Map<number, RpsGame>; // one game per table
  shoots: Map<number, PhotoSession>; // one photo per table at a time
  photos: Photo[]; // newest last, room-only, kept in memory
  games: Map<number, TableGame>; // bầu cua / caro / nối từ / air hockey, one per table
  radio: { by: string; url: string; title: string; credit: string } | null; // what the café speaker plays
  pub: { id: string; on: boolean; name: string; city: string; lat: number; lon: number } | null; // listed on the map
  bans: Map<string, number>; // browser token → until (kicked people can't walk straight back in)
  knocks: Map<string, Client>; // visitors waiting at the door
  keep: Keep; // notes wall, bookings, cat (outlive the room)
  merges: [number, number][]; // tables pushed together
  yt: YtState | null; // the shared screen
  poll: Poll | null;
  ytq: YtReq[]; // song requests waiting for the shared screen
}

interface TableGame { table: number; eng: Engine<BaseState>; s: BaseState; sentV: number; sentAt: number; endedAt: number }

const rooms = new Map<string, Room>();
const allClients = new Set<Client>();

function send(ws: WebSocket, msg: ServerMsg) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}
function broadcast(room: Room, msg: ServerMsg) {
  const data = JSON.stringify(msg);
  for (const c of room.clients) if (c.ws.readyState === WebSocket.OPEN) c.ws.send(data);
}
const clamp = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : lo;

function seatTaken(room: Room, seat: number, except: Client) {
  for (const c of room.clients) if (c !== except && c.state.seat === seat) return true;
  return false;
}

function leave(c: Client) {
  const room = c.room;
  if (!room) return;
  room.clients.delete(c);
  c.room = null;
  if (room.host === c) {
    room.host = room.clients.values().next().value ?? null;
    if (room.host) send(room.host.ws, { t: 'welcome', id: room.host.state.id, room: room.code, host: true });
  }
  if (room.clients.size === 0) { for (const g of room.rps.values()) if (g.timer) clearTimeout(g.timer); for (const p of room.shoots.values()) clearTimeout(p.timer); rooms.delete(room.code); }
  else room.dirty = true;
}

const tableOf = (seat: number | null) => (seat === null ? -1 : Math.floor(seat / SEATS_PER_TABLE));
// tables pushed together play as one: the group's lowest table number stands for it
function groupOf(room: Room, t: number): number[] {
  const g = new Set([t]);
  for (let changed = true; changed;) { changed = false; for (const [a, b] of room.merges) if (g.has(a) !== g.has(b)) { g.add(a); g.add(b); changed = true; } }
  return [...g].sort((a, b) => a - b);
}
const NID = () => randomUUID().slice(0, 8);
// what everyone may see of a note or booking: not the writer's browser token
const pubNote = (n: Note) => ({ ...n, by: '' });
const pubBook = (b: Booking) => ({ ...b, by: '' });

function startRpsRound(room: Room, game: RpsGame) {
  game.round += 1;
  game.picks.clear();
  game.open = true;
  broadcast(room, { t: 'rps_round', table: game.table, ids: game.ids, ms: PICK_MS, round: game.round });
  game.timer = setTimeout(() => finishRps(room, game), PICK_MS + 300);
}

function finishRps(room: Room, game: RpsGame) {
  if (!game.open) return;
  game.open = false;
  if (game.timer) clearTimeout(game.timer);
  game.timer = null;
  if (rooms.get(room.code) !== room) return;
  // Players who left the room drop out of the game.
  const present = new Set([...room.clients].map((c) => c.state.id));
  game.ids = game.ids.filter((id) => present.has(id));
  if (game.ids.length < 2) { room.rps.delete(game.table); return; }
  const out = resolve(game);
  broadcast(room, { t: 'rps_result', table: game.table, ...out });
  if (out.champion) { room.rps.delete(game.table); return; }
  if (!out.draw) game.ids = out.winners; // losers drop out, winners play again
  game.timer = setTimeout(() => startRpsRound(room, game), 2500);
}

function finishPhoto(room: Room, shoot: PhotoSession) {
  clearTimeout(shoot.timer);
  if (room.shoots.get(shoot.table) !== shoot) return;
  room.shoots.delete(shoot.table);
  const byId = new Map([...room.clients].map((c) => [c.state.id, c.state]));
  const parts: PhotoPart[] = shoot.ids.flatMap((id) => {
    const st = byId.get(id);
    return st ? [{ id, n: st.n, c: st.c, seat: st.seat, dr: st.dr, img: shoot.parts.get(id) ?? null }] : [];
  });
  if (!parts.length) return;
  const photo: Photo = { id: shoot.id, table: shoot.table, at: Date.now(), parts };
  room.photos.push(photo);
  if (room.photos.length > PHOTOS_KEPT) room.photos.shift();
  broadcast(room, { t: 'photo', photo });
}

// ---------- shared screen helpers: video titles from YouTube's public oEmbed, and the request queue
const titles = new Map<string, string>();
async function ytTitle(id: string) {
  if (titles.has(id)) return titles.get(id)!;
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return '';
    const j = await r.json() as { title?: string; author_name?: string };
    const title = cleanText(`${j.title ?? ''}${j.author_name ? ` · ${j.author_name}` : ''}`).slice(0, 100);
    if (titles.size > 500) titles.clear();
    titles.set(id, title); return title;
  } catch { return ''; }
}
function fillTitle(room: Room, id: string) {
  void ytTitle(id).then((title) => { if (title && room.yt?.id === id && !room.yt.title) { room.yt = { ...room.yt, title }; broadcast(room, { t: 'yt', v: room.yt, now: Date.now() }); } });
}
function playNext(room: Room) {
  const t = Date.now();
  const next = [...room.ytq].sort((a, b) => b.votes.length - a.votes.length || a.at - b.at)[0];
  if (next) {
    room.ytq = room.ytq.filter((x) => x !== next);
    room.yt = { id: next.id, title: next.title, by: next.by, pos: 0, playing: true, at: t };
    fillTitle(room, next.id);
  } else room.yt = null;
  broadcast(room, { t: 'yt', v: room.yt, now: t, by: next?.by, op: next ? 'load' : 'stop' });
  broadcast(room, { t: 'ytq', list: room.ytq });
}

function handle(c: Client, msg: ClientMsg) {
  const s = c.state;
  switch (msg.t) {
    case 'join': {
      const code = String(msg.room ?? '').toLowerCase();
      if (!ROOM_RE.test(code)) return send(c.ws, { t: 'error', code: 'bad_room' });
      const name = cleanText(String(msg.n ?? '')).slice(0, 16).trim();
      if (!name) return send(c.ws, { t: 'error', code: 'bad_name' });
      leave(c);
      let room = rooms.get(code);
      if (!room) { room = { code, clients: new Set(), host: null, weather: null, dirty: true, rps: new Map(), shoots: new Map(), photos: [], games: new Map(), radio: null, pub: null, bans: new Map(), knocks: new Map(), keep: keepOf(code), merges: [], yt: null, poll: null, ytq: [] }; rooms.set(code, room); }
      if (room.clients.size >= MAX_PLAYERS_PER_ROOM) return send(c.ws, { t: 'error', code: 'full' });
      c.tok = typeof msg.tok === 'string' ? msg.tok.slice(0, 40) : '';
      if (c.tok && (room.bans.get(c.tok) ?? 0) > Date.now()) return send(c.ws, { t: 'error', code: 'banned' });
      s.n = name;
      s.c = COLOR_RE.test(msg.c) ? msg.c : '#C46A2B';
      s.f = typeof msg.f === 'string' && FACE_RE.test(msg.f) ? msg.f : undefined;
      s.seat = null; s.dr = null; s.cam = false;
      room.clients.add(c);
      c.room = room;
      if (!room.host) room.host = c;
      room.dirty = true;
      send(c.ws, { t: 'welcome', id: s.id, room: code, host: room.host === c });
      if (room.photos.length) send(c.ws, { t: 'photos', list: room.photos });
      if (room.radio) send(c.ws, { t: 'radio', ...room.radio });
      if (room.yt) send(c.ws, { t: 'yt', v: room.yt, now: Date.now() });
      if (room.poll) send(c.ws, { t: 'poll', poll: room.poll });
      if (room.ytq.length) send(c.ws, { t: 'ytq', list: room.ytq });
      send(c.ws, { t: 'notes', list: room.keep.notes.map(pubNote) });
      send(c.ws, { t: 'bookings', list: room.keep.bookings.map(pubBook) });
      send(c.ws, { t: 'cat', cat: room.keep.cat });
      if (room.merges.length) send(c.ws, { t: 'tables', merges: room.merges });
      send(c.ws, { t: 'room_info', pub: room.pub ? { id: room.pub.id, on: room.pub.on, name: room.pub.name, city: room.pub.city } : null });
      return;
    }
    case 'room_pub': {
      const room = c.room;
      if (!room || room.host !== c) return;
      const lat = Number(msg.lat), lon = Number(msg.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
      room.pub = {
        id: room.pub?.id ?? randomUUID().slice(0, 10), on: msg.on === true,
        name: cleanText(String(msg.name ?? '')).slice(0, 40).trim() || `Quán của ${s.n}`,
        city: cleanText(String(msg.city ?? '')).slice(0, 40),
        // only roughly where: about 10 km, never a street address
        lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10,
      };
      broadcast(room, { t: 'room_info', pub: { id: room.pub.id, on: room.pub.on, name: room.pub.name, city: room.pub.city } });
      return;
    }
    case 'knock': {
      const t = Date.now();
      if (t - c.lastKnock < 8000) return send(c.ws, { t: 'error', code: 'rate' });
      c.lastKnock = t;
      const room = [...rooms.values()].find((r) => r.pub?.on && r.pub.id === msg.id);
      if (!room || !room.host) return send(c.ws, { t: 'error', code: 'knock_gone' });
      if (room === c.room) return send(c.ws, { t: 'error', code: 'knock_here' }); // already sitting in that café
      if (c.tok && (room.bans.get(c.tok) ?? 0) > t) return send(c.ws, { t: 'error', code: 'banned' });
      room.knocks.set(c.state.id, c);
      send(room.host.ws, { t: 'knock', kid: c.state.id, n: cleanText(String(s.n || 'Một người lạ')).slice(0, 16) });
      send(c.ws, { t: 'error', code: 'knock_wait' });
      return;
    }
    case 'knock_ans': {
      const room = c.room;
      if (!room || room.host !== c || typeof msg.kid !== 'string') return;
      const v = room.knocks.get(msg.kid); room.knocks.delete(msg.kid);
      if (!v || v.ws.readyState !== WebSocket.OPEN) return;
      send(v.ws, { t: 'knock_res', ok: msg.ok === true, room: msg.ok === true ? room.code : undefined, name: room.pub?.name ?? '' });
      return;
    }
    case 'note_add': {
      const room = c.room; if (!room) return;
      const t = Date.now(); if (t - c.lastNote < 10_000) return send(c.ws, { t: 'error', code: 'rate' }); c.lastNote = t;
      const text = cleanText(String(msg.text ?? '')).slice(0, 140).trim(); if (!text) return;
      const color = NOTE_COLORS.includes(String(msg.color)) ? String(msg.color) : NOTE_COLORS[0];
      room.keep.notes = [...room.keep.notes, { id: NID(), n: s.n, text, color, at: t, by: c.tok }].slice(-40);
      markDirty(); broadcast(room, { t: 'notes', list: room.keep.notes.map(pubNote) });
      return;
    }
    case 'note_del': {
      const room = c.room; if (!room) return;
      const n = room.keep.notes.find((x) => x.id === msg.id);
      if (!n || (room.host !== c && (!c.tok || n.by !== c.tok))) return; // the writer or the host
      room.keep.notes = room.keep.notes.filter((x) => x !== n);
      markDirty(); broadcast(room, { t: 'notes', list: room.keep.notes.map(pubNote) });
      return;
    }
    case 'book': {
      const room = c.room; if (!room) return;
      const at = Number(msg.at), table = Number(msg.table), now = Date.now();
      if (!Number.isInteger(table) || table < 0 || table > 3 || !(at > now - 60_000 && at < now + 7 * 86400_000)) return;
      // one booking per table per 2-hour window, at most 3 per person
      if (room.keep.bookings.some((b) => b.table === table && Math.abs(b.at - at) < 2 * 3600_000)) return send(c.ws, { t: 'error', code: 'book_taken' });
      if (c.tok && room.keep.bookings.filter((b) => b.by === c.tok).length >= 3) return send(c.ws, { t: 'error', code: 'rate' });
      room.keep.bookings = [...room.keep.bookings, { id: NID(), table, at, n: s.n, note: cleanText(String(msg.note ?? '')).slice(0, 60), by: c.tok }].sort((a, b) => a.at - b.at);
      markDirty(); broadcast(room, { t: 'bookings', list: room.keep.bookings.map(pubBook) });
      return;
    }
    case 'book_del': {
      const room = c.room; if (!room) return;
      const b = room.keep.bookings.find((x) => x.id === msg.id);
      if (!b || (room.host !== c && (!c.tok || b.by !== c.tok))) return;
      room.keep.bookings = room.keep.bookings.filter((x) => x !== b);
      markDirty(); broadcast(room, { t: 'bookings', list: room.keep.bookings.map(pubBook) });
      return;
    }
    case 'cat': {
      const room = c.room; if (!room || !['feed', 'pet', 'play'].includes(String(msg.act))) return;
      const t = Date.now(); if (t - c.lastCat < 1500) return; c.lastCat = t;
      const res = catAct(room.keep.cat, String(msg.act), s.n);
      markDirty(); broadcast(room, { t: 'cat', cat: room.keep.cat, by: s.n, act: String(msg.act), res });
      return;
    }
    case 'treat': {
      const room = c.room; if (!room) return;
      const to = [...room.clients].find((o) => o.state.id === msg.to);
      const t = Date.now(); if (!to || to === c || t - c.lastTreat < 5000) return; c.lastTreat = t;
      const dr = clamp(msg.dr, 0, MENU_COUNT - 1);
      to.state.dr = dr; room.dirty = true;
      broadcast(room, { t: 'treat', from: s.id, to: to.state.id, dr });
      return;
    }
    case 'merge': {
      const room = c.room; if (!room) return;
      const a = Number(msg.a);
      if (!Number.isInteger(a) || a < 0 || a > 3) return;
      if (msg.b === null) room.merges = room.merges.filter(([x, y]) => x !== a && y !== a);
      else {
        const b = Number(msg.b);
        if (!Number.isInteger(b) || Math.abs(a - b) !== 1) return; // only neighbours
        if (room.games.size) return send(c.ws, { t: 'error', code: 'game_busy' }); // not mid-game
        if (!room.merges.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) room.merges = [...room.merges, [Math.min(a, b), Math.max(a, b)]];
      }
      broadcast(room, { t: 'tables', merges: room.merges });
      return;
    }
    case 'kick': {
      const room = c.room;
      if (!room || room.host !== c || typeof msg.id !== 'string' || msg.id === s.id) return;
      const v = [...room.clients].find((o) => o.state.id === msg.id);
      if (!v) return;
      if (v.tok) room.bans.set(v.tok, Date.now() + 10 * 60_000);
      send(v.ws, { t: 'kicked' });
      leave(v);
      return;
    }
    case 'move': {
      if (!c.room) return;
      s.x = clamp(msg.x, 0, W); s.y = clamp(msg.y, 280, 445);
      s.tx = clamp(msg.tx, 0, W); s.ty = clamp(msg.ty, 280, 445);
      const seat = msg.seat === null ? null : clamp(msg.seat, -1, SEAT_COUNT - 1);
      if (seat !== null && seat >= 0) {
        if (seatTaken(c.room, seat, c)) { send(c.ws, { t: 'error', code: 'seat_taken' }); s.seat = null; }
        else s.seat = seat;
      } else s.seat = null;
      c.room.dirty = true;
      return;
    }
    case 'drink': {
      if (!c.room) return;
      s.dr = msg.dr === null ? null : clamp(msg.dr, 0, MENU_COUNT - 1);
      c.room.dirty = true;
      return;
    }
    case 'say': {
      if (!c.room) return;
      const now = Date.now();
      if (now - c.lastSay < 800) return send(c.ws, { t: 'error', code: 'rate' });
      c.lastSay = now;
      const text = cleanText(String(msg.text ?? '')).slice(0, 80).trim();
      if (text) broadcast(c.room, { t: 'say', id: s.id, text });
      return;
    }
    case 'emo': {
      if (!c.room) return;
      const k: EmoteKind = isEmote(msg.k) ? msg.k : 'wave';
      broadcast(c.room, { t: 'emo', id: s.id, k });
      return;
    }
    case 'rps_start': {
      const room = c.room;
      if (!room) return;
      const table = tableOf(s.seat);
      if (table < 0) return send(c.ws, { t: 'error', code: 'rps_not_seated' });
      if (room.rps.has(table) || room.games.has(table)) return send(c.ws, { t: 'error', code: 'rps_busy' });
      const ids = [...room.clients].filter((o) => tableOf(o.state.seat) === table).map((o) => o.state.id);
      if (ids.length < 2) return send(c.ws, { t: 'error', code: 'rps_alone' });
      const game: RpsGame = { table, ids, picks: new Map(), round: 0, timer: null, open: false };
      room.rps.set(table, game);
      startRpsRound(room, game);
      return;
    }
    case 'rps_pick': {
      const room = c.room;
      if (!room || !isPick(msg.pick)) return;
      const game = room.rps.get(tableOf(s.seat));
      if (!game || !game.open || !game.ids.includes(s.id) || game.picks.has(s.id)) return;
      game.picks.set(s.id, msg.pick);
      if (game.picks.size === game.ids.length) finishRps(room, game);
      return;
    }
    case 'photo_start': {
      const room = c.room;
      if (!room) return;
      const table = tableOf(s.seat);
      if (table < 0) return send(c.ws, { t: 'error', code: 'photo_not_seated' });
      if (room.shoots.has(table) || Date.now() - c.lastPhoto < 15000) return send(c.ws, { t: 'error', code: 'photo_busy' });
      c.lastPhoto = Date.now();
      const ids = [...room.clients].filter((o) => tableOf(o.state.seat) === table).map((o) => o.state.id);
      const shoot: PhotoSession = { id: randomUUID().slice(0, 8), table, ids, parts: new Map(), timer: setTimeout(() => finishPhoto(room, shoot), PHOTO_WAIT_MS) };
      room.shoots.set(table, shoot);
      broadcast(room, { t: 'photo_call', session: shoot.id, table, ids, ms: PHOTO_COUNTDOWN_MS });
      return;
    }
    case 'photo_part': {
      const room = c.room;
      if (!room) return;
      const shoot = [...room.shoots.values()].find((p) => p.id === msg.session);
      if (!shoot || !shoot.ids.includes(s.id) || shoot.parts.has(s.id)) return;
      const img = typeof msg.img === 'string' && msg.img.length <= PHOTO_IMG_MAX && IMG_RE.test(msg.img) ? msg.img : null;
      shoot.parts.set(s.id, img);
      if (shoot.parts.size === shoot.ids.length) finishPhoto(room, shoot);
      return;
    }
    case 'voice': {
      const room = c.room;
      if (!room) return;
      const t = Date.now();
      if (t - c.lastVoice < 1500) return send(c.ws, { t: 'error', code: 'rate' });
      const audio = typeof msg.audio === 'string' ? normAudio(msg.audio) : '';
      if (audio.length > VOICE_AUDIO_MAX || !AUDIO_RE.test(audio)) { console.warn('voice rejected', audio.slice(0, 40), audio.length); return send(c.ws, { t: 'error', code: 'voice_bad' }); }
      c.lastVoice = t;
      const text = cleanText(String(msg.text ?? '')).slice(0, 160).trim();
      const ms = clamp(msg.ms, 300, VOICE_MAX_MS);
      for (const o of room.clients) if (o !== c) send(o.ws, { t: 'voice', id: s.id, audio, text, ms });
      send(c.ws, { t: 'voice_ok', n: room.clients.size - 1 });
      return;
    }
    case 'look': {
      if (!c.room || typeof msg.f !== 'string' || !FACE_RE.test(msg.f)) return;
      s.f = msg.f; if (COLOR_RE.test(msg.c)) s.c = msg.c;
      c.room.dirty = true;
      return;
    }
    case 'cam': {
      if (!c.room) return;
      s.cam = msg.on === true; c.room.dirty = true;
      return;
    }
    case 'rtc': {
      // pass signalling (offers, answers, ICE candidates) to one person in the same room, nothing else
      const room = c.room;
      if (!room || typeof msg.to !== 'string') return;
      const size = JSON.stringify(msg.data ?? null).length;
      if (size > 20000) return;
      const t = Date.now();
      if (t - c.rtcWindow > 10000) { c.rtcWindow = t; c.rtcCount = 0; }
      if (++c.rtcCount > 400) return;
      for (const o of room.clients) if (o.state.id === msg.to) send(o.ws, { t: 'rtc', from: s.id, data: msg.data });
      return;
    }
    case 'radio': {
      // One shared speaker per room: whoever picks a station or song changes it for everyone.
      const room = c.room;
      if (!room) return;
      const t = Date.now();
      if (t - c.lastRadio < 2000) return send(c.ws, { t: 'error', code: 'rate' });
      c.lastRadio = t;
      const url = String(msg.url ?? '');
      if (url && (url.length > 600 || !/^https:\/\/[^\s"'<>]+$/.test(url))) return;
      room.radio = url ? { by: s.n, url, title: cleanText(String(msg.title ?? '')).slice(0, 80), credit: cleanText(String(msg.credit ?? '')).slice(0, 120) } : null;
      broadcast(room, { t: 'radio', by: s.n, url, title: room.radio?.title ?? '', credit: room.radio?.credit ?? '' });
      return;
    }
    case 'yt': {
      // one shared screen per room: anyone can put on a video, pause, play or jump; everyone follows
      const room = c.room;
      if (!room) return;
      const t = Date.now();
      if (t - c.lastYt < 400) return;
      c.lastYt = t;
      const at = (y: YtState) => y.pos + (y.playing ? (t - y.at) / 1000 : 0);
      const pos = typeof msg.pos === 'number' && isFinite(msg.pos) ? Math.min(24 * 3600, Math.max(0, msg.pos)) : null;
      if (msg.op === 'ended') {
        // the first viewer whose video ended moves the room on to the most wanted request
        if (!room.yt || msg.id !== room.yt.id) return;
        playNext(room);
        return;
      }
      if (msg.op === 'load') {
        if (typeof msg.id !== 'string' || !YT_ID_RE.test(msg.id)) return;
        room.yt = { id: msg.id, title: cleanText(String(msg.title ?? '')).slice(0, 100), by: s.n, pos: 0, playing: true, at: t };
        fillTitle(room, msg.id);
      } else if (!room.yt) return;
      else if (msg.op === 'stop') room.yt = null;
      else if (msg.op === 'play') room.yt = { ...room.yt, pos: pos ?? at(room.yt), playing: true, at: t };
      else if (msg.op === 'pause') room.yt = { ...room.yt, pos: pos ?? at(room.yt), playing: false, at: t };
      else if (msg.op === 'seek' && pos !== null) room.yt = { ...room.yt, pos, at: t };
      else return;
      broadcast(room, { t: 'yt', v: room.yt, now: t, by: s.n, op: msg.op });
      return;
    }
    case 'ytq': {
      const room = c.room;
      if (!room || typeof msg.id !== 'string' || !YT_ID_RE.test(msg.id)) return;
      const t = Date.now();
      if (t - c.lastYt < 400) return;
      c.lastYt = t;
      const it = room.ytq.find((x) => x.id === msg.id);
      if (msg.op === 'add') {
        if (it || room.yt?.id === msg.id) return;
        if (room.ytq.filter((x) => x.byId === s.id).length >= 5 || room.ytq.length >= 30) return send(c.ws, { t: 'error', code: 'rate' });
        room.ytq.push({ id: msg.id, title: '', by: s.n, byId: s.id, votes: [s.id], at: t });
        void ytTitle(msg.id).then((title) => { const x = room.ytq.find((y) => y.id === msg.id); if (x && title) { x.title = title; broadcast(room, { t: 'ytq', list: room.ytq }); } });
        if (!room.yt) { playNext(room); return; }
      } else if (!it) return;
      else if (msg.op === 'vote') it.votes = it.votes.includes(s.id) ? it.votes.filter((v) => v !== s.id) : [...it.votes, s.id];
      else if (msg.op === 'remove') { if (it.byId !== s.id && room.host !== c) return; room.ytq = room.ytq.filter((x) => x !== it); }
      broadcast(room, { t: 'ytq', list: room.ytq });
      return;
    }
    case 'roll': {
      const room = c.room;
      if (!room) return;
      const t = Date.now();
      if (t - c.lastRoll < 4000) return send(c.ws, { t: 'error', code: 'rate' });
      c.lastRoll = t;
      if (!Number.isInteger(msg.seed) || !Array.isArray(msg.pool) || msg.pool.length < 1 || msg.pool.length > 200) return;
      const pool = msg.pool.filter((x) => Number.isInteger(x) && x >= 0 && x < 500).slice(0, 200);
      if (!pool.length) return;
      broadcast(room, { t: 'roll', by: s.n, seed: (msg.seed as number) >>> 0, pool });
      return;
    }
    case 'poll': {
      const room = c.room;
      if (!room) return;
      const t = Date.now();
      if (msg.op === 'new') {
        if (t - c.lastPoll < 5000) return send(c.ws, { t: 'error', code: 'rate' });
        c.lastPoll = t;
        const q = cleanText(String(msg.q ?? '')).slice(0, 80).trim();
        const opts = (Array.isArray(msg.opts) ? msg.opts : []).map((o) => cleanText(String(o)).slice(0, 40).trim()).filter(Boolean).slice(0, 6);
        if (!q || opts.length < 2) return;
        room.poll = { id: NID(), q, opts, votes: {}, names: {}, by: s.n, byId: s.id, open: true, at: t };
      } else if (!room.poll) return;
      else if (msg.op === 'vote') {
        if (!room.poll.open || !Number.isInteger(msg.i) || msg.i < 0 || msg.i >= room.poll.opts.length) return;
        room.poll.votes[s.id] = msg.i; room.poll.names[s.id] = s.n;
      } else if (msg.op === 'close') {
        if (room.poll.byId !== s.id && room.host !== c) return;
        room.poll.open = false;
      } else return;
      broadcast(room, { t: 'poll', poll: room.poll });
      return;
    }
    case 'game_start': {
      const room = c.room;
      if (!room || !isGameKind(msg.kind)) return;
      const grp = groupOf(room, tableOf(s.seat)), table = grp[0];
      if (tableOf(s.seat) < 0) return send(c.ws, { t: 'error', code: 'game_not_seated' });
      if (room.games.has(table) || room.rps.has(table)) return send(c.ws, { t: 'error', code: 'game_busy' });
      const eng = ENGINES[msg.kind];
      const others = [...room.clients].filter((o) => o !== c && grp.includes(tableOf(o.state.seat))).map((o) => o.state.id);
      const players = [s.id, ...others].slice(0, eng.maxPlayers);
      if (players.length < eng.minPlayers) return send(c.ws, { t: 'error', code: 'game_need_more' });
      const g: TableGame = { table, eng, s: eng.init(players, Date.now()), sentV: -1, sentAt: 0, endedAt: 0 };
      room.games.set(table, g);
      sendGame(room, g);
      return;
    }
    case 'game_act': {
      const room = c.room;
      if (!room) return;
      const g = room.games.get(groupOf(room, tableOf(s.seat))[0]) ?? [...room.games.values()].find((x) => x.s.players.includes(s.id));
      if (!g || !g.s.players.includes(s.id)) return;
      g.eng.act(g.s, s.id, msg.a, Date.now());
      if (!g.eng.hz) sendGame(room, g);
      return;
    }
    case 'weather': {
      // Only the host's weather counts: the café follows the host's city.
      if (!c.room || c.room.host !== c || !msg.w) return;
      const kind = msg.w.kind === 'rain' || msg.w.kind === 'cloud' ? msg.w.kind : 'sun';
      c.room.weather = { kind, tempC: clamp(msg.w.tempC, -10, 50), city: cleanText(String(msg.w.city ?? '')).slice(0, 40), code: Number.isInteger(msg.w.code) ? clamp(msg.w.code as number, 0, 99) : undefined };
      c.room.dirty = true;
      return;
    }
  }
}

setInterval(() => { for (const r of rooms.values()) if (r.clients.size) { catTick(r.keep.cat); broadcast(r, { t: 'cat', cat: r.keep.cat }); } }, 60_000);
setRoomLister((): PublicRoom[] => [...rooms.values()].filter((r) => r.pub?.on && r.clients.size).map((r) => ({ id: r.pub!.id, name: r.pub!.name, city: r.pub!.city, lat: r.pub!.lat, lon: r.pub!.lon, n: r.clients.size })));
const http = createServer(async (req, res) => {
  if (await handleApi(req, res)) return;
  // Health check for hosting providers.
  res.writeHead(200, { 'content-type': 'text/plain' });
  res.end(`viahe-online ok · ${rooms.size} rooms`);
});
const wss = new WebSocketServer({ server: http, maxPayload: 256 * 1024 });

wss.on('connection', (ws) => {
  const c: Client = {
    ws, room: null, lastSay: 0, lastPhoto: 0, lastVoice: 0, lastRadio: 0, rtcWindow: 0, rtcCount: 0, lastKnock: 0, lastNote: 0, lastCat: 0, lastTreat: 0, lastYt: 0, lastRoll: 0, lastPoll: 0, tok: '', alive: true,
    state: { id: randomUUID().slice(0, 8), n: '', c: '#C46A2B', x: 560, y: 300, tx: 560, ty: 300, seat: null, dr: null },
  };
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', (raw) => {
    let msg: ClientMsg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    if (msg && typeof msg === 'object' && typeof msg.t === 'string') handle(c, msg);
  });
  allClients.add(c);
  ws.on('close', () => { leave(c); allClients.delete(c); });
});

function sendGame(room: Room, g: TableGame) {
  if (g.s.v === g.sentV) return;
  g.sentV = g.s.v; g.sentAt = Date.now();
  if (!g.eng.view) { broadcast(room, { t: 'game', table: g.table, state: g.s, now: Date.now() }); return; }
  for (const c of room.clients) send(c.ws, { t: 'game', table: g.table, state: g.eng.view(g.s, c.state.id), now: Date.now() });
}

// Table games tick at 60 Hz; a finished game stays on screen 6 s, then is cleared.
let lastGameTick = Date.now();
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.05, (now - lastGameTick) / 1000);
  lastGameTick = now;
  for (const room of rooms.values()) {
    for (const g of room.games.values()) {
      if (!g.s.over) {
        const here = new Set([...room.clients].map((c) => c.state.id));
        const gone = g.s.players.filter((p) => !here.has(p));
        if (gone.length && g.eng.maxPlayers === 2) { g.s.over = true; g.s.winner = g.s.players.find((p) => here.has(p)) ?? null; g.s.v++; }
        g.eng.tick(g.s, now, dt);
      }
      if (g.s.over) {
        if (!g.endedAt) g.endedAt = now;
        sendGame(room, g);
        if (now - g.endedAt > 6000) { room.games.delete(g.table); broadcast(room, { t: 'game', table: g.table, state: null, now: Date.now() }); }
        continue;
      }
      if (!g.eng.hz || now - g.sentAt >= 1000 / g.eng.hz) sendGame(room, g);
    }
  }
}, 1000 / 60);

// Snapshots at 10 Hz, only for rooms that changed.
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.dirty) continue;
    room.dirty = false;
    broadcast(room, { t: 'snap', players: [...room.clients].map((c) => c.state), weather: room.weather });
  }
}, TICK_MS);

// Drop dead connections every 30 s.
setInterval(() => {
  for (const c of allClients) {
    if (!c.alive) { c.ws.terminate(); continue; }
    c.alive = false;
    c.ws.ping();
  }
}, 30000);

http.listen(PORT, () => console.log(`VIAHE server on :${PORT}`));
