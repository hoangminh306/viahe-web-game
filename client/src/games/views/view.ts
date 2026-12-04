import type { BaseState } from '../../../../shared/protocol';

export interface ViewCtx {
  me: string; // my player id in this game ('me' offline)
  nameOf(id: string): string;
  colorOf(id: string): string;
  act(a: unknown): void;
  serverNow(): number; // the host's clock, for timers
}
export interface View {
  update(s: BaseState): void;
  destroy(): void;
}
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
// A bar that runs from full to empty between now and `until` (host clock), with the seconds left on it.
// Driven by one animation loop so it works even if the bar was hidden when the turn started.
const bars = new Map<HTMLElement, { until: number; total: number; ctx: ViewCtx }>();
export function runBar(bar: HTMLElement, until: number, total: number, ctx: ViewCtx) {
  bars.set(bar, { until, total, ctx });
  if (!bar.parentElement!.querySelector('.secs')) bar.parentElement!.appendChild(el('b', 'secs'));
}
export function stopBar(bar: HTMLElement) {
  bars.delete(bar); bar.style.width = '0%';
  const s = bar.parentElement?.querySelector('.secs'); if (s) s.textContent = '';
}
function frame() {
  for (const [bar, b] of bars) {
    if (!bar.isConnected) { bars.delete(bar); continue; }
    const left = Math.max(0, b.until - b.ctx.serverNow());
    bar.style.transition = 'none';
    bar.style.width = `${Math.min(100, (left / b.total) * 100)}%`;
    bar.classList.toggle('low', left < 5000);
    const s = bar.parentElement!.querySelector('.secs');
    if (s) s.textContent = `${Math.ceil(left / 1000)}s`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
