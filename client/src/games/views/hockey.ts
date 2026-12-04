// Air hockey: drag your mallet in your half. Player 2 sees the table turned around so their goal is at the bottom too.
import { TW, TH, GOAL, MR, PR, type Hockey } from '../../../../shared/games/hockey.ts';
import { el, type View, type ViewCtx } from './view';

export function hockeyView(root: HTMLElement, ctx: ViewCtx): View {
  const score = el('p', 'gphase hscore');
  const cv = el('canvas', 'hockey'); cv.width = TW * 2; cv.height = TH * 2;
  const g = cv.getContext('2d')!; g.scale(2, 2);
  const quit = el('button', 'btn', 'Bỏ cuộc'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(score, cv, quit);
  let s: Hockey | null = null, recvAt = 0, flip = false, mine = -1;
  let local: { x: number; y: number } | null = null, lastSend = 0, raf = 0, goalAt = -1e9, lastScore = '';
  const toTable = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * TW, y = ((e.clientY - r.top) / r.height) * TH;
    if (flip) { x = TW - x; y = TH - y; }
    return { x, y };
  };
  const move = (e: PointerEvent) => {
    if (mine < 0 || !s || s.over) return;
    e.preventDefault();
    const p = toTable(e);
    p.x = Math.max(MR, Math.min(TW - MR, p.x));
    p.y = mine === 0 ? Math.max(TH / 2 + MR, Math.min(TH - MR, p.y)) : Math.max(MR, Math.min(TH / 2 - MR, p.y));
    local = p;
    const n = performance.now();
    if (n - lastSend > 33) { lastSend = n; ctx.act(p); }
  };
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); move(e); });

  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!s) return;
    g.save();
    if (flip) { g.translate(TW, TH); g.rotate(Math.PI); }
    g.fillStyle = '#F4EEDC'; g.fillRect(0, 0, TW, TH);
    g.strokeStyle = '#C46A2B'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, TW - 3, TH - 3);
    g.beginPath(); g.moveTo(0, TH / 2); g.lineTo(TW, TH / 2); g.stroke();
    g.beginPath(); g.arc(TW / 2, TH / 2, 40, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#17140F'; g.fillRect(TW / 2 - GOAL / 2, 0, GOAL, 6); g.fillRect(TW / 2 - GOAL / 2, TH - 6, GOAL, 6);
    g.fillStyle = 'rgba(196,106,43,.18)'; for (let x = 15; x < TW; x += 30) for (let y = 15; y < TH; y += 30) { g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); }
    // puck, extrapolated from the last state
    const age = s.over ? 0 : Math.min(0.12, (performance.now() - recvAt) / 1000);
    const px = s.puck.x + s.puck.vx * age, py = s.puck.y + s.puck.vy * age;
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(px + 2, py + 3, PR, 0, 7); g.fill();
    g.fillStyle = '#17140F'; g.beginPath(); g.arc(px, py, PR, 0, 7); g.fill();
    g.strokeStyle = '#C46A2B'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, PR - 4, 0, 7); g.stroke();
    s.mal.forEach((m, i) => {
      const at = i === mine && local ? local : m;
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(at.x + 2, at.y + 3, MR, 0, 7); g.fill();
      g.fillStyle = i === 0 ? '#C46A2B' : '#2E5E3E'; g.beginPath(); g.arc(at.x, at.y, MR, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(at.x, at.y, MR * 0.45, 0, 7); g.fill();
    });
    g.restore();
    const since = performance.now() - goalAt;
    if (since < 1200) { g.fillStyle = `rgba(196,106,43,${1 - since / 1200})`; g.font = '700 56px Quicksand, sans-serif'; g.textAlign = 'center'; g.fillText('VÀO!', TW / 2, TH / 2 + 18); }
    const wait = s.pauseUntil - ctx.serverNow();
    if (!s.over && wait > 0 && since > 1200) { g.fillStyle = '#17140F'; g.font = '700 48px Quicksand, sans-serif'; g.textAlign = 'center'; g.fillText(String(Math.ceil(wait / 1000)), TW / 2, TH / 2 + 16); }
  };
  raf = requestAnimationFrame(draw);

  return {
    update(raw) {
      s = raw as Hockey; recvAt = performance.now();
      mine = s.players.indexOf(ctx.me); flip = mine === 1;
      const key = s.score.join(':');
      if (lastScore && key !== lastScore) goalAt = performance.now();
      lastScore = key;
      const [a, b] = s.players.map((p) => ctx.nameOf(p));
      score.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} thắng ${Math.max(...s.score)}–${Math.min(...s.score)}!` : `Hòa ${s.score[0]}–${s.score[1]}`) : `${a} ${s.score[0]} – ${s.score[1]} ${b}`;
      quit.hidden = s.over || mine < 0;
    },
    destroy() { cancelAnimationFrame(raf); root.textContent = ''; },
  };
}
