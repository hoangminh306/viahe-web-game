// Oẳn tù tì: the pick panel, plus the same rules for offline play with NPCs (losers drop out, last winner is champion).
import { RPS_PICK_MS, type RpsPick } from '../../../shared/protocol';
import { handUrl } from '../draw/hands';

export const PICK_SAY: Record<RpsPick, string> = { keo: 'Kéo!', bua: 'Búa!', bao: 'Bao!' };
const BEATS: Record<RpsPick, RpsPick> = { keo: 'bao', bua: 'keo', bao: 'bua' };
const PICKS: RpsPick[] = ['keo', 'bua', 'bao'];
export const randomPick = (): RpsPick => PICKS[Math.floor(Math.random() * 3)];

// Mirrors server/src/rps.ts so offline games follow the same rules.
export function resolveLocal(ids: string[], picks: Record<string, RpsPick>) {
  const used = new Set(ids.map((id) => picks[id]));
  if (used.size !== 2) return { winners: [] as string[], champion: null as string | null, draw: true };
  const [a, b] = [...used];
  const winning = BEATS[a] === b ? a : b;
  const winners = ids.filter((id) => picks[id] === winning);
  return { winners, champion: winners.length === 1 ? winners[0] : null, draw: false };
}

// The pick panel: three hand pictures that bob while the table chants, and a bar running to zero.
export class RpsPanel {
  private el = document.getElementById('rpsov')!;
  private bar = document.getElementById('rpsbar')!;
  private note = document.getElementById('rpsnote')!;
  private chant = document.getElementById('rpschant')!;
  private btns = [...this.el.querySelectorAll<HTMLButtonElement>('[data-rps]')];
  private onPick: ((p: RpsPick) => void) | null = null;
  private timers: number[] = [];

  constructor() {
    this.btns.forEach((b) => {
      b.querySelector('img')!.src = handUrl(b.dataset.rps as RpsPick);
      b.addEventListener('click', () => {
        if (!this.onPick) return;
        const cb = this.onPick; this.onPick = null;
        this.el.classList.add('picked'); b.classList.add('chosen');
        cb(b.dataset.rps as RpsPick);
        this.timers.push(window.setTimeout(() => this.close(), 450));
      });
    });
  }

  open(ms: number, round: number, players: number, onPick: (p: RpsPick) => void) {
    this.close();
    this.onPick = onPick;
    this.note.textContent = round > 1 ? `Vòng ${round} · còn ${players} người` : `${players} người cùng bàn · ai thắng cuối cùng là vô địch!`;
    this.btns.forEach((b) => b.classList.remove('chosen'));
    this.el.classList.remove('picked');
    const words = ['Oẳn…', 'tù…', 'tì!'];
    words.forEach((w, i) => this.timers.push(window.setTimeout(() => { this.chant.textContent = w; this.chant.classList.remove('beat'); void this.chant.offsetWidth; this.chant.classList.add('beat'); }, (i * ms) / 3)));
    this.bar.style.transition = 'none'; this.bar.style.width = '100%';
    void this.bar.offsetWidth;
    this.bar.style.transition = `width ${ms}ms linear`; this.bar.style.width = '0%';
    this.el.classList.add('on');
    this.timers.push(window.setTimeout(() => this.close(), ms));
  }

  close() {
    this.onPick = null;
    this.el.classList.remove('on');
    this.timers.forEach(clearTimeout); this.timers = [];
  }
}

export const PICK_MS = RPS_PICK_MS;
