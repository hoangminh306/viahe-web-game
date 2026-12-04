// Cờ caro board: X and O pop in, the last move rings, the winning five pulse.
import { N, MOVE_MS, type Caro } from '../../../../shared/games/caro.ts';
import { el, runBar, type View, type ViewCtx } from './view';

export function caroView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const grid = el('div', 'caro');
  const cells = Array.from({ length: N * N }, (_, i) => {
    const b = el('button', 'cc'); b.type = 'button'; b.setAttribute('aria-label', `Ô ${Math.floor(i / N) + 1}-${(i % N) + 1}`);
    b.addEventListener('click', () => ctx.act({ cell: i }));
    grid.appendChild(b); return b;
  });
  const quit = el('button', 'btn', 'Bỏ cuộc'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(phase, barW, grid, quit);
  let lastV = -1, lastUntil = 0;
  return {
    update(raw) {
      const s = raw as Caro;
      if (s.v === lastV) return; lastV = s.v;
      for (let i = 0; i < N * N; i++) {
        const ch = s.board[i], c = cells[i];
        if (ch !== '.' && !c.dataset.m) { c.dataset.m = ch; c.textContent = ch === 'x' ? '✕' : '◯'; c.classList.add(ch === 'x' ? 'mx' : 'mo', 'pop'); }
        c.classList.toggle('last', i === s.last);
        c.classList.toggle('five', !!s.line?.includes(i));
      }
      const myTurn = !s.over && s.players[s.turn] === ctx.me;
      grid.classList.toggle('myturn', myTurn);
      const who = s.players[s.turn];
      phase.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} thắng!` : 'Hòa!') : myTurn ? `Tới lượt bạn (${s.turn === 0 ? '✕' : '◯'})` : `Lượt của ${ctx.nameOf(who)} (${s.turn === 0 ? '✕' : '◯'})`;
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, MOVE_MS, ctx); lastUntil = s.until; }
      if (s.over) bar.style.width = '0%';
      quit.hidden = s.over || !s.players.includes(ctx.me);
    },
    destroy() { root.textContent = ''; },
  };
}
