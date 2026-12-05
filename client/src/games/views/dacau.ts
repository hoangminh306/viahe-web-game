// Đá cầu on the sidewalk: players in a ring, the shuttle arcs from one to the next. When it comes to you,
// a ring closes in under your feet: tap ĐÁ (or the space bar, or the picture) as it lands.
import { EARLY, LATE, PERFECT, type DaCau } from '../../../../shared/games/dacau.ts';
import { el, type View, type ViewCtx } from './view';
import { drawPerson, faceFor } from '../../draw/people';
import { drum, bell } from '../sound';

const CW = 420, CH = 250;
export function dacauView(root: HTMLElement, ctx: ViewCtx): View {
  const head = el('p', 'gphase');
  const cv = el('canvas', 'dccv'); cv.width = CW * 2; cv.height = CH * 2;
  const g = cv.getContext('2d')!;
  const kick = el('button', 'btn pri dckick', '🦶 ĐÁ!'); kick.type = 'button';
  const hint = el('p', 'small dchint', 'Bấm khi vòng tròn khép lại đúng chân bạn. Bấm sớm quá là hụt, trễ quá là rớt cầu. Phím cách (Space) cũng đá được.');
  const people = el('div', 'gpeople');
  const quit = el('button', 'btn', 'Nghỉ chơi'); quit.type = 'button'; quit.onclick = () => ctx.act({ quit: true });
  root.append(head, cv, kick, hint, people, quit);
  let cur: DaCau | null = null, raf = 0, lastV = -1, lastKickSnd = 0;
  const doKick = () => { if (cur && cur.to === ctx.me && !cur.over) { ctx.act({ kick: true }); kick.classList.remove('hit'); void kick.offsetWidth; kick.classList.add('hit'); } };
  kick.onclick = doKick;
  cv.addEventListener('pointerdown', doKick);
  const key = (e: KeyboardEvent) => { if (e.code === 'Space' && root.isConnected) { e.preventDefault(); doKick(); } };
  window.addEventListener('keydown', key);

  const spot = (s: DaCau, id: string) => {
    const n = s.players.length, i = s.players.indexOf(id);
    if (n === 1) return { x: CW / 2, y: 200 };
    const a = (n === 2 ? 0 : Math.PI / 2) + (i / n) * Math.PI * 2;
    return { x: CW / 2 + Math.cos(a) * 150, y: 150 + Math.sin(a) * 52 };
  };
  const draw = (ms: number) => {
    raf = requestAnimationFrame(draw);
    const s = cur; if (!s) return;
    const now = ctx.serverNow(), t = ms / 1000;
    g.setTransform(2, 0, 0, 2, 0, 0);
    // sidewalk tiles
    g.fillStyle = '#D9C7A6'; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = '#C7B38E'; g.lineWidth = 1;
    for (let x = 0; x <= CW; x += 42) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CH); g.stroke(); }
    for (let y = 0; y <= CH; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y); g.stroke(); }
    // timing ring under whoever must kick
    const tp = spot(s, s.to), left = s.land - now;
    if (!s.dropAt && !s.over) {
      const k = Math.max(0, Math.min(1, left / 1200));
      g.strokeStyle = Math.abs(left) < PERFECT ? '#2E8B57' : left < EARLY && left > -LATE ? '#F2C230' : '#C46A2B';
      g.lineWidth = 3; g.beginPath(); g.ellipse(tp.x, tp.y, 14 + k * 46, 5 + k * 16, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#17140F55'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(tp.x, tp.y, 14, 5, 0, 0, Math.PI * 2); g.stroke();
    }
    // players, back row first
    const order = [...s.players].sort((a, b) => spot(s, a).y - spot(s, b).y);
    for (const p of order) {
      const at = spot(s, p), out = s.lives[p] <= 0, kAge = now - (s.kickAt[p] ?? -1e9);
      g.save(); g.globalAlpha = out ? 0.35 : 1;
      g.fillStyle = '#17140F22'; g.beginPath(); g.ellipse(at.x, at.y, 16, 5, 0, 0, Math.PI * 2); g.fill();
      g.translate(at.x, at.y); g.scale(1.25, 1.25);
      drawPerson(g, { x: 0, y: 0, shirt: ctx.colorOf(p), face: faceFor(ctx.nameOf(p)), lift: kAge < 260 ? 6 * Math.sin((kAge / 260) * Math.PI) : 0, emote: s.winner === p ? 'wave' : '' }, t);
      g.restore();
      if (kAge < 260) { g.strokeStyle = '#FFFDF7'; g.lineWidth = 2; g.beginPath(); g.arc(at.x + 8, at.y - 10, 12, -1.2, 0.6); g.stroke(); }
      g.fillStyle = p === ctx.me ? '#C46A2B' : '#17140F'; g.font = '700 11px Quicksand, sans-serif'; g.textAlign = 'center';
      g.fillText(`${ctx.nameOf(p)} ${'❤'.repeat(Math.max(0, s.lives[p]))}`, at.x, at.y + 16);
    }
    // the shuttle (cầu): an arc from the kicker to the receiver, or lying on the ground after a drop
    const fp = spot(s, s.from);
    let x: number, y: number, rot = 0;
    if (s.dropAt) { x = tp.x + 18; y = tp.y + 2; rot = 1.3; }
    else {
      const k = Math.max(0, Math.min(1.15, (now - s.sentAt) / Math.max(1, s.land - s.sentAt)));
      const hgt = s.from === s.to ? 150 : 120 + Math.min(40, Math.hypot(tp.x - fp.x, tp.y - fp.y) * 0.15);
      x = fp.x + (tp.x - fp.x) * Math.min(1, k); y = fp.y - 30 + (tp.y - 30 - (fp.y - 30)) * Math.min(1, k) - Math.sin(Math.min(1, k) * Math.PI) * hgt + (k > 1 ? (k - 1) * 200 : 0);
      rot = Math.sin(t * 9) * 0.25;
    }
    g.save(); g.translate(x, y); g.rotate(rot);
    ['#E0457B', '#F2C230', '#2E8B57', '#3B6EA8'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(-9 + i * 6, -16); g.lineTo(-5 + i * 6, -16); g.closePath(); g.fill(); });
    g.fillStyle = '#17140F'; g.beginPath(); g.ellipse(0, 1, 5, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#C0C6CC'; g.fillRect(-4, -1, 8, 2);
    g.restore();
    // line + rally
    g.fillStyle = '#17140F'; g.font = '800 14px Quicksand, sans-serif'; g.textAlign = 'left';
    g.fillText(`Chuỗi: ${s.rally}  ·  Kỷ lục: ${s.best}`, 10, 20);
    if (now - s.lineAt < 1600) { g.textAlign = 'center'; g.font = '800 16px Quicksand, sans-serif'; g.fillStyle = '#C46A2B'; g.fillText(s.line, CW / 2, 44); }
    const mine = s.to === ctx.me && !s.dropAt && !s.over;
    kick.disabled = !mine; kick.classList.toggle('ready', mine && left < EARLY && left > -LATE);
  };
  raf = requestAnimationFrame(draw);
  return {
    update(raw) {
      const s = raw as DaCau; cur = s;
      if (s.v === lastV) return; lastV = s.v;
      const kicks = Object.values(s.kickAt), lk = kicks.length ? Math.max(...kicks) : 0;
      if (lk > lastKickSnd) { lastKickSnd = lk; if (!s.dropAt) drum(0); }
      if (s.dropAt && ctx.serverNow() - s.dropAt < 300) bell(0, 440);
      head.textContent = s.over ? (s.winner ? `${ctx.nameOf(s.winner)} trụ lại cuối cùng, thắng rồi!` : `Hết lượt! Chuỗi dài nhất ${s.best} cú, bạn được ${s.score[ctx.me] ?? 0} điểm.`) : s.to === ctx.me ? 'Cầu tới bạn nè!' : `Cầu đang bay tới ${ctx.nameOf(s.to)}…`;
      people.textContent = '';
      for (const p of s.players) {
        const r = el('span', 'gp'); r.style.borderColor = ctx.colorOf(p);
        r.append(el('b', '', ctx.nameOf(p)), el('span', '', ` ${s.score[p]} điểm${s.lives[p] <= 0 ? ' · nghỉ' : ''}${s.winner === p ? ' 🏆' : ''}`));
        people.appendChild(r);
      }
      quit.hidden = s.over || (s.lives[ctx.me] ?? 0) <= 0;
    },
    destroy() { cancelAnimationFrame(raf); window.removeEventListener('keydown', key); root.textContent = ''; },
  };
}
