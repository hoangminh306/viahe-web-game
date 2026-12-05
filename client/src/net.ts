// WebSocket client for the VIAHE server, with automatic reconnect.
// When no server URL is configured (e.g. the single-file preview) the game runs offline with NPCs only.
import type { YtReq, Poll, YtState, ClientMsg, ServerMsg, PlayerState, RoomWeather, EmoteKind, RpsPick, Photo, GameKind, BaseState, Note, Booking, CatState } from '../../shared/protocol';

export type NetStatus = 'offline' | 'connecting' | 'online';

export interface NetHandlers {
  welcome(id: string, host: boolean): void;
  snap(players: PlayerState[], weather: RoomWeather | null): void;
  say(id: string, text: string): void;
  emo(id: string, k: EmoteKind): void;
  error(code: string): void;
  status(s: NetStatus): void;
  rpsRound(table: number, ids: string[], ms: number, round: number): void;
  rpsResult(table: number, picks: Record<string, RpsPick>, winners: string[], champion: string | null, draw: boolean): void;
  photoCall(session: string, table: number, ids: string[], ms: number): void;
  photo(p: Photo): void;
  photos(list: Photo[]): void;
  voice(id: string, audio: string, text: string, ms: number): void;
  radio(m: { by: string; url: string; title: string; credit: string }): void;
  yt(v: YtState | null, now: number, by?: string, op?: string): void;
  roll(by: string, seed: number, pool: number[]): void;
  ytq(list: YtReq[]): void;
  poll(p: Poll | null): void;
  voiceOk(n: number): void;
  rtc(from: string, data: unknown): void;
  knock(kid: string, n: string): void;
  knockRes(ok: boolean, room: string | undefined, name: string): void;
  kicked(): void;
  notes(list: Note[]): void;
  bookings(list: Booking[]): void;
  cat(cat: CatState, by?: string, act?: string, res?: string): void;
  treat(from: string, to: string, dr: number): void;
  tables(merges: [number, number][]): void;
  roomInfo(pub: { id: string; on: boolean; name: string; city: string } | null): void;
  game(table: number, state: BaseState | null, serverNow: number): void;
}

export class Net {
  private ws: WebSocket | null = null;
  private joinMsg: ClientMsg | null = null;
  private retry = 0;
  private lastMove = '';
  private lastMoveAt = 0;
  status: NetStatus = 'offline';

  constructor(private url: string | null, private h: NetHandlers) {}

  get enabled() { return !!this.url; }
  // True after several failed attempts in a row: the server is down or the URL is wrong.
  get failing() { return this.status !== 'online' && this.retry >= 3; }

  join(room: string, n: string, c: string, f?: string, tok?: string) {
    this.joinMsg = { t: 'join', room, n, c, f, tok };
    if (!this.url) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.send(this.joinMsg);
    else this.open();
  }

  private open() {
    if (!this.url) return;
    this.setStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => { this.retry = 0; this.setStatus('online'); if (this.joinMsg) this.send(this.joinMsg); this.lastMove = ''; };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try { m = JSON.parse(String(e.data)); } catch { return; }
      if (m.t === 'welcome') this.h.welcome(m.id, m.host);
      else if (m.t === 'snap') this.h.snap(m.players, m.weather);
      else if (m.t === 'say') this.h.say(m.id, m.text);
      else if (m.t === 'emo') this.h.emo(m.id, m.k);
      else if (m.t === 'error') this.h.error(m.code);
      else if (m.t === 'rps_round') this.h.rpsRound(m.table, m.ids, m.ms, m.round);
      else if (m.t === 'rps_result') this.h.rpsResult(m.table, m.picks, m.winners, m.champion, m.draw);
      else if (m.t === 'photo_call') this.h.photoCall(m.session, m.table, m.ids, m.ms);
      else if (m.t === 'photo') this.h.photo(m.photo);
      else if (m.t === 'photos') this.h.photos(m.list);
      else if (m.t === 'voice') this.h.voice(m.id, m.audio, m.text, m.ms);
      else if (m.t === 'radio') this.h.radio(m);
      else if (m.t === 'yt') this.h.yt(m.v, m.now, m.by, m.op);
      else if (m.t === 'roll') this.h.roll(m.by, m.seed, m.pool);
      else if (m.t === 'ytq') this.h.ytq(m.list);
      else if (m.t === 'poll') this.h.poll(m.poll);
      else if (m.t === 'voice_ok') this.h.voiceOk(m.n);
      else if (m.t === 'rtc') this.h.rtc(m.from, m.data);
      else if (m.t === 'knock') this.h.knock(m.kid, m.n);
      else if (m.t === 'knock_res') this.h.knockRes(m.ok, m.room, m.name);
      else if (m.t === 'kicked') this.h.kicked();
      else if (m.t === 'notes') this.h.notes(m.list);
      else if (m.t === 'bookings') this.h.bookings(m.list);
      else if (m.t === 'cat') this.h.cat(m.cat, m.by, m.act, m.res);
      else if (m.t === 'treat') this.h.treat(m.from, m.to, m.dr);
      else if (m.t === 'tables') this.h.tables(m.merges);
      else if (m.t === 'room_info') this.h.roomInfo(m.pub);
      else if (m.t === 'game') this.h.game(m.table, m.state, m.now);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.setStatus('connecting');
      const delay = Math.min(15000, 1000 * 2 ** this.retry++);
      setTimeout(() => this.open(), delay);
    };
  }

  private setStatus(s: NetStatus) { this.status = s; this.h.status(s); }

  private send(m: ClientMsg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  // Position updates are throttled to 10/s and skipped when nothing changed.
  move(x: number, y: number, tx: number, ty: number, seat: number | null, force = false) {
    const key = [Math.round(x), Math.round(y), Math.round(tx), Math.round(ty), seat].join(',');
    const now = performance.now();
    if (!force && (key === this.lastMove || now - this.lastMoveAt < 100)) return;
    this.lastMove = key; this.lastMoveAt = now;
    this.send({ t: 'move', x: Math.round(x), y: Math.round(y), tx: Math.round(tx), ty: Math.round(ty), seat });
  }
  drink(dr: number | null) { this.send({ t: 'drink', dr }); }
  say(text: string) { this.send({ t: 'say', text }); }
  emo(k: EmoteKind) { this.send({ t: 'emo', k }); }
  weather(w: RoomWeather) { this.send({ t: 'weather', w }); }
  rpsStart() { this.send({ t: 'rps_start' }); }
  rpsPick(pick: RpsPick) { this.send({ t: 'rps_pick', pick }); }
  voice(audio: string, text: string, ms: number) { this.send({ t: 'voice', audio, text, ms }); }
  rtc(to: string, data: unknown) { this.send({ t: 'rtc', to, data }); }
  cam(on: boolean) { this.send({ t: 'cam', on }); }
  roomPub(on: boolean, name: string, city: string, lat: number, lon: number) { this.send({ t: 'room_pub', on, name, city, lat, lon }); }
  knockAt(id: string) { this.send({ t: 'knock', id }); }
  knockAns(kid: string, ok: boolean) { this.send({ t: 'knock_ans', kid, ok }); }
  kick(id: string) { this.send({ t: 'kick', id }); }
  noteAdd(text: string, color: string) { this.send({ t: 'note_add', text, color }); }
  noteDel(id: string) { this.send({ t: 'note_del', id }); }
  book(table: number, at: number, note: string) { this.send({ t: 'book', table, at, note }); }
  bookDel(id: string) { this.send({ t: 'book_del', id }); }
  catAct(act: 'feed' | 'pet' | 'play') { this.send({ t: 'cat', act }); }
  treatTo(to: string, dr: number) { this.send({ t: 'treat', to, dr }); }
  merge(a: number, b: number | null) { this.send({ t: 'merge', a, b }); }
  look(f: string, c: string) { if (this.joinMsg) { this.joinMsg = { ...this.joinMsg, f, c } as typeof this.joinMsg; } this.send({ t: 'look', f, c }); }
  radio(url: string, title: string, credit: string) { this.send({ t: 'radio', url, title, credit }); }
  roll(seed: number, pool: number[]) { this.send({ t: 'roll', seed, pool }); }
  poll(op: 'new' | 'vote' | 'close', a: { q?: string; opts?: string[]; i?: number } = {}) {
    if (op === 'new') this.send({ t: 'poll', op, q: a.q ?? '', opts: a.opts ?? [] }); else if (op === 'vote') this.send({ t: 'poll', op, i: a.i ?? 0 }); else this.send({ t: 'poll', op });
  }
  yt(op: 'load' | 'play' | 'pause' | 'seek' | 'stop' | 'ended', id?: string, pos?: number) { this.send({ t: 'yt', op, id, pos }); }
  ytq(op: 'add' | 'vote' | 'remove', id: string) { this.send({ t: 'ytq', op, id }); }
  gameStart(kind: GameKind) { this.send({ t: 'game_start', kind }); }
  gameAct(a: unknown) { this.send({ t: 'game_act', a }); }
  photoStart() { this.send({ t: 'photo_start' }); }
  photoPart(session: string, img: string | null) { this.send({ t: 'photo_part', session, img }); }
  get online() { return this.status === 'online'; }
}
