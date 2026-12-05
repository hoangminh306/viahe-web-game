// Cờ vua: wooden board, pieces slide, tap a piece to see its moves; promotion asks which piece.
import { MOVE_MS, GLYPH, legalFrom, type CoVua } from '../../../../shared/games/covua.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';

export function covuaView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const board = el('div', 'cv8');
  for (let i = 0; i < 64; i++) board.appendChild(el('i', ((i >> 3) + (i & 7)) % 2 ? 'dk' : 'lt'));
  const taken = el('div', 'xqtaken');
  const promo = el('div', 'cvpromo'); promo.hidden = true;
  const quit = el('button', 'btn', 'Bỏ cuộc'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(phase, barW, board, promo, taken, quit);
  let flip = false, sel = -1, cur: CoVua | null = null, lastV = -1, lastUntil = 0;
  const pieces = new Map<HTMLElement, number>();
  const dots: HTMLElement[] = [];
  const pos = (i: number) => { let r = i >> 3, c = i & 7; if (flip) { r = 7 - r; c = 7 - c; } return { left: `${c * 12.5}%`, top: `${r * 12.5}%` }; };
  const clearSel = () => { sel = -1; dots.splice(0).forEach((d) => d.remove()); board.querySelectorAll('.sel').forEach((p) => p.classList.remove('sel')); promo.hidden = true; };
  const go = (from: number, to: number) => {
    if (!cur) return;
    const isPromo = legalFrom(cur, from).some((m) => m.t === to && m.promo);
    if (!isPromo) { ctx.act({ from, to }); clearSel(); return; }
    promo.textContent = ''; promo.hidden = false;
    for (const p of 'qrbn') {
      const ch = cur.turn === 0 ? p.toUpperCase() : p;
      const b = el('button', 'cvp', GLYPH[ch]); b.type = 'button';
      b.onclick = () => { ctx.act({ from, to, promo: p }); clearSel(); };
      promo.appendChild(b);
    }
  };
  const select = (i: number, pe: HTMLElement) => {
    clearSel(); if (!cur) return;
    sel = i; pe.classList.add('sel');
    const seen = new Set<number>();
    for (const m of legalFrom(cur, i)) {
      if (seen.has(m.t)) continue; seen.add(m.t);
      const d = el('button', 'cvdot' + (cur.b[m.t] !== '.' || m.ep ? ' hit' : '')); d.type = 'button';
      Object.assign(d.style, pos(m.t));
      d.onclick = (e) => { e.stopPropagation(); go(i, m.t); };
      board.appendChild(d); dots.push(d);
    }
  };
  const render = (s: CoVua) => {
    const byIdx = new Map<number, HTMLElement>(); for (const [e, i] of pieces) byIdx.set(i, e);
    if (s.last) {
      const [f, t] = s.last, mover = byIdx.get(f), victim = byIdx.get(t);
      if (mover) {
        if (victim && victim !== mover) { victim.classList.add('gone'); pieces.delete(victim); setTimeout(() => victim.remove(), 350); }
        pieces.set(mover, t);
        // castling: move the rook too
        if (mover.dataset.p?.toLowerCase() === 'k' && Math.abs(t - f) === 2) {
          const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1, rook = byIdx.get(rf);
          if (rook) pieces.set(rook, rt);
        }
      }
    }
    for (const [e, i] of [...pieces]) if (s.b[i] !== e.dataset.p) { e.remove(); pieces.delete(e); }
    const have = new Set(pieces.values());
    for (let i = 0; i < 64; i++) if (s.b[i] !== '.' && !have.has(i)) {
      const ch = s.b[i], p = el('button', 'cvpc ' + (ch === ch.toUpperCase() ? 'w' : 'b'), GLYPH[ch] + '\uFE0E'); p.type = 'button'; p.dataset.p = ch;
      p.onclick = () => {
        const at = pieces.get(p)!; if (!cur || cur.over) return;
        if (sel >= 0 && legalFrom(cur, sel).some((m) => m.t === at)) { go(sel, at); return; }
        const mine = cur.players.indexOf(ctx.me) === cur.turn && (ch === ch.toUpperCase() ? 0 : 1) === cur.turn;
        if (mine) select(at, p); else clearSel();
      };
      board.appendChild(p); pieces.set(p, i);
    }
    for (const [e, i] of pieces) { Object.assign(e.style, pos(i)); e.classList.toggle('last', !!s.last && i === s.last[1]); e.classList.toggle('chk', s.check && e.dataset.p === (s.turn === 0 ? 'K' : 'k')); }
  };
  return {
    update(raw) {
      const s = raw as CoVua; cur = s;
      const me = s.players.indexOf(ctx.me);
      if (flip !== (me === 1)) { flip = me === 1; for (const [e, i] of pieces) Object.assign(e.style, pos(i)); }
      const myTurn = !s.over && me === s.turn;
      phase.textContent = s.over ? `${s.result} ${s.winner ? `${ctx.nameOf(s.winner)} thắng!` : ''}` : (s.check ? 'Chiếu! ' : '') + (myTurn ? `Tới lượt bạn (${s.turn === 0 ? 'Trắng' : 'Đen'})` : `Lượt của ${ctx.nameOf(s.players[s.turn])}`);
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, MOVE_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      quit.hidden = s.over || me < 0;
      if (s.v === lastV) return; lastV = s.v;
      clearSel(); render(s);
      taken.textContent = s.taken ? `Đã ăn: ${[...s.taken].map((c) => GLYPH[c]).join(' ')}` : '';
    },
    destroy() { root.textContent = ''; },
  };
}
