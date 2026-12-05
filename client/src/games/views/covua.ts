// Cờ vua: wooden board with coordinates, our own drawn pieces that slide, last move and check marked,
// player bars with captured pieces, tap a piece to see its moves; promotion asks which piece.
import { MOVE_MS, legalFrom, type CoVua } from '../../../../shared/games/covua.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';
import { pieceSvg, PIECE_NAME, VALUE } from './chesspieces';

export function covuaView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const mkPlayer = () => { const r = el('div', 'cvpl'); const dot = el('i', 'cvdotc'); const nm = el('b'); const tk = el('span', 'cvtk'); const adv = el('small', 'cvadv'); r.append(dot, nm, tk, adv); return { r, dot, nm, tk, adv }; };
  const top = mkPlayer(), bot = mkPlayer();
  const frame = el('div', 'cvframe');
  const board = el('div', 'cv8');
  for (let i = 0; i < 64; i++) board.appendChild(el('i', ((i >> 3) + (i & 7)) % 2 ? 'dk' : 'lt'));
  const files = el('div', 'cvfiles'), ranks = el('div', 'cvranks');
  for (let i = 0; i < 8; i++) { files.appendChild(el('span')); ranks.appendChild(el('span')); }
  const hlFrom = el('i', 'cvhl'), hlTo = el('i', 'cvhl'), chk = el('i', 'cvchk');
  hlFrom.hidden = hlTo.hidden = chk.hidden = true;
  board.append(hlFrom, hlTo, chk);
  frame.append(ranks, board, files);
  const promo = el('div', 'cvpromo'); promo.hidden = true;
  const quit = el('button', 'btn cvquit', 'Bỏ cuộc'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(phase, barW, top.r, frame, bot.r, promo, quit);
  let flip = false, sel = -1, cur: CoVua | null = null, lastV = -1, lastUntil = 0;
  const pieces = new Map<HTMLElement, number>();
  const dots: HTMLElement[] = [];
  const pos = (i: number) => { let r = i >> 3, c = i & 7; if (flip) { r = 7 - r; c = 7 - c; } return { left: `${c * 12.5}%`, top: `${r * 12.5}%` }; };
  const labels = () => {
    [...files.children].forEach((e, i) => { e.textContent = 'abcdefgh'[flip ? 7 - i : i]; });
    [...ranks.children].forEach((e, i) => { e.textContent = String(flip ? i + 1 : 8 - i); });
  };
  labels();
  const clearSel = () => { sel = -1; dots.splice(0).forEach((d) => d.remove()); board.querySelectorAll('.sel').forEach((p) => p.classList.remove('sel')); promo.hidden = true; };
  const go = (from: number, to: number) => {
    if (!cur) return;
    const isPromo = legalFrom(cur, from).some((m) => m.t === to && m.promo);
    if (!isPromo) { ctx.act({ from, to }); clearSel(); return; }
    promo.textContent = ''; promo.hidden = false;
    promo.appendChild(el('span', 'cvpromot', 'Phong cấp thành:'));
    for (const p of 'qrbn') {
      const ch = cur.turn === 0 ? p.toUpperCase() : p;
      const b = el('button', 'cvp'); b.type = 'button'; b.innerHTML = pieceSvg(ch); b.title = PIECE_NAME[p]; b.setAttribute('aria-label', PIECE_NAME[p]);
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
      d.setAttribute('aria-label', `Đi tới ${'abcdefgh'[m.t & 7]}${8 - (m.t >> 3)}`);
      Object.assign(d.style, pos(m.t));
      d.onclick = (e) => { e.stopPropagation(); go(i, m.t); };
      board.appendChild(d); dots.push(d);
    }
  };
  const marks = (s: CoVua) => {
    if (s.last) { Object.assign(hlFrom.style, pos(s.last[0])); Object.assign(hlTo.style, pos(s.last[1])); }
    hlFrom.hidden = hlTo.hidden = !s.last;
    const k = s.b.indexOf(s.turn === 0 ? 'K' : 'k');
    chk.hidden = !s.check || k < 0; if (k >= 0) Object.assign(chk.style, pos(k));
  };
  const render = (s: CoVua) => {
    const byIdx = new Map<number, HTMLElement>(); for (const [e, i] of pieces) byIdx.set(i, e);
    if (s.last) {
      const [f, t] = s.last, mover = byIdx.get(f), victim = byIdx.get(t);
      if (mover) {
        if (victim && victim !== mover) { victim.classList.add('gone'); pieces.delete(victim); setTimeout(() => victim.remove(), 350); }
        pieces.set(mover, t);
        if (mover.dataset.p?.toLowerCase() === 'k' && Math.abs(t - f) === 2) {
          const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1, rook = byIdx.get(rf);
          if (rook) pieces.set(rook, rt);
        }
      }
    }
    for (const [e, i] of [...pieces]) if (s.b[i] !== e.dataset.p) { e.remove(); pieces.delete(e); }
    const have = new Set(pieces.values());
    for (let i = 0; i < 64; i++) if (s.b[i] !== '.' && !have.has(i)) {
      const ch = s.b[i], p = el('button', 'cvpc'); p.type = 'button'; p.dataset.p = ch; p.innerHTML = pieceSvg(ch);
      p.setAttribute('aria-label', `${PIECE_NAME[ch.toLowerCase()]} ${ch === ch.toUpperCase() ? 'trắng' : 'đen'}`);
      p.onclick = () => {
        const at = pieces.get(p)!; if (!cur || cur.over) return;
        if (sel >= 0 && legalFrom(cur, sel).some((m) => m.t === at)) { go(sel, at); return; }
        const mine = cur.players.indexOf(ctx.me) === cur.turn && (ch === ch.toUpperCase() ? 0 : 1) === cur.turn;
        if (mine) select(at, p); else clearSel();
      };
      board.appendChild(p); pieces.set(p, i);
    }
    for (const [e, i] of pieces) Object.assign(e.style, pos(i));
    marks(s);
  };
  const players = (s: CoVua) => {
    const meIdx = s.players.indexOf(ctx.me), low = meIdx === 1 ? 1 : 0; // the bottom bar is you (or White when watching)
    const taken = [...(s.taken ?? '')];
    const score = (side: number) => taken.filter((c) => (side === 0) === (c === c.toLowerCase())).reduce((a, c) => a + VALUE[c.toLowerCase()], 0);
    for (const [ui, side] of [[bot, low], [top, 1 - low]] as const) {
      ui.dot.className = 'cvdotc ' + (side === 0 ? 'w' : 'b');
      ui.nm.textContent = ctx.nameOf(s.players[side]);
      ui.tk.innerHTML = taken.filter((c) => (side === 0) === (c === c.toLowerCase())).sort((a, b) => VALUE[b.toLowerCase()] - VALUE[a.toLowerCase()]).map(pieceSvg).join('');
      const d = score(side) - score(1 - side); ui.adv.textContent = d > 0 ? `+${d}` : '';
      ui.r.classList.toggle('turn', !s.over && s.turn === side);
    }
  };
  return {
    update(raw) {
      const s = raw as CoVua; cur = s;
      const me = s.players.indexOf(ctx.me);
      if (flip !== (me === 1)) { flip = me === 1; labels(); for (const [e, i] of pieces) Object.assign(e.style, pos(i)); for (const d of dots) d.remove(); marks(s); }
      const myTurn = !s.over && me === s.turn;
      phase.textContent = s.over ? `${s.result} ${s.winner ? `${ctx.nameOf(s.winner)} thắng!` : ''}` : (s.check ? 'Chiếu! ' : '') + (myTurn ? `Tới lượt bạn (${s.turn === 0 ? 'Trắng' : 'Đen'})` : `Lượt của ${ctx.nameOf(s.players[s.turn])}`);
      phase.classList.toggle('cvcheck', !s.over && s.check);
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, MOVE_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      quit.hidden = s.over || me < 0;
      if (s.v === lastV) return; lastV = s.v;
      clearSel(); render(s); players(s);
    },
    destroy() { root.textContent = ''; },
  };
}
