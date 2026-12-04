// Bầu cua board: a ceramic bowl that shakes and lifts, six picture tiles, play-coin chips.
import { FACES, CHIPS, BET_MS, type BauCua } from '../../../../shared/games/baucua.ts';
import { el, runBar, type View, type ViewCtx } from './view';

export const FACE_ART = ['🦌', '', '🐓', '🐟', '🦀', '🦐'];
// Bầu (gourd) has no emoji, so it's drawn.
export const GOURD = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4c2 0 3 2 3 4 0 3-2 4-2 6 0 2 9 5 9 14 0 7-6 10-10 10s-10-3-10-10c0-9 9-12 9-14 0-2-2-3-2-6 0-2 1-4 3-4z" fill="#C9A24A" stroke="#7A5A22" stroke-width="1.5"/><path d="M20 4c3-3 7-2 8 0" stroke="#3E7A52" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
const faceNode = (f: number) => { const s = el('span', 'face'); if (f === 1) s.innerHTML = GOURD; else s.textContent = FACE_ART[f]; return s; };

export function baucuaView(root: HTMLElement, ctx: ViewCtx): View {
  let chip: number = CHIPS[0];
  let lastPhase = '', lastRound = 0;
  const head = el('div', 'gbar-row'); const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  head.append(phase);
  const bowlArea = el('div', 'bowl-area');
  const plate = el('div', 'plate'); const dice = el('div', 'dice'); const bowl = el('div', 'bowl');
  plate.append(dice, bowl); bowlArea.appendChild(plate);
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
  const ready = el('button', 'btn pri', 'Xong, lắc đi!'); ready.type = 'button'; ready.onclick = () => ctx.act({ ready: true });
  chips.append(clear, ready);
  const people = el('div', 'gpeople');
  root.append(head, barW, bowlArea, board, chips, people);

  return {
    update(raw) {
      const s = raw as BauCua;
      const meIn = s.players.includes(ctx.me);
      if (s.phase !== lastPhase || s.round !== lastRound) {
        if (s.phase === 'bet') { runBar(bar, s.until, BET_MS, ctx); bowl.className = 'bowl'; dice.textContent = ''; }
        if (s.phase === 'roll') { bar.style.width = '0%'; bowl.className = 'bowl shake'; dice.textContent = ''; s.dice?.forEach((f) => { const d = el('span', 'die'); d.appendChild(faceNode(f)); dice.appendChild(d); }); }
        if (s.phase === 'show') bowl.className = 'bowl lift';
        lastPhase = s.phase; lastRound = s.round;
      }
      phase.textContent = s.over ? 'Hết ván!' : s.phase === 'bet' ? `Ván ${s.round} · đặt cược đi nào!` : s.phase === 'roll' ? 'Lắc lắc lắc…' : 'Mở bát!';
      const hits = s.phase === 'show' && s.dice ? s.dice : [];
      tiles.forEach((t, f) => {
        const my = s.bets[ctx.me]?.[f] ?? 0;
        const all = s.players.reduce((n, p) => n + (s.bets[p]?.[f] ?? 0), 0);
        t.mine.textContent = my ? `${my}` : '';
        t.all.textContent = all && all !== my ? `cả bàn ${all}` : '';
        const h = hits.filter((x) => x === f).length;
        t.hit.textContent = h ? `×${h}` : '';
        t.b.classList.toggle('win', h > 0);
        t.b.disabled = !meIn || s.phase !== 'bet' || s.over;
      });
      chips.hidden = !meIn || s.phase !== 'bet' || s.over;
      ready.disabled = s.ready.includes(ctx.me);
      people.textContent = '';
      for (const p of s.players) {
        const row = el('span', 'gp'); row.style.borderColor = ctx.colorOf(p);
        row.append(el('b', '', ctx.nameOf(p)), el('span', '', ` ${s.coins[p]} xu`));
        const d = s.phase === 'show' ? s.delta[p] : 0;
        if (d) row.appendChild(el('em', d > 0 ? 'up' : 'down', d > 0 ? `+${d}` : `${d}`));
        if (s.ready.includes(p) && s.phase === 'bet') row.appendChild(el('i', '', ' ✓'));
        people.appendChild(row);
      }
    },
    destroy() { root.textContent = ''; },
  };
}
