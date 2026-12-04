// Shows the table game overlay for whatever game runs at my table, online (server state) or offline (LocalGame).
import { ENGINES, type BaseState, type GameKind } from '../../../shared/games/index.ts';
import { caroBot, type Caro } from '../../../shared/games/caro.ts';
import { lastSyl, type NoiTu } from '../../../shared/games/noitu.ts';
import type { BauCua } from '../../../shared/games/baucua.ts';
import { TW, TH, type Hockey } from '../../../shared/games/hockey.ts';
import { WORDS } from './words';
import type { View, ViewCtx } from './views/view';
import { baucuaView } from './views/baucua';
import { caroView } from './views/caro';
import { noituView } from './views/noitu';
import { hockeyView } from './views/hockey';

const VIEWS: Record<GameKind, (root: HTMLElement, ctx: ViewCtx) => View> = { baucua: baucuaView, caro: caroView, noitu: noituView, hockey: hockeyView };
export const GAME_TITLE: Record<GameKind, string> = { baucua: 'Bầu cua', caro: 'Cờ caro', noitu: 'Nối từ', hockey: 'Air hockey' };

export class GameOverlay {
  private ov = document.getElementById('gameov')!;
  private body = document.getElementById('gamebody')!;
  private title = document.getElementById('gametitle')!;
  private view: View | null = null;
  private kind: GameKind | null = null;
  private endedV = -1;
  hidden = false; // the viewer closed it (spectating from the street)
  last: BaseState | null = null;

  // onClose: the viewer pressed ×; return true to also end their part (forfeit / stop offline game).
  constructor(private ctx: ViewCtx, private onOver: (s: BaseState) => void, private onClose: (s: BaseState | null) => void) {
    document.getElementById('gameclose')!.addEventListener('click', () => {
      this.hidden = true; this.ov.classList.remove('on');
      this.onClose(this.last);
    });
  }
  // Bring a hidden game back on screen.
  reopen() { if (this.last && !this.last.over) { this.hidden = false; this.ov.classList.add('on'); } }
  get running() { return !!this.last && !this.last.over; }
  setCtx(ctx: ViewCtx) { this.ctx = ctx; }

  show(s: BaseState | null) {
    if (!s) { this.close(); return; }
    this.last = s;
    if (this.kind !== s.kind || !this.view) {
      this.view?.destroy();
      this.body.textContent = '';
      this.body.dataset.kind = s.kind;
      this.kind = s.kind;
      this.view = VIEWS[s.kind](this.body, this.ctx);
      this.title.textContent = GAME_TITLE[s.kind];
      this.hidden = false; this.endedV = -1;
      const d = this.ov.querySelector('.dlg'); d?.classList.remove('reveal'); void (d as HTMLElement)?.offsetWidth; d?.classList.add('reveal');
    }
    this.view.update(s);
    if (!this.hidden) this.ov.classList.add('on');
    if (s.over && this.endedV < 0) { this.endedV = s.v; this.onOver(s); }
  }

  close() {
    this.view?.destroy(); this.view = null; this.kind = null; this.last = null;
    this.ov.classList.remove('on');
  }
  get open() { return this.ov.classList.contains('on'); }
}

// ---------- offline: run the same rules in the page, NPCs play their part
export class LocalGame {
  s: BaseState;
  private timer: number;
  private last = performance.now();
  private botAt = new Map<string, number>();
  private endedAt = 0;

  constructor(kind: GameKind, players: string[], private bots: string[], private onState: (s: BaseState | null) => void) {
    this.s = ENGINES[kind].init(players, Date.now());
    this.timer = window.setInterval(() => this.step(), 1000 / 60);
    onState(this.s);
  }
  act(id: string, a: unknown) { ENGINES[this.s.kind].act(this.s, id, a, Date.now()); this.onState(this.s); }
  stop() { clearInterval(this.timer); }

  private step() {
    const n = performance.now(), dt = Math.min(0.05, (n - this.last) / 1000); this.last = n;
    const now = Date.now(), v = this.s.v;
    if (!this.s.over) { ENGINES[this.s.kind].tick(this.s, now, dt); this.botsPlay(now); }
    else if (!this.endedAt) this.endedAt = now;
    if (this.endedAt && now - this.endedAt > 6000) { this.stop(); this.onState(null); return; }
    if (this.s.v !== v || this.s.kind === 'hockey') this.onState(this.s);
  }

  // Each NPC acts after a human-ish pause.
  private ready(id: string, now: number, min: number, max: number) {
    const at = this.botAt.get(id);
    if (at === undefined) { this.botAt.set(id, now + min + Math.random() * (max - min)); return false; }
    if (now < at) return false;
    this.botAt.delete(id); return true;
  }
  private botsPlay(now: number) {
    const s = this.s;
    for (const b of this.bots) {
      if (s.kind === 'baucua') {
        const g = s as BauCua;
        if (g.phase !== 'bet' || g.ready.includes(b)) continue;
        if (this.ready(b, now, 1500, 5000)) {
          for (let k = 0; k < 1 + Math.floor(Math.random() * 3); k++) this.act(b, { face: Math.floor(Math.random() * 6), amt: [5, 10][Math.floor(Math.random() * 2)] });
          this.act(b, { ready: true });
        }
      } else if (s.kind === 'caro') {
        const g = s as Caro;
        if (g.players[g.turn] === b && this.ready(b, now, 600, 1400)) this.act(b, { cell: caroBot(g) });
      } else if (s.kind === 'noitu') {
        const g = s as NoiTu;
        if (g.veto || g.alive[g.turn] !== b) continue;
        if (this.ready(b, now, 1500, 4500)) {
          const start = lastSyl(g.words[g.words.length - 1].w);
          const opts = WORDS.filter((w) => w.split(' ')[0] === start && !g.words.some((x) => x.w === w));
          if (opts.length) this.act(b, { word: opts[Math.floor(Math.random() * opts.length)] });
        }
      } else if (s.kind === 'hockey') {
        const g = s as Hockey, i = g.players.indexOf(b);
        if (i < 0) continue;
        const p = g.puck, m = g.mal[i];
        const home = i === 0 ? TH - 50 : 50;
        const inMyHalf = i === 0 ? p.y > TH / 2 : p.y < TH / 2;
        const ty = inMyHalf ? p.y + (i === 0 ? 18 : -18) : home;
        const tx = p.x;
        const k = 0.09;
        this.act(b, { x: m.x + (tx - m.x) * k, y: m.y + (ty - m.y) * k });
      }
    }
    void TW;
  }
}
