// Tiến lên: my hand fans out at the bottom, tap cards to lift them, "Đánh" throws them to the middle; others show card backs.
import { TURN_MS, RANK_TXT, SUIT_TXT, classify, beats, rankOf, suitOf, type TienLen } from '../../../../shared/games/tienlen.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';

const cardEl = (c: number) => {
  const e = el('span', 'tc' + (suitOf(c) >= 2 ? ' red' : ''));
  e.append(el('b', '', RANK_TXT[rankOf(c)]), el('i', '', SUIT_TXT[suitOf(c)]));
  return e;
};
const KIND: Record<string, string> = { single: 'lẻ', pair: 'đôi', triple: 'sám', quad: 'tứ quý', straight: 'sảnh', dstraight: 'đôi thông' };
export function tienlenView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const others = el('div', 'tlothers');
  const mid = el('div', 'tlmid');
  const hand = el('div', 'tlhand');
  const row = el('div', 'row tlbtns');
  const play = el('button', 'btn pri', 'Đánh'); play.type = 'button';
  const pass = el('button', 'btn', 'Bỏ lượt'); pass.type = 'button';
  row.append(pass, play);
  root.append(phase, barW, others, mid, hand, row);
  const picked = new Set<number>();
  let cur: TienLen | null = null, lastV = -1, lastUntil = 0, handKey = '';
  const me = () => (cur ? cur.players.indexOf(ctx.me) : -1);
  const refreshBtns = () => {
    if (!cur) return;
    const myTurn = !cur.over && me() === cur.turn;
    const c = classify([...picked]);
    play.disabled = !myTurn || !c || !beats(c, cur.table);
    play.textContent = c ? `Đánh ${KIND[c.k]}` : 'Đánh';
    pass.disabled = !myTurn || !cur.table;
  };
  play.onclick = () => { ctx.act({ cards: [...picked] }); };
  pass.onclick = () => { ctx.act({ pass: true }); picked.clear(); };
  return {
    update(raw) {
      const s = raw as TienLen; cur = s;
      const p = me();
      const myTurn = !s.over && p === s.turn;
      phase.textContent = s.over ? `${ctx.nameOf(s.winner!)} về nhất!` : myTurn ? (s.table ? 'Tới lượt bạn: chặn hay bỏ?' : 'Bạn được đánh tự do') : `${ctx.nameOf(s.players[s.turn])} đang tính…`;
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, TURN_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      row.hidden = p < 0 || s.over;
      if (s.v !== lastV) {
        lastV = s.v;
        others.textContent = '';
        s.players.forEach((id, i) => {
          if (i === p) return;
          const o = el('div', 'tlo' + (i === s.turn && !s.over ? ' turn' : '') + (s.passed[i] ? ' passed' : ''));
          o.style.borderColor = ctx.colorOf(id);
          const fan = el('div', 'tlfan');
          if (s.over) for (const c of s.hands[i]) fan.appendChild(cardEl(c));
          else for (let k = 0; k < Math.min(s.counts[i], 13); k++) fan.appendChild(el('span', 'tc back'));
          o.append(el('b', '', `${ctx.nameOf(id)} · ${s.counts[i]} lá${s.passed[i] ? ' · bỏ' : ''}`), fan);
          if (s.over) o.appendChild(el('small', '', `Hạng ${s.finished.indexOf(id) + 1}`));
          others.appendChild(o);
        });
        // the middle: the last play slides in
        mid.textContent = '';
        const last = s.log[s.log.length - 1];
        if (s.table) {
          const pile = el('div', 'tlpile'); for (const c of s.table.cards) pile.appendChild(cardEl(c));
          mid.append(pile, el('small', '', `${ctx.nameOf(s.players[s.tableBy])} đánh ${KIND[s.table.k]}`));
        } else mid.appendChild(el('small', '', s.over ? '' : 'Vòng mới'));
        if (last && !last.c) mid.appendChild(el('small', 'tlpass', `${ctx.nameOf(s.players[last.by])} bỏ lượt`));
        // my hand
        const mine = p >= 0 ? s.hands[p] : [];
        for (const c of [...picked]) if (!mine.includes(c)) picked.delete(c);
        const key = mine.join(',');
        if (key !== handKey) {
          handKey = key; hand.textContent = '';
          mine.forEach((c, i) => {
            const e = cardEl(c); e.style.setProperty('--i', String(i)); e.tabIndex = 0; e.setAttribute('role', 'button');
            e.classList.toggle('up', picked.has(c));
            const toggle = () => { if (picked.has(c)) picked.delete(c); else picked.add(c); e.classList.toggle('up', picked.has(c)); refreshBtns(); };
            e.onclick = toggle; e.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } };
            hand.appendChild(e);
          });
        }
      }
      refreshBtns();
    },
    destroy() { root.textContent = ''; },
  };
}
