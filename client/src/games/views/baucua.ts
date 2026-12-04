// Bầu cua: the dealer's hands shake the plate and bowl, players bet on picture tiles, the dealer lifts the bowl.
import { FACES, CHIPS, BET_MS, SHAKE_WAIT_MS, bettors, type BauCua } from '../../../../shared/games/baucua.ts';
import { el, runBar, type View, type ViewCtx } from './view';

export const FACE_ART = ['🦌', '', '🐓', '🐟', '🦀', '🦐'];
// Bầu (gourd) has no emoji, so it's drawn.
export const GOURD = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4c2 0 3 2 3 4 0 3-2 4-2 6 0 2 9 5 9 14 0 7-6 10-10 10s-10-3-10-10c0-9 9-12 9-14 0-2-2-3-2-6 0-2 1-4 3-4z" fill="#C9A24A" stroke="#7A5A22" stroke-width="1.5"/><path d="M20 4c3-3 7-2 8 0" stroke="#3E7A52" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
const faceNode = (f: number) => { const s = el('span', 'face'); if (f === 1) s.innerHTML = GOURD; else s.textContent = FACE_ART[f]; return s; };

export function baucuaView(root: HTMLElement, ctx: ViewCtx): View {
  let chip: number = CHIPS[0];
  let lastPhase = '', lastRound = 0;
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const dealerTag = el('p', 'dealer-tag');
  const bowlArea = el('div', 'bowl-area');
  const rig = el('div', 'rig'); // plate + bowl + the dealer's hands move together
  const plate = el('div', 'plate'); const dice = el('div', 'dice'); const bowl = el('div', 'bowl');
  const handL = el('div', 'dhand l'); const handR = el('div', 'dhand r');
  plate.append(dice, bowl); rig.append(handL, plate, handR); bowlArea.appendChild(rig);
  const dealerBtn = el('button', 'btn pri big'); dealerBtn.type = 'button';
  dealerBtn.addEventListener('click', () => { if (lastPhase === 'shake') ctx.act({ shake: true }); else if (lastPhase === 'bet') ctx.act({ open: true }); });
  const board = el('div', 'bc-board');
  const tiles = FACES.map((name, f) => {
    const b = el('button', 'tile'); b.type = 'button';
    const mine = el('span', 'mine'); const all = el('span', 'all'); const hit = el('span', 'hit');
    b.append(faceNode(f), el('span', 'fname', name), mine, all, hit);
    b.addEventListener('click', () => { ctx.act({ face: f, amt: chip }); b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); });
    board.appendChild(b);
    return { b, mine, all, hit };
  });
  const chips = el('div', 'chips');
  const chipBtns = CHIPS.map((v) => {
    const b = el('button', 'chip-coin', String(v)); b.type = 'button';
    b.addEventListener('click', () => { chip = v; chipBtns.forEach((x) => x.classList.toggle('sel', x === b)); });
    chips.appendChild(b); return b;
  });
  chipBtns[0].classList.add('sel');
  const clear = el('button', 'btn', 'Hủy cược'); clear.type = 'button'; clear.onclick = () => ctx.act({ clear: true });
  const ready = el('button', 'btn', 'Đặt xong'); ready.type = 'button'; ready.onclick = () => ctx.act({ ready: true });
  chips.append(clear, ready);
  const people = el('div', 'gpeople');
  root.append(phase, barW, dealerTag, bowlArea, dealerBtn, board, chips, people);

  return {
    update(raw) {
      const s = raw as BauCua;
      const amDealer = s.dealer === ctx.me;
      const amBettor = s.players.includes(ctx.me) && !amDealer;
      if (s.phase !== lastPhase || s.round !== lastRound) {
        rig.className = 'rig';
        if (s.phase === 'shake') { runBar(bar, s.until, SHAKE_WAIT_MS, ctx); bowl.className = 'bowl'; dice.textContent = ''; }
        if (s.phase === 'shaking') { bar.style.width = '0%'; rig.className = 'rig shake'; bowl.className = 'bowl'; }
        if (s.phase === 'bet') { runBar(bar, s.until, BET_MS, ctx); bowl.className = 'bowl'; }
        if (s.phase === 'show') {
          bar.style.width = '0%'; rig.className = 'rig lift'; bowl.className = 'bowl lift';
          dice.textContent = '';
          s.dice?.forEach((f) => { const d = el('span', 'die'); d.appendChild(faceNode(f)); dice.appendChild(d); });
        }
        lastPhase = s.phase; lastRound = s.round;
      }
      const dn = ctx.nameOf(s.dealer);
      dealerTag.textContent = `Nhà cái: ${dn}`;
      phase.textContent = s.over ? 'Hết ván!'
        : s.phase === 'shake' ? (amDealer ? `Ván ${s.round} · bấm Lắc để xóc bát!` : `Ván ${s.round} · chờ ${dn} lắc bát…`)
        : s.phase === 'shaking' ? `${dn} đang lắc… lắc… lắc…`
        : s.phase === 'bet' ? (amDealer ? 'Mọi người đang đặt cược. Mở bát khi bạn muốn!' : 'Đặt cược đi nào!')
        : 'Mở bát!';
      dealerBtn.hidden = !amDealer || s.over || (s.phase !== 'shake' && s.phase !== 'bet');
      dealerBtn.textContent = s.phase === 'shake' ? 'Lắc!' : 'Mở bát!';
      const hits = s.phase === 'show' && s.dice ? s.dice : [];
      tiles.forEach((t, f) => {
        const my = s.bets[ctx.me]?.[f] ?? 0;
        const all = bettors(s).reduce((n, p) => n + (s.bets[p]?.[f] ?? 0), 0);
        t.mine.textContent = my ? `${my}` : '';
        t.all.textContent = all && all !== my ? `cả bàn ${all}` : '';
        const h = hits.filter((x) => x === f).length;
        t.hit.textContent = h ? `×${h}` : '';
        t.b.classList.toggle('win', h > 0);
        t.b.disabled = !amBettor || s.phase !== 'bet' || s.over;
      });
      chips.hidden = !amBettor || s.phase !== 'bet' || s.over;
      ready.disabled = s.ready.includes(ctx.me);
      people.textContent = '';
      for (const p of s.players) {
        const row = el('span', 'gp' + (p === s.dealer ? ' dealer' : '')); row.style.borderColor = ctx.colorOf(p);
        row.append(el('b', '', (p === s.dealer ? '🎲 ' : '') + ctx.nameOf(p)), el('span', '', ` ${s.coins[p]} xu`));
        const d = s.phase === 'show' ? s.delta[p] : 0;
        if (d) row.appendChild(el('em', d > 0 ? 'up' : 'down', d > 0 ? `+${d}` : `${d}`));
        if (s.ready.includes(p) && s.phase === 'bet') row.appendChild(el('i', '', ' ✓'));
        people.appendChild(row);
      }
    },
    destroy() { root.textContent = ''; },
  };
}
