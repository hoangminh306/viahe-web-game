// Ô ăn quan: a hand picks up stones and drops them one by one along the board, captures fly to the player's pile.
import { MOVE_MS, legal, type OAnQuan, type Cell } from '../../../../shared/games/oanquan.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';

// screen order (seen from player 0): top row 11..7 left→right, bottom row 1..5, quan 0 left, 6 right.
// Player 1 sees the board turned around so their own row is at the bottom.
export function oanquanView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const pileTop = el('div', 'oqpile'); const pileBot = el('div', 'oqpile');
  const board = el('div', 'oq');
  const cells: HTMLElement[] = [];
  let TOP: number[] = [];
  const build = (flip: boolean) => {
    TOP = flip ? [5, 4, 3, 2, 1] : [11, 10, 9, 8, 7];
    const BOT = flip ? [7, 8, 9, 10, 11] : [1, 2, 3, 4, 5];
    const mk = (i: number, cls: string) => { const c = el('div', 'oqc ' + cls); c.dataset.i = String(i); cells[i] = c; return c; };
    board.appendChild(mk(flip ? 6 : 0, 'quan l'));
    const mid = el('div', 'oqmid');
    const tr = el('div', 'oqrow'), br = el('div', 'oqrow');
    for (const i of TOP) tr.appendChild(mk(i, 'dan'));
    for (const i of BOT) br.appendChild(mk(i, 'dan'));
    mid.append(tr, br); board.append(mid, mk(flip ? 0 : 6, 'quan r'), hand);
  };
  const hand = el('div', 'oqhand', '✋');
  const quit = el('button', 'btn', 'Bỏ cuộc'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(phase, barW, pileTop, board, pileBot, quit);

  let shown: Cell[] = [], lastV = -1, lastUntil = 0, anim = 0, chosen = -1;
  const paint = (b: Cell[]) => {
    b.forEach((c, i) => {
      const e = cells[i]; e.textContent = '';
      if (c.q) e.appendChild(el('i', 'big'));
      for (let k = 0; k < Math.min(c.d, 14); k++) { const d = el('i', 'st'); d.style.setProperty('--a', `${(k * 137) % 360}deg`); d.style.setProperty('--r', `${6 + (k % 4) * 4}px`); e.appendChild(d); }
      e.appendChild(el('b', 'n', String(c.d + c.q * 10)));
    });
  };
  const moveHand = (i: number) => {
    const r = cells[i].getBoundingClientRect(), br2 = board.getBoundingClientRect();
    hand.style.transform = `translate(${r.left - br2.left + r.width / 2 - 14}px, ${r.top - br2.top + r.height / 2 - 30}px)`;
  };
  // arrows on my own cells: tap a cell, then pick a side
  board.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const arrow = t.closest<HTMLElement>('.oqarr');
    if (arrow) { ctx.act({ cell: chosen, dir: Number(arrow.dataset.dir) }); clearArrows(); return; }
    const c = t.closest<HTMLElement>('.oqc.can'); if (!c) return;
    clearArrows(); chosen = Number(c.dataset.i);
    const top = TOP.includes(chosen);
    for (const [txt, vis] of [['◀', -1], ['▶', 1]] as const) {
      const a = el('button', 'oqarr', txt); a.type = 'button';
      a.dataset.dir = String(top ? -vis : vis); // the top row runs right-to-left in index order
      c.appendChild(a);
    }
  });
  const clearArrows = () => { board.querySelectorAll('.oqarr').forEach((a) => a.remove()); };
  let cur: OAnQuan | null = null;
  const settle = (s: OAnQuan) => {
    shown = s.cells.map((c) => ({ ...c })); paint(shown); hand.classList.remove('on');
    const myP = s.players.indexOf(ctx.me) as 0 | 1 | -1;
    const can = !s.over && myP === s.turn ? legal(s, s.turn) : [];
    cells.forEach((c, i) => c.classList.toggle('can', can.includes(i)));
  };
  return {
    update(raw) {
      const s = raw as OAnQuan; cur = s;
      const myP = s.players.indexOf(ctx.me);
      if (!cells.length) build(myP === 1);
      const [botP, topP] = myP === 1 ? [1, 0] : [0, 1];
      pileBot.textContent = `${ctx.nameOf(s.players[botP])}: ${s.score[botP]} điểm`; pileBot.style.borderColor = ctx.colorOf(s.players[botP]);
      pileTop.textContent = `${ctx.nameOf(s.players[topP])}: ${s.score[topP]} điểm`; pileTop.style.borderColor = ctx.colorOf(s.players[topP]);
      const myTurn = !s.over && myP === s.turn;
      phase.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} thắng ${Math.max(...s.score)} – ${Math.min(...s.score)}!` : 'Hòa!') : myTurn ? 'Tới lượt bạn: chạm một ô của bạn, rồi chọn hướng rải' : `${ctx.nameOf(s.players[s.turn])} đang rải quân…`;
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, MOVE_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      quit.hidden = s.over || myP < 0;
      if (s.v === lastV) return; lastV = s.v;
      clearArrows();
      if (!s.before || !s.trace.length) { settle(s); return; }
      // replay the move step by step
      const id = ++anim; const b = s.before.map((c) => ({ ...c })); let hold = 0;
      cells.forEach((c) => c.classList.remove('can'));
      hand.classList.add('on'); paint(b);
      let k = 0;
      const step = () => {
        if (id !== anim) return;
        if (k >= s.trace.length) { setTimeout(() => id === anim && cur && settle(cur), 250); return; }
        const t = s.trace[k++]; moveHand(t.i);
        const c = cells[t.i];
        if (t.t === 'take') { hold = b[t.i].d; b[t.i].d = 0; }
        else if (t.t === 'sow') { b[t.i].d++; hold--; }
        else if (t.t === 'cap') { b[t.i] = { d: 0, q: 0 }; c.classList.remove('cap'); void c.offsetWidth; c.classList.add('cap'); }
        else if (t.t === 'refill') b[t.i].d = 1;
        hand.dataset.n = hold > 0 ? String(hold) : '';
        paint(b); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
        setTimeout(step, t.t === 'cap' ? 420 : 170);
      };
      step();
    },
    destroy() { anim++; root.textContent = ''; },
  };
}
