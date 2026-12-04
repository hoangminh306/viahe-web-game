// Nối từ: the current word flips in, the next syllable is highlighted, others can shout "Sai!" for a few seconds.
import { TURN_MS, VETO_MS, lastSyl, type NoiTu } from '../../../../shared/games/noitu.ts';
import { el, runBar, type View, type ViewCtx } from './view';

export function noituView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const card = el('div', 'wcard'); const chain = el('div', 'chain');
  const form = el('form', 'row wform'); const inp = el('input'); inp.maxLength = 30; inp.autocomplete = 'off'; inp.placeholder = 'Gõ từ 2 tiếng…';
  const go = el('button', 'btn pri', 'Nối!'); go.type = 'submit'; form.append(inp, go);
  form.addEventListener('submit', (e) => { e.preventDefault(); const w = inp.value.trim(); if (w) ctx.act({ word: w }); });
  const veto = el('button', 'btn veto', 'Sai rồi!'); veto.type = 'button'; veto.onclick = () => { ctx.act({ veto: true }); veto.disabled = true; };
  const people = el('div', 'gpeople');
  root.append(phase, barW, card, form, veto, chain, people);
  let lastWords = 0, lastUntil = 0;
  return {
    update(raw) {
      const s = raw as NoiTu;
      const cur = s.words[s.words.length - 1];
      if (s.words.length !== lastWords) {
        lastWords = s.words.length;
        card.textContent = '';
        const [a, b] = cur.w.split(' ');
        card.append(el('span', '', a + ' '), el('b', '', b));
        if (cur.by) card.appendChild(el('small', '', ctx.nameOf(cur.by)));
        card.classList.remove('flip'); void card.offsetWidth; card.classList.add('flip');
        chain.textContent = s.words.slice(-6, -1).map((x) => x.w).join(' → ');
        inp.value = `${lastSyl(cur.w)} `;
      }
      const turnId = s.alive[s.turn];
      const myTurn = !s.over && !s.veto && turnId === ctx.me;
      form.hidden = !myTurn;
      if (myTurn && document.activeElement !== inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      const canVeto = !!s.veto && s.veto.by !== ctx.me && s.alive.includes(ctx.me);
      veto.hidden = !canVeto;
      if (canVeto) { veto.disabled = s.veto!.votes.includes(ctx.me); veto.textContent = `Sai rồi! (${s.veto!.votes.length})`; }
      phase.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} thắng nối từ!` : 'Hết ván') : s.veto ? `"${s.veto.word}" có phải từ thật không?` : myTurn ? `Tới lượt bạn: bắt đầu bằng "${lastSyl(cur.w)}"` : `${ctx.nameOf(turnId)} đang nghĩ…`;
      const until = s.veto ? s.veto.until : s.until;
      if (!s.over && until !== lastUntil) { runBar(bar, until, s.veto ? VETO_MS : TURN_MS, ctx); lastUntil = until; }
      if (s.over) bar.style.width = '0%';
      people.textContent = '';
      for (const p of s.players) {
        const out = s.out.find((o) => o.id === p);
        const row = el('span', 'gp' + (p === turnId && !s.over ? ' turn' : '') + (out ? ' out' : ''));
        row.style.borderColor = ctx.colorOf(p);
        row.append(el('b', '', ctx.nameOf(p)));
        if (out) row.appendChild(el('span', '', out.why === 'time' ? ' · hết giờ' : ' · bị bắt lỗi'));
        people.appendChild(row);
      }
    },
    destroy() { root.textContent = ''; },
  };
}
