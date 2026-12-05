// Vẽ đoán chữ: a paper board. The drawer sees the word and a few pens; everyone else types guesses.
import { DRAW_MS, REVEAL_MS, type VeVe, type Stroke } from '../../../../shared/games/veve.ts';
import { el, runBar, stopBar, type View, type ViewCtx } from './view';

const PENS = ['#17140F', '#C8231F', '#2B5C8A', '#2E5E3E', '#C46A2B', '#F2C230', '#FFFFFF'];
export function veveView(root: HTMLElement, ctx: ViewCtx): View {
  const phase = el('p', 'gphase'); const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const hint = el('div', 'vvhint');
  const cv = document.createElement('canvas'); cv.className = 'vvboard'; cv.width = 800; cv.height = 600;
  const g = cv.getContext('2d')!;
  const tools = el('div', 'vvtools');
  let pen = PENS[0], size = 5;
  for (const c of PENS) {
    const b = el('button', 'vvpen'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', c === '#FFFFFF' ? 'Tẩy' : 'Bút màu');
    if (c === '#FFFFFF') b.textContent = '⌫';
    b.onclick = () => { pen = c; size = c === '#FFFFFF' ? 30 : size === 30 ? 5 : size; tools.querySelectorAll('.vvpen').forEach((x) => x.classList.toggle('on', x === b)); };
    tools.appendChild(b);
  }
  (tools.firstChild as HTMLElement).classList.add('on');
  const thick = el('button', 'btn', 'Nét to'); thick.type = 'button'; thick.onclick = () => { size = size === 12 ? 5 : 12; thick.textContent = size === 12 ? 'Nét nhỏ' : 'Nét to'; };
  const undo = el('button', 'btn', '↶ Hoàn tác'); undo.type = 'button'; undo.onclick = () => ctx.act({ undo: true });
  const clear = el('button', 'btn', 'Xóa hết'); clear.type = 'button'; clear.onclick = () => ctx.act({ clear: true });
  tools.append(thick, undo, clear);
  const form = el('form', 'row vvguess') as HTMLFormElement;
  const inp = el('input') as HTMLInputElement; inp.placeholder = 'Đoán xem là gì…'; inp.maxLength = 40; inp.setAttribute('aria-label', 'Đoán');
  const send = el('button', 'btn pri', 'Đoán'); send.type = 'submit';
  form.append(inp, send);
  form.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (v) ctx.act({ guess: v }); inp.value = ''; };
  const log = el('div', 'vvlog'); const people = el('div', 'gpeople');
  root.append(phase, barW, hint, cv, tools, form, log, people);

  let cur: VeVe | null = null, lastUntil = 0, drawn = 0;
  // drawing: collect points while the pointer is down, send a stroke every ~250 ms so others see it grow
  let live: number[] | null = null, lastSend = 0;
  const pt = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)]; };
  const flush = (keepLast: boolean) => {
    if (!live || live.length < 4) return;
    ctx.act({ stroke: { c: pen, w: size, p: live } });
    live = keepLast ? live.slice(-2) : null; lastSend = performance.now();
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!cur || cur.phase !== 'draw' || cur.drawer !== ctx.me) return;
    cv.setPointerCapture(e.pointerId); live = pt(e); lastSend = performance.now();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!live) return;
    const [x, y] = pt(e); const n = live.length;
    if (Math.hypot(x - live[n - 2], y - live[n - 1]) < 6) return;
    // draw right away on my own board
    g.strokeStyle = pen; g.lineWidth = size * 0.8; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(live[n - 2] * 0.8, live[n - 1] * 0.6); g.lineTo(x * 0.8, y * 0.6); g.stroke();
    live.push(x, y);
    if (performance.now() - lastSend > 250 || live.length > 500) flush(true);
  });
  const end = () => { flush(false); live = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  const paint = (strokes: Stroke[]) => {
    g.fillStyle = '#FFFDF7'; g.fillRect(0, 0, 800, 600);
    for (const s of strokes) {
      g.strokeStyle = s.c; g.lineWidth = s.w * 0.8; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(s.p[0] * 0.8, s.p[1] * 0.6);
      for (let i = 2; i < s.p.length; i += 2) g.lineTo(s.p[i] * 0.8, s.p[i + 1] * 0.6);
      g.stroke();
    }
    drawn = strokes.length;
  };
  return {
    update(raw) {
      const s = raw as VeVe; const was = cur; cur = s;
      const drawing = s.phase === 'draw' && s.drawer === ctx.me;
      const solved = s.solved.includes(ctx.me);
      phase.textContent = s.over ? `${ctx.nameOf(s.winner!)} đoán giỏi nhất!` : s.phase === 'reveal' ? `Đáp án: ${s.word}` : drawing ? `Bạn vẽ: “${s.word}”` : `${ctx.nameOf(s.drawer)} đang vẽ · lượt ${s.turn}/${s.turns}`;
      hint.classList.toggle('tip', drawing);
      hint.textContent = drawing ? 'Vẽ cho mọi người đoán, không được viết chữ nha!' : s.hint.split('').join(' ');
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, s.phase === 'draw' ? DRAW_MS : REVEAL_MS, ctx); lastUntil = s.until; }
      if (s.over) stopBar(bar);
      tools.hidden = !drawing; form.hidden = drawing || solved || s.phase !== 'draw' || !s.players.includes(ctx.me);
      cv.classList.toggle('can', drawing);
      // repaint unless I'm mid-stroke (my own live line is already on the board)
      if (!live && (s.strokes.length !== drawn || !was || was.turn !== s.turn || s.strokes.length === 0)) paint(s.strokes);
      log.textContent = '';
      for (const l of s.log.slice(-6)) {
        const row = el('div', l.ok ? 'ok' : l.near ? 'near' : '');
        row.textContent = l.id ? `${ctx.nameOf(l.id)}: ${l.ok ? '✓ đoán đúng!' : l.text}${l.near ? ' (gần đúng!)' : ''}` : l.text.replace(/người số \d+/, `của ${ctx.nameOf(s.drawer)}`);
        log.appendChild(row);
      }
      log.scrollTop = log.scrollHeight;
      people.textContent = '';
      for (const p of [...s.players].sort((a, b) => s.score[b] - s.score[a])) {
        const r = el('span', 'gp' + (s.solved.includes(p) ? ' ok' : '')); r.style.borderColor = ctx.colorOf(p);
        r.append(el('b', '', `${p === s.drawer ? '✏️ ' : ''}${ctx.nameOf(p)}`), el('span', '', ` ${s.score[p]}`));
        people.appendChild(r);
      }
    },
    destroy() { root.textContent = ''; },
  };
}
