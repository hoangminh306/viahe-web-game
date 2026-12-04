// Đố vui: a question card drops in, four big colour tiles; at the reveal the right tile glows and points fly up.
import { ASK_MS, REVEAL_MS, ROUNDS, type DoVui } from '../../../../shared/games/dovui.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';

const COLORS = ['#C8231F', '#2E5E3E', '#C46A2B', '#2B5C8A'];
export function dovuiView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const card = el('div', 'qcard'); const opts = el('div', 'qopts');
  const tiles = [0, 1, 2, 3].map((i) => {
    const b = el('button', 'qopt'); b.type = 'button'; b.style.background = COLORS[i];
    b.onclick = () => { ctx.act({ pick: i }); b.classList.add('mine'); };
    opts.appendChild(b); return b;
  });
  const people = el('div', 'gpeople');
  root.append(phase, barW, card, opts, people);
  let lastKey = '', lastUntil = 0;
  return {
    update(raw) {
      const s = raw as DoVui;
      const key = `${s.round}:${s.phase}`;
      if (key !== lastKey) {
        lastKey = key;
        if (s.phase === 'ask') {
          card.textContent = s.q; card.classList.remove('drop'); void card.offsetWidth; card.classList.add('drop');
          tiles.forEach((t, i) => { t.textContent = s.opts[i]; t.className = 'qopt'; t.disabled = false; t.style.animationDelay = `${0.15 + i * 0.08}s`; });
        }
      }
      const answered = s.picks[ctx.me] !== undefined;
      tiles.forEach((t, i) => {
        t.disabled = s.phase !== 'ask' || answered || !s.players.includes(ctx.me);
        if (s.phase === 'reveal') { t.classList.toggle('right', i === s.answer); t.classList.toggle('wrong', i !== s.answer); }
      });
      phase.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} giỏi nhất bàn!` : 'Hết câu hỏi')
        : s.phase === 'reveal' ? (s.gained[ctx.me] ? `Đúng rồi! +${s.gained[ctx.me]}` : s.picks[ctx.me] !== undefined ? 'Tiếc quá, sai mất rồi' : 'Đáp án nè')
        : `Câu ${s.round}/${ROUNDS}${answered ? ' · đã chọn, chờ mọi người…' : ''}`;
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, s.phase === 'ask' ? ASK_MS : REVEAL_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      people.textContent = '';
      for (const p of [...s.players].sort((a, b) => s.score[b] - s.score[a])) {
        const row = el('span', 'gp'); row.style.borderColor = ctx.colorOf(p);
        row.append(el('b', '', ctx.nameOf(p)), el('span', '', ` ${s.score[p]}`));
        if (s.phase === 'ask' && s.picks[p] !== undefined) row.appendChild(el('span', '', ' ✓'));
        if (s.phase === 'reveal' && s.gained[p]) row.appendChild(el('em', 'up', `+${s.gained[p]}`));
        people.appendChild(row);
      }
    },
    destroy() { root.textContent = ''; },
  };
}
