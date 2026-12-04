// Oẳn tù tì "ai trả tiền": the pick panel, plus the same rules for offline play with NPCs.
import { RPS_PICK_MS, type RpsPick } from '../../../shared/protocol';

export const PICK_SAY: Record<RpsPick, string> = { keo: 'Kéo!', bua: 'Búa!', bao: 'Bao!' };
const BEATS: Record<RpsPick, RpsPick> = { keo: 'bao', bua: 'keo', bao: 'bua' };
const PICKS: RpsPick[] = ['keo', 'bua', 'bao'];
export const randomPick = (): RpsPick => PICKS[Math.floor(Math.random() * 3)];

// Mirrors server/src/rps.ts so offline games follow the same rules.
export function resolveLocal(ids: string[], picks: Record<string, RpsPick>) {
  const used = new Set(ids.map((id) => picks[id]));
  if (used.size !== 2) return { losers: [] as string[], payer: null as string | null, draw: true };
  const [a, b] = [...used];
  const losing = BEATS[a] === b ? b : a;
  const losers = ids.filter((id) => picks[id] === losing);
  return { losers, payer: losers.length === 1 ? losers[0] : null, draw: false };
}

// The panel with three big buttons and a countdown bar.
export class RpsPanel {
  private el = document.getElementById('rpsov')!;
  private bar = document.getElementById('rpsbar')!;
  private note = document.getElementById('rpsnote')!;
  private onPick: ((p: RpsPick) => void) | null = null;
  private timer = 0;

  constructor() {
    this.el.querySelectorAll<HTMLButtonElement>('[data-rps]').forEach((b) =>
      b.addEventListener('click', () => {
        const cb = this.onPick;
        this.close();
        cb?.(b.dataset.rps as RpsPick);
      }));
  }

  open(ms: number, round: number, players: number, onPick: (p: RpsPick) => void) {
    this.onPick = onPick;
    this.note.textContent = round > 1 ? `Vòng ${round}: ${players} người chơi lại` : `${players} người cùng bàn. Ai thua bao cả bàn!`;
    this.bar.style.transition = 'none'; this.bar.style.width = '100%';
    void this.bar.offsetWidth;
    this.bar.style.transition = `width ${ms}ms linear`; this.bar.style.width = '0%';
    this.el.classList.add('on');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.close(), ms);
  }

  close() { this.onPick = null; this.el.classList.remove('on'); clearTimeout(this.timer); }
}

export const PICK_MS = RPS_PICK_MS;
