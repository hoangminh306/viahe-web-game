// Cờ tướng: wooden board drawn in SVG, round pieces slide to their new square; tap a piece to see where it can go.
import { MOVE_MS, NAMES, legalFrom, type CoTuong } from '../../../../shared/games/cotuong.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';

const LINES = (() => {
  // 9×10 points, 40px apart, 20px margin → 360×400
  let d = '';
  for (let r = 0; r < 10; r++) d += `M20 ${20 + r * 40}H340`;
  for (let c = 0; c < 9; c++) d += c === 0 || c === 8 ? `M${20 + c * 40} 20V380` : `M${20 + c * 40} 20V180M${20 + c * 40} 220V380`;
  d += 'M140 20L220 100M220 20L140 100M140 300L220 380M220 300L140 380';
  return `<svg viewBox="0 0 360 400" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="#6B3E17" stroke-width="1.6"/><text x="90" y="207" font-size="18" fill="#6B3E17" font-family="Quicksand" font-weight="700">SÔNG</text><text x="214" y="207" font-size="18" fill="#6B3E17" font-family="Quicksand" font-weight="700">HÀ</text></svg>`;
})();
export function cotuongView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const board = el('div', 'xq'); board.innerHTML = LINES;
  const taken = el('div', 'xqtaken');
  const quit = el('button', 'btn', 'Bỏ cuộc'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(phase, barW, board, taken, quit);
  let flip = false, sel = -1, cur: CoTuong | null = null, lastV = -1, lastUntil = 0;
  const pos = (i: number) => { let r = Math.floor(i / 9), c = i % 9; if (flip) { r = 9 - r; c = 8 - c; } return { left: `${((20 + c * 40) / 360) * 100}%`, top: `${((20 + r * 40) / 400) * 100}%` }; };
  const pieces = new Map<HTMLElement, number>();
  const dots: HTMLElement[] = [];
  const clearSel = () => { sel = -1; dots.splice(0).forEach((d) => d.remove()); board.querySelectorAll('.sel').forEach((p) => p.classList.remove('sel')); };
  const myColor = () => (cur ? cur.players.indexOf(ctx.me) : -1);
  const select = (i: number, pe: HTMLElement) => {
    clearSel(); if (!cur) return;
    sel = i; pe.classList.add('sel');
    for (const t of legalFrom(cur.b, i)) {
      const d = el('button', 'xqdot' + (cur.b[t] !== '.' ? ' hit' : '')); d.type = 'button';
      Object.assign(d.style, pos(t));
      d.onclick = (e) => { e.stopPropagation(); ctx.act({ from: sel, to: t }); clearSel(); };
      board.appendChild(d); dots.push(d);
    }
  };
  const render = (s: CoTuong) => {
    // reuse piece elements so moves slide: match the piece that left `from` to the one now at `to`
    const byIdx = new Map<number, HTMLElement>(); for (const [e, i] of pieces) byIdx.set(i, e);
    if (s.last) {
      const [f, t] = s.last, mover = byIdx.get(f), victim = byIdx.get(t);
      if (mover && s.b[f] === '.') {
        if (victim && victim !== mover) { victim.classList.add('gone'); pieces.delete(victim); setTimeout(() => victim.remove(), 400); }
        pieces.set(mover, t); byIdx.delete(f); byIdx.set(t, mover);
      }
    }
    const want = new Set<number>();
    for (let i = 0; i < 90; i++) if (s.b[i] !== '.') want.add(i);
    for (const [e, i] of [...pieces]) if (!want.has(i) || e.dataset.p !== s.b[i]) { e.remove(); pieces.delete(e); }
    const have = new Set(pieces.values());
    for (const i of want) if (!have.has(i)) {
      const ch = s.b[i], p = el('button', 'xqp ' + (ch === ch.toUpperCase() ? 'red' : 'blk'), NAMES[ch]); p.type = 'button'; p.dataset.p = ch;
      p.onclick = () => {
        const at = pieces.get(p)!; if (!cur || cur.over) return;
        if (sel >= 0 && legalFrom(cur.b, sel).includes(at)) { ctx.act({ from: sel, to: at }); clearSel(); return; }
        const mine = myColor() === cur.turn && (ch === ch.toUpperCase() ? 0 : 1) === cur.turn;
        if (mine) select(at, p); else clearSel();
      };
      board.appendChild(p); pieces.set(p, i);
    }
    for (const [e, i] of pieces) { Object.assign(e.style, pos(i)); e.classList.toggle('last', !!s.last && i === s.last[1]); e.classList.toggle('chk', s.check && e.dataset.p === (s.turn === 0 ? 'K' : 'k')); }
  };
  return {
    update(raw) {
      const s = raw as CoTuong; cur = s;
      const me = s.players.indexOf(ctx.me);
      flip = me === 1;
      const myTurn = !s.over && me === s.turn;
      const who = (t: number) => `${ctx.nameOf(s.players[t])} (${t === 0 ? 'Đỏ' : 'Đen'})`;
      phase.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} thắng!` : 'Hòa!') : (s.check ? 'Chiếu tướng! ' : '') + (myTurn ? `Tới lượt bạn (${s.turn === 0 ? 'Đỏ' : 'Đen'})` : `Lượt của ${who(s.turn)}`);
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, MOVE_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      quit.hidden = s.over || me < 0;
      if (s.v === lastV) return; lastV = s.v;
      clearSel(); render(s);
      taken.textContent = s.taken ? `Đã ăn: ${[...s.taken].map((c) => NAMES[c]).join(' ')}` : '';
      if (s.check && !s.over) { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
    },
    destroy() { root.textContent = ''; },
  };
}
