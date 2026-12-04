// Café furniture, the café cat, and traffic.
import type { Table, Seat } from '../config';
import { type Ctx, rr, circle, ellipse, shadow, FONT } from './util';

export function drawTable(ctx: Ctx, tb: Table) {
  shadow(ctx, tb.x, tb.y + 6, 34, 8);
  ctx.fillStyle = '#5A4634'; ctx.fillRect(tb.x - 24, tb.y - 14, 4, 20); ctx.fillRect(tb.x + 20, tb.y - 14, 4, 20);
  ctx.fillStyle = '#E8DCC4'; rr(ctx, tb.x - 30, tb.y - 22, 60, 10, 3); ctx.fill();
  ctx.fillStyle = '#C46A2B'; ctx.fillRect(tb.x - 30, tb.y - 14, 60, 2);
}

// Low plastic stool (ghế nhựa).
export function drawStool(ctx: Ctx, s: Seat) {
  shadow(ctx, s.x, s.y + 2, 12, 4);
  ctx.fillStyle = s.c;
  ctx.beginPath(); ctx.moveTo(s.x - 11, s.y - 12); ctx.lineTo(s.x + 11, s.y - 12); ctx.lineTo(s.x + 8, s.y + 1); ctx.lineTo(s.x - 8, s.y + 1); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(s.x - 11, s.y - 12, 22, 3);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; circle(ctx, s.x, s.y - 4, 3); ctx.fill();
}

export interface Cat { x: number; y: number; heartAt: number }
export function drawCat(ctx: Ctx, c: Cat, t: number, now: number) {
  shadow(ctx, c.x, c.y + 2, 18, 4);
  ctx.fillStyle = '#E39A4C';
  ellipse(ctx, c.x, c.y - 6, 18, 9); ctx.fill();
  circle(ctx, c.x + 15, c.y - 12, 8); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c.x + 10, c.y - 18); ctx.lineTo(c.x + 12, c.y - 26); ctx.lineTo(c.x + 16, c.y - 19);
  ctx.moveTo(c.x + 15, c.y - 19); ctx.lineTo(c.x + 20, c.y - 26); ctx.lineTo(c.x + 22, c.y - 17);
  ctx.fill();
  ctx.fillStyle = '#C97A34'; ctx.fillRect(c.x - 6, c.y - 13, 3, 8); ctx.fillRect(c.x + 1, c.y - 14, 3, 8);
  ctx.strokeStyle = '#E39A4C'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(c.x - 16, c.y - 4); ctx.quadraticCurveTo(c.x - 30, c.y - 4 + Math.sin(t * 2) * 4, c.x - 26, c.y - 16); ctx.stroke();
  ctx.fillStyle = '#17140F'; ctx.fillRect(c.x + 11, c.y - 13, 4, 1.5); ctx.fillRect(c.x + 17, c.y - 13, 4, 1.5);
  const age = now - c.heartAt;
  if (age < 1500) { ctx.fillStyle = '#D94A5A'; ctx.font = `700 18px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('♥', c.x + 14, c.y - 34 - age / 60); }
}

export interface Bike { x: number; y: number; dir: 1 | -1; v: number; body: string; helmet: string; pillion: boolean }
export function drawBike(ctx: Ctx, b: Bike, darkness: number) {
  const { x, y, dir: d } = b;
  ctx.fillStyle = '#111'; circle(ctx, x - 16, y, 7); ctx.fill(); circle(ctx, x + 16, y, 7); ctx.fill();
  ctx.fillStyle = b.body; rr(ctx, x - 20, y - 16, 40, 12, 5); ctx.fill();
  const rider = (rx: number, helmet: string) => {
    ctx.fillStyle = '#4A4036'; ctx.fillRect(rx - 5, y - 26, 10, 12);
    ctx.fillStyle = helmet; circle(ctx, rx, y - 32, 8); ctx.fill();
  };
  if (b.pillion) rider(x - 10 * d, '#E8DCC4');
  rider(x + 2 * d, b.helmet);
  if (darkness > 0.2) {
    const g = ctx.createRadialGradient(x + 26 * d, y - 8, 2, x + 60 * d, y - 4, 60);
    g.addColorStop(0, 'rgba(255,241,192,.8)'); g.addColorStop(1, 'rgba(255,241,192,0)');
    ctx.fillStyle = g; ctx.fillRect(x + (d > 0 ? 20 : -120), y - 40, 100, 70);
  }
}
