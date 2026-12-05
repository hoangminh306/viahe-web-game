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
import { dovuiView } from './views/dovui';
import { oanquanView } from './views/oanquan';
import { cotuongView } from './views/cotuong';
import { tienlenView } from './views/tienlen';
import { covuaView } from './views/covua';
import { veveView } from './views/veve';
import { lotoView } from './views/loto';
import { dacauView } from './views/dacau';
import type { DaCau } from '../../../shared/games/dacau.ts';
import { peekWord, WORDS as VV_WORDS, type VeVe } from '../../../shared/games/veve.ts';
import { rowDone, type LoTo } from '../../../shared/games/loto.ts';
import { chessBot, type CoVua } from '../../../shared/games/covua.ts';
import { peekAnswer, type DoVui } from '../../../shared/games/dovui.ts';
import { oaqBot, type OAnQuan } from '../../../shared/games/oanquan.ts';
import { xqBot, type CoTuong } from '../../../shared/games/cotuong.ts';
import { tlBot, type TienLen } from '../../../shared/games/tienlen.ts';

const VIEWS: Record<GameKind, (root: HTMLElement, ctx: ViewCtx) => View> = { baucua: baucuaView, caro: caroView, noitu: noituView, hockey: hockeyView, dovui: dovuiView, oanquan: oanquanView, cotuong: cotuongView, tienlen: tienlenView, covua: covuaView, veve: veveView, loto: lotoView, dacau: dacauView };
export const GAME_TITLE: Record<GameKind, string> = { baucua: 'Bầu cua', caro: 'Cờ caro', noitu: 'Nối từ', hockey: 'Air hockey', dovui: 'Đố vui Việt Nam', oanquan: 'Ô ăn quan', cotuong: 'Cờ tướng', tienlen: 'Tiến lên', covua: 'Cờ vua', veve: 'Vẽ đoán chữ', loto: 'Lô tô', dacau: 'Đá cầu' };

export class GameOverlay {
  private ov = document.getElementById('gameov')!;
  private body = document.getElementById('gamebody')!;
  private title = document.getElementById('gametitle')!;
  private view: View | null = null;
  private kind: GameKind | null = null;
  private endedV = -1;
  private gen = 0; // bumped per game so a late timer from the last game can't hide the next one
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
      this.hidden = false; this.endedV = -1; this.gen++;
      const d = this.ov.querySelector('.dlg'); d?.classList.remove('reveal'); void (d as HTMLElement)?.offsetWidth; d?.classList.add('reveal');
    }
    this.view.update(s);
    if (!this.hidden) this.ov.classList.add('on');
    // Show the result for a moment, then step aside so the win can be celebrated in the café.
    if (s.over && this.endedV < 0) {
      this.endedV = s.v;
      const g = this.gen;
      setTimeout(() => { if (g !== this.gen) return; this.hidden = true; this.ov.classList.remove('on'); this.onOver(s); }, 1800);
    }
  }

  close() {
    this.view?.destroy(); this.view = null; this.kind = null; this.last = null; this.gen++;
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
    this.emit();
  }
  // what I may see (hidden hands stay hidden offline too)
  private emit() { const e = ENGINES[this.s.kind]; this.onState(e.view ? e.view(this.s, 'me') : this.s); }
  act(id: string, a: unknown) {
    ENGINES[this.s.kind].act(this.s, id, a, Date.now());
    // offline, only NPCs would be left after you quit: end the game instead of letting them play on
    if ((a as { quit?: boolean } | null)?.quit && !this.s.over && !this.s.players.some((p) => !this.bots.includes(p))) { this.s.over = true; this.s.v++; }
    this.emit();
  }
  stop() { clearInterval(this.timer); }

  private step() {
    const n = performance.now(), dt = Math.min(0.05, (n - this.last) / 1000); this.last = n;
    const now = Date.now(), v = this.s.v;
    if (!this.s.over) { ENGINES[this.s.kind].tick(this.s, now, dt); this.botsPlay(now); }
    else if (!this.endedAt) this.endedAt = now;
    if (this.endedAt && now - this.endedAt > 6000) { this.stop(); this.onState(null); return; }
    if (this.s.v !== v || this.s.kind === 'hockey') this.emit();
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
        if (b === g.dealer) { if ((g.phase === 'shake' && this.ready(b, now, 1200, 2500)) || (g.phase === 'bet' && this.ready(b, now, 9000, 12000))) this.act(b, g.phase === 'shake' ? { shake: true } : { open: true }); continue; }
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
      } else if (s.kind === 'dovui') {
        const g = s as DoVui;
        if (g.phase !== 'ask' || g.picks[b] !== undefined) continue;
        // NPCs know about 60% of the answers
        if (this.ready(b, now, 3000, 11000)) this.act(b, { pick: Math.random() < 0.6 ? peekAnswer(g) : Math.floor(Math.random() * 4) });
      } else if (s.kind === 'oanquan') {
        const g = s as OAnQuan;
        if (g.players[g.turn] === b && this.ready(b, now, 2200 + g.trace.length * 180, 3500 + g.trace.length * 180)) this.act(b, oaqBot(g));
      } else if (s.kind === 'cotuong') {
        const g = s as CoTuong;
        if (g.players[g.turn] === b && this.ready(b, now, 900, 2200)) { const m = xqBot(g); if (m) this.act(b, m); }
      } else if (s.kind === 'veve') {
        const g = s as VeVe;
        if (g.phase === 'draw' && g.drawer === b) { if (this.ready(b, now, 1200, 2000)) this.act(b, { pass: true }); continue; } // NPCs don't draw: they pass
        if (g.phase !== 'draw' || g.solved.includes(b)) continue;
        // NPCs get it after a while (sooner when the picture has many strokes), with a few wrong tries first
        const t = (now - (g.until - 80000)) / 1000;
        if (this.ready(b, now, 6000, 14000)) this.act(b, { guess: t > 20 + Math.random() * 30 && g.strokes.length > 3 && Math.random() < 0.5 ? peekWord(g) : VV_WORDS[Math.floor(Math.random() * VV_WORDS.length)] });
      } else if (s.kind === 'dacau') {
        // NPCs kick close to the landing, and miss now and then (more often in a long rally)
        const g = s as DaCau;
        if (g.to === b && !g.dropAt && g.lives[b] > 0) {
          const plan = this.botAt.get(b);
          if (plan === undefined) this.botAt.set(b, Math.random() < 0.12 + g.rally * 0.01 ? g.land + 400 : g.land - 200 + Math.random() * 320);
          else if (now >= plan) { this.botAt.delete(b); if (now - g.land < 300) this.act(b, { kick: true }); }
        } else this.botAt.delete(b);
      } else if (s.kind === 'loto') {
        const g = s as LoTo;
        const row = g.cards[b]?.findIndex((r) => rowDone(r, g.called)) ?? -1;
        if (row >= 0 && this.ready(b, now, 1500, 3500)) this.act(b, { kinh: row });
      } else if (s.kind === 'covua') {
        const g = s as CoVua;
        if (g.players[g.turn] === b && this.ready(b, now, 900, 2200)) { const m = chessBot(g); if (m) this.act(b, m); }
      } else if (s.kind === 'tienlen') {
        const g = s as TienLen, i = g.players.indexOf(b);
        if (g.turn === i && this.ready(b, now, 900, 2200)) this.act(b, tlBot(g, i));
      } else if (s.kind === 'hockey') {
        const g = s as Hockey, i = g.players.indexOf(b);
        if (i < 0) continue;
        this.act(b, hockeyBot(g, i, now));
      }
    }
    void TW;
  }
}

// NPC air hockey: guard the goal, and when the puck is on our side get behind it and hit toward the other goal.
const hb = new WeakMap<Hockey, { back: number }>();
function hockeyBot(g: Hockey, i: number, now: number) {
  const p = g.puck, m = g.mal[i];
  const st = hb.get(g) ?? { back: 0 }; hb.set(g, st);
  const dir = i === 0 ? -1 : 1; // the way we shoot (toward the opponent goal)
  const goalY = i === 0 ? TH - 30 : 30;
  const mine = i === 0 ? p.y > TH / 2 : p.y < TH / 2;
  let tx: number, ty: number, k = 0.12;
  if (now < st.back) { tx = m.x + (TW / 2 - m.x) * 0.5; ty = goalY; k = 0.2; } // backing off after a stall
  else if (!mine) { tx = TW / 2 + (p.x - TW / 2) * 0.5; ty = goalY - dir * 40; }
  else {
    // aim point: behind the puck on the line from the opponent goal through the puck
    const gx = TW / 2, gy = i === 0 ? 0 : TH;
    const ax = p.x - gx, ay = p.y - gy, ad = Math.hypot(ax, ay) || 1;
    const behind = { x: p.x + (ax / ad) * 30, y: p.y + (ay / ad) * 30 };
    const close = Math.hypot(m.x - behind.x, m.y - behind.y) < 14;
    if (close) { tx = p.x - (ax / ad) * 40; ty = p.y - (ay / ad) * 40; k = 0.45; } // strike through the puck
    else { tx = behind.x; ty = behind.y; k = 0.16; }
    // pinned against our own wall/corner: back away, the puck gets nudged free
    if (Math.hypot(p.vx, p.vy) < 20 && Math.hypot(m.x - p.x, m.y - p.y) < 40 && (p.x < 40 || p.x > TW - 40)) st.back = now + 700;
  }
  return { x: m.x + (tx - m.x) * k, y: m.y + (ty - m.y) * k };
}
