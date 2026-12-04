// Interactive spots on the sidewalk: the xin xăm altar and the fortune teller, plus confetti and the shaking ống xăm.
import { type Ctx, rr, circle, shadow, rand } from './util';
import { art } from './art';
import { drawPerson } from './people';

export const ALTAR = { x: 282, y: 300 }; // xin xăm
export const TELLER = { x: 905, y: 302 }; // cô bói bài

export function drawAltar(ctx: Ctx, t: number) {
  const { x, y } = ALTAR;
  if (art(ctx, 'altar', x, y + 4)) return;
  shadow(ctx, x, y + 2, 26, 5);
  ctx.fillStyle = '#8C1F16'; rr(ctx, x - 24, y - 30, 48, 30, 3); ctx.fill();
  ctx.fillStyle = '#B8281D'; ctx.fillRect(x - 26, y - 34, 52, 6);
  ctx.fillStyle = '#F2C230'; ctx.fillRect(x - 18, y - 22, 36, 3);
  // ống xăm
  ctx.fillStyle = '#A0522D'; rr(ctx, x - 16, y - 58, 14, 24, 3); ctx.fill();
  ctx.fillStyle = '#E9C98A'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 14 + i * 3, y - 66 + (i % 2) * 3, 2, 10);
  // incense pot + smoke
  ctx.fillStyle = '#C9A24A'; rr(ctx, x + 4, y - 44, 14, 10, 3); ctx.fill();
  ctx.strokeStyle = '#7A3A1C'; ctx.lineWidth = 1.5;
  for (const dx of [7, 11, 15]) { ctx.beginPath(); ctx.moveTo(x + dx, y - 44); ctx.lineTo(x + dx, y - 60); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(230,230,230,.5)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(x + 9 + i * 4, y - 61); ctx.bezierCurveTo(x + 4 + i * 8 + Math.sin(t * 1.5 + i) * 5, y - 74, x + 14 + Math.cos(t + i) * 6, y - 84, x + 10 + i * 4, y - 98); ctx.stroke(); }
  ctx.fillStyle = '#D8231F'; circle(ctx, x + 11, y - 61, 1.6); ctx.fill();
}

export function drawTeller(ctx: Ctx, t: number) {
  const { x, y } = TELLER;
  if (art(ctx, 'teller', x - 20, y + 6)) return;
  // mat and the deck of cards
  ctx.fillStyle = '#6B3A8C'; ctx.beginPath(); ctx.ellipse(x - 30, y + 2, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 3; i++) { ctx.fillStyle = '#FFFDF7'; rr(ctx, x - 44 + i * 10, y - 6 + Math.sin(t * 2 + i) * 0.5, 9, 12, 2); ctx.fill(); ctx.fillStyle = '#C46A2B'; ctx.fillRect(x - 42 + i * 10, y - 4, 5, 8); }
  ctx.fillStyle = '#C8342C'; ctx.beginPath(); ctx.moveTo(x - 11, y - 12); ctx.lineTo(x + 11, y - 12); ctx.lineTo(x + 8, y + 1); ctx.lineTo(x - 8, y + 1); ctx.fill();
  drawPerson(ctx, { x, y, shirt: '#6B3A8C', hair: '#3A2A22', sitting: true, hat: 'non' }, t);
}

// Shaking ống xăm above a head; returns true once the stick has flown out.
export function drawShake(ctx: Ctx, x: number, headY: number, age: number) {
  const wob = age < 1500 ? Math.sin(age / 40) * 0.35 : 0;
  ctx.save(); ctx.translate(x, headY - 20); ctx.rotate(wob);
  ctx.fillStyle = '#A0522D'; rr(ctx, -9, -26, 18, 30, 4); ctx.fill();
  ctx.fillStyle = '#E9C98A'; for (let i = 0; i < 5; i++) ctx.fillRect(-7 + i * 3, -36 + (i % 2) * 3, 2, 12);
  ctx.restore();
  if (age > 1500) {
    const k = Math.min(1, (age - 1500) / 500);
    ctx.save(); ctx.translate(x + 24 * k, headY - 50 - Math.sin(k * Math.PI) * 30); ctx.rotate(k * 6);
    ctx.fillStyle = '#E9C98A'; ctx.fillRect(-1.5, -9, 3, 18); ctx.fillStyle = '#D8231F'; ctx.fillRect(-1.5, -9, 3, 4);
    ctx.restore();
  }
  return age > 2000;
}

interface Bit { x: number; y: number; vx: number; vy: number; c: string; r: number; life: number }
const bits: Bit[] = [];
export function burst(x: number, y: number, n = 40) {
  const cs = ['#C46A2B', '#F2C230', '#D8231F', '#2E8B57', '#3B8FD9', '#F4A6C0'];
  for (let i = 0; i < n; i++) bits.push({ x, y, vx: rand(-160, 160), vy: rand(-320, -80), c: cs[i % cs.length], r: rand(0, 6), life: rand(1.2, 2) });
}
export function drawBits(ctx: Ctx, dt: number) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 8; b.life -= dt;
    if (b.life <= 0) { bits.splice(i, 1); continue; }
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.globalAlpha = Math.min(1, b.life * 2); ctx.fillRect(-3, -2, 6, 4); ctx.restore();
  }
}
