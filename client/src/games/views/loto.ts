// Lô tô: the artist sings each number; tap the numbers on your card as they come, fill a row and shout KINH!
import { CALL_MS, rowDone, type LoTo } from '../../../../shared/games/loto.ts';
import { el, runBar, type View, type ViewCtx } from './view';
import { drawPerson } from '../../draw/people';
import { drum, bell, say, hush, hasViVoice } from '../sound';

export function lotoView(root: HTMLElement, ctx: ViewCtx): View {
  const stage = el('div', 'ltstage');
  const cv = document.createElement('canvas'); cv.width = 240; cv.height = 240; cv.className = 'ltsinger'; cv.setAttribute('aria-hidden', 'true');
  const bubble = el('div', 'ltline');
  const ball = el('div', 'ltball');
  stage.append(cv, bubble, ball);
  const barW = el('div', 'bar'); const bar = el('span'); barW.appendChild(bar);
  const called = el('div', 'ltcalled');
  const card = el('div', 'ltcard');
  const kinh = el('button', 'btn pri ltkinh', 'KINH!'); kinh.type = 'button';
  const people = el('div', 'gpeople');
  // sound: a drum roll and bell for each number, and the caller's voice if the device speaks Vietnamese
  let muted = localStorage.getItem('vh_loto_mute') === '1';
  const snd = el('button', 'btn ltsnd'); snd.type = 'button';
  const sndLabel = () => { snd.textContent = muted ? '🔇 Bật tiếng' : '🔊 Tắt tiếng'; };
  sndLabel();
  snd.onclick = () => { muted = !muted; localStorage.setItem('vh_loto_mute', muted ? '1' : '0'); sndLabel(); if (muted) hush(); else { bell(); if (cur) say(cur.line); } };
  const voiceNote = el('small', 'ltnote', hasViVoice() ? '' : 'Máy bạn chưa có giọng đọc tiếng Việt, nên chỉ nghe trống và chuông.');
  setTimeout(() => { voiceNote.textContent = hasViVoice() ? '' : 'Máy bạn chưa có giọng đọc tiếng Việt, nên chỉ nghe trống và chuông.'; }, 1500);
  root.append(stage, snd, voiceNote, barW, called, card, kinh, people);
  const marks = new Set<number>();
  let cur: LoTo | null = null, lastUntil = 0, lastN = 0, raf = 0, wonSaid = false;
  let greeted = false;

  // the lô tô artist: sequinned áo dài, a fan, a big bun, singing and swaying
  const g = cv.getContext('2d')!;
  const face = { skin: 1, hair: 4, hairColor: 0, eyes: 4, nose: 2, mouth: 3, acc: 0 };
  const loop = (ms: number) => {
    const t = ms / 1000;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 240, 240);
    // spotlight
    const sp = g.createRadialGradient(120, 150, 10, 120, 150, 120); sp.addColorStop(0, 'rgba(255,226,122,.55)'); sp.addColorStop(1, 'rgba(255,226,122,0)');
    g.fillStyle = sp; g.fillRect(0, 0, 240, 240);
    g.setTransform(3.2, 0, 0, 3.2, 120 + Math.sin(t * 2.2) * 4, 222);
    g.rotate(Math.sin(t * 2.2) * 0.04);
    drawPerson(g, { x: 0, y: 0, shirt: '#B0186E', aodai: true, face, emote: Math.floor(t * 0.7) % 2 ? 'wave' : '' }, t);
    // sequins twinkling
    for (let i = 0; i < 9; i++) { const k = (t * 1.7 + i * 0.37) % 1; g.fillStyle = `rgba(255,255,255,${0.9 - k * 0.9})`; g.beginPath(); g.arc(-9 + (i * 7) % 19, -28 + (i * 11) % 24, 0.8 + k, 0, Math.PI * 2); g.fill(); }
    // fan
    g.save(); g.translate(-15, -30 + Math.sin(t * 5) * 2); g.rotate(-0.6 + Math.sin(t * 5) * 0.25);
    for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#F2C230' : '#C8231F'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 13, Math.PI + i * 0.2, Math.PI + (i + 1) * 0.2); g.closePath(); g.fill(); }
    g.restore();
    // flower in the bun
    g.fillStyle = '#FFC4D6'; g.beginPath(); g.arc(6, -63, 3.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#F2C230'; g.beginPath(); g.arc(6, -63, 1.2, 0, Math.PI * 2); g.fill();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const view: View = {
    update(raw) {
      const s = raw as LoTo; cur = s;
      if (!greeted && !muted && !s.called.length) { greeted = true; drum(0); drum(0.25); bell(0.5); setTimeout(() => say(s.line), 600); }
      bubble.textContent = s.line;
      const last = s.called[s.called.length - 1];
      if (last && last !== lastN) {
        lastN = last; ball.textContent = String(last); ball.classList.remove('pop'); void ball.offsetWidth; ball.classList.add('pop');
        if (!muted) { drum(0); drum(0.18); drum(0.36); bell(0.55); setTimeout(() => say(s.line), 700); }
      }
      if (s.over && s.winner && !wonSaid) { wonSaid = true; if (!muted) { for (let i = 0; i < 6; i++) drum(i * 0.12); bell(0.8, 1760); say(`Kinh rồi! ${ctx.nameOf(s.winner)} thắng rồi!`); } }
      if (!s.over && s.until !== lastUntil) { runBar(bar, s.until, CALL_MS, ctx); lastUntil = s.until; }
      called.textContent = s.called.length ? `Đã ra ${s.called.length} số: ${s.called.slice(-12).join(' · ')}` : 'Chuẩn bị ra số…';
      const mine = s.cards[ctx.me];
      card.textContent = '';
      if (mine) mine.forEach((row, r) => {
        const done = rowDone(row, s.called) && row.filter(Boolean).every((n) => marks.has(n));
        const rowEl = el('div', 'ltrow' + (done ? ' done' : ''));
        row.forEach((n) => {
          const c = el(n ? 'button' : 'span', 'ltcell' + (n && marks.has(n) ? ' mk' : '') + (n && s.called.includes(n) && !marks.has(n) ? ' hot' : ''), n ? String(n) : '');
          if (n) { (c as HTMLButtonElement).type = 'button'; c.onclick = () => { if (!s.called.includes(n)) { c.classList.add('no'); setTimeout(() => c.classList.remove('no'), 400); return; } marks.add(n); if (cur) view.update(cur); }; }
          rowEl.appendChild(c);
        });
        void r; card.appendChild(rowEl);
      });
      const ready = mine ? mine.findIndex((row) => rowDone(row, s.called) && row.filter(Boolean).every((n) => marks.has(n))) : -1;
      kinh.disabled = ready < 0 || s.over; kinh.classList.toggle('go', ready >= 0 && !s.over);
      kinh.onclick = () => { if (ready >= 0) ctx.act({ kinh: ready }); };
      kinh.hidden = !mine;
      people.textContent = '';
      for (const p of s.players) {
        const best = Math.max(...s.cards[p].map((row) => row.filter((n) => n && s.called.includes(n)).length));
        const r = el('span', 'gp'); r.style.borderColor = ctx.colorOf(p);
        r.append(el('b', '', ctx.nameOf(p)), el('span', '', ` ${best}/5${s.winner === p ? ' 🎉' : ''}`));
        people.appendChild(r);
      }
      if (s.over && s.winner) bubble.textContent = `Kinh rồi! ${ctx.nameOf(s.winner)} thắng, cả xóm vỗ tay!`;
    },
    destroy() { cancelAnimationFrame(raf); hush(); root.textContent = ''; },
  };
  return view;
}
