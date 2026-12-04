// WebSocket client for the VIAHE server, with automatic reconnect.
// When no server URL is configured (e.g. the single-file preview) the game runs offline with NPCs only.
import type { ClientMsg, ServerMsg, PlayerState, RoomWeather, EmoteKind } from '../../shared/protocol';

export type NetStatus = 'offline' | 'connecting' | 'online';

export interface NetHandlers {
  welcome(id: string, host: boolean): void;
  snap(players: PlayerState[], weather: RoomWeather | null): void;
  say(id: string, text: string): void;
  emo(id: string, k: EmoteKind): void;
  error(code: string): void;
  status(s: NetStatus): void;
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

  join(room: string, n: string, c: string) {
    this.joinMsg = { t: 'join', room, n, c };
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
}
