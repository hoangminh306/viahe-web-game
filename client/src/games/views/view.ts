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
// A bar that runs from full to empty between now and `until` (host clock).
export function runBar(bar: HTMLElement, until: number, total: number, ctx: ViewCtx) {
  const left = Math.max(0, until - ctx.serverNow());
  bar.style.transition = 'none';
  bar.style.width = `${Math.min(100, (left / total) * 100)}%`;
  void bar.offsetWidth;
  bar.style.transition = `width ${left}ms linear`;
  bar.style.width = '0%';
}
