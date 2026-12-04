// Café furniture, the café cat, and traffic.
import type { Table, Seat } from '../config';
import { type Ctx, rr, circle, ellipse, shadow, FONT } from './util';
import { art } from './art';

export function drawTable(ctx: Ctx, tb: Table) {
  if (art(ctx, 'table', tb.x, tb.y + 8)) return;
  shadow(ctx, tb.x, tb.y + 6, 34, 8);
  ctx.fillStyle = '#5A4634'; ctx.fillRect(tb.x - 24, tb.y - 14, 4, 20); ctx.fillRect(tb.x + 20, tb.y - 14, 4, 20);
  ctx.fillStyle = '#E8DCC4'; rr(ctx, tb.x - 30, tb.y - 22, 60, 10, 3); ctx.fill();
  ctx.fillStyle = '#C46A2B'; ctx.fillRect(tb.x - 30, tb.y - 14, 60, 2);
}

// Low plastic stool (ghế nhựa).
export function drawStool(ctx: Ctx, s: Seat) {
  if (art(ctx, s.c === '#2F5DA8' ? 'stool-blue' : 'stool-red', s.x, s.y + 2)) return;
  shadow(ctx, s.x, s.y + 2, 12, 4);
  ctx.fillStyle = s.c;
  ctx.beginPath(); ctx.moveTo(s.x - 11, s.y - 12); ctx.lineTo(s.x + 11, s.y - 12); ctx.lineTo(s.x + 8, s.y + 1); ctx.lineTo(s.x - 8, s.y + 1); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(s.x - 11, s.y - 12, 22, 3);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; circle(ctx, s.x, s.y - 4, 3); ctx.fill();
}

export interface Cat { x: number; y: number; heartAt: number; pose?: 'lie' | 'walk' | 'sit'; dir?: 1 | -1 }
// The café cat: lying (tail swishing), walking (legs moving), or sitting upright on a stool.
export function drawCat(ctx: Ctx, c: Cat, t: number, now: number) {
  const pose = c.pose ?? 'lie', d = c.dir ?? 1;
  if (art(ctx, `cat-${pose}`, c.x, c.y + 2, d < 0)) { if (now - c.heartAt < 1500) { ctx.fillStyle = '#E2445C'; ctx.font = `16px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('♥', c.x, c.y - 34 - (now - c.heartAt) / 60); } return; }
  const fur = '#E39A4C', dark = '#C97A34';
  ctx.save(); ctx.translate(c.x, c.y); ctx.scale(d, 1);
  if (pose === 'sit') {
    ctx.translate(0, -12);
    shadow(ctx, 0, 14, 12, 3);
    ctx.fillStyle = fur; ellipse(ctx, 0, 2, 10, 12); ctx.fill();
    circle(ctx, 2, -12, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3, -18); ctx.lineTo(-2, -26); ctx.lineTo(2, -19); ctx.moveTo(3, -19); ctx.lineTo(7, -26); ctx.lineTo(9, -16); ctx.fill();
    ctx.strokeStyle = fur; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.quadraticCurveTo(-20, 8 + Math.sin(t * 2) * 3, -16, -2); ctx.stroke();
    ctx.fillStyle = dark; ctx.fillRect(-3, -4, 3, 7);
    ctx.fillStyle = '#17140F'; ctx.fillRect(-1, -13, 3, 1.5); ctx.fillRect(5, -13, 3, 1.5);
  } else if (pose === 'walk') {
    shadow(ctx, 0, 2, 18, 4);
    const k = Math.sin(t * 12) * 3;
    ctx.fillStyle = dark; ctx.fillRect(-12, -6 + k / 2, 3, 8 - k / 2); ctx.fillRect(8, -6 - k / 2, 3, 8 + k / 2);
    ctx.fillStyle = fur; ctx.fillRect(-8, -6 - k / 2, 3, 8 + k / 2); ctx.fillRect(4, -6 + k / 2, 3, 8 - k / 2);
    ellipse(ctx, 0, -10, 17, 8); ctx.fill();
    circle(ctx, 16, -18, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(11, -24); ctx.lineTo(13, -32); ctx.lineTo(17, -25); ctx.moveTo(16, -25); ctx.lineTo(21, -32); ctx.lineTo(23, -23); ctx.fill();
    ctx.strokeStyle = fur; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -12); ctx.quadraticCurveTo(-26, -22, -22 + Math.sin(t * 6) * 3, -30); ctx.stroke();
    ctx.fillStyle = '#17140F'; circle(ctx, 19, -19, 1.5); ctx.fill();
  } else {
    shadow(ctx, 0, 2, 18, 4);
    ctx.fillStyle = fur;
    ellipse(ctx, 0, -6, 18, 9); ctx.fill();
    circle(ctx, 15, -12, 8); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -18); ctx.lineTo(12, -26); ctx.lineTo(16, -19);
    ctx.moveTo(15, -19); ctx.lineTo(20, -26); ctx.lineTo(22, -17);
    ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(-6, -13, 3, 8); ctx.fillRect(1, -14, 3, 8);
    ctx.strokeStyle = fur; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, -4); ctx.quadraticCurveTo(-30, -4 + Math.sin(t * 2) * 4, -26, -16); ctx.stroke();
    ctx.fillStyle = '#17140F'; ctx.fillRect(11, -13, 4, 1.5); ctx.fillRect(17, -13, 4, 1.5);
    // z z z
    ctx.fillStyle = 'rgba(23,20,15,.5)'; ctx.font = `700 ${10 + (t % 2) * 3}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('z', 26, -30 - (t % 2) * 6);
  }
  ctx.restore();
  const age = now - c.heartAt;
  if (age < 1500) { ctx.fillStyle = '#D94A5A'; ctx.font = `700 18px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('♥', c.x + 14 * d, c.y - 34 - age / 60); }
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
