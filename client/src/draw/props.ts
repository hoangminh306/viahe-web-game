// Café furniture, the café cat, and traffic.
import type { Table, Seat } from '../config';
import { type Ctx, rr, circle, ellipse, shadow, FONT } from './util';
import { drawPerson, faceFor } from './people';
import { art, hasArt } from './art';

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
// A scooter (xe tay ga) in side view with outlined parts, turning wheels, and its riders in helmets.
export function drawBike(ctx: Ctx, b: Bike, darkness: number, rain = false) {
  const { x, y, dir: d } = b;
  // painted traffic (bike-1 … bike-4 in art/), picked by the bike's colour so each one keeps its look
  const k = `bike-${(b.body.charCodeAt(2) + b.helmet.charCodeAt(3)) % 4 + 1}`;
  if (hasArt(k) && !rain) {
    shadow(ctx, x, y + 9, 38, 5);
    art(ctx, k, x, y + 11 + Math.abs(Math.sin(x / 9)) * 0.8, d < 0);
    if (darkness > 0.2) { const g = ctx.createRadialGradient(x + 30 * d, y - 14, 2, x + 64 * d, y - 8, 60); g.addColorStop(0, 'rgba(255,241,192,.8)'); g.addColorStop(1, 'rgba(255,241,192,0)'); ctx.fillStyle = g; ctx.fillRect(x + (d > 0 ? 24 : -124), y - 44, 100, 70); }
    return;
  }
  const OUT = '#3A2A22';
  const line = (w = 1.4) => { ctx.strokeStyle = OUT; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(); };
  shadow(ctx, x, y + 9, 38, 5);
  // riders first: they sit on the seat, the bike's front apron covers their legs
  const seat = (rx: number, shirt: string, helmet: string, k: number) => {
    ctx.save(); ctx.translate(rx, y - 14); ctx.scale(0.82 * d, 0.82);
    drawPerson(ctx, { x: 0, y: 0, shirt, sitting: true, face: faceFor(shirt + helmet + k), raincoat: rain ? (k === 1 ? '#3B6EA8' : '#F2C230') : undefined }, 0);
    // helmet (mũ bảo hiểm) over the hair
    ctx.fillStyle = helmet; ctx.beginPath(); ctx.arc(0, -56, 16.5, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); line(1.6);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-6, -66, 5, 2.2, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = OUT; ctx.fillRect(8, -58, 9, 3);
    ctx.restore();
  };
  if (b.pillion) seat(x - 15 * d, '#E8DCC4', '#F4F1E8', 2);
  seat(x + 1 * d, b.helmet === '#FFFFFF' ? '#4A6FA5' : '#5A4A3A', b.helmet, 1);
  // wheels with spokes that turn as it moves
  const spin = (x / 7) * d;
  for (const wx of [x - 24 * d, x + 24 * d]) {
    ctx.fillStyle = '#1E1B18'; ctx.beginPath(); ctx.arc(wx, y, 10, 0, Math.PI * 2); ctx.fill(); line(1.2);
    ctx.fillStyle = '#B9B2A6'; ctx.beginPath(); ctx.arc(wx, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6B655C'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const a = spin + i * 2.094; ctx.beginPath(); ctx.moveTo(wx, y); ctx.lineTo(wx + Math.cos(a) * 5, y + Math.sin(a) * 5); ctx.stroke(); }
  }
  // body: rear cowl, floorboard, front apron and handlebar
  ctx.save(); ctx.translate(x, y); ctx.scale(1.4 * d, 1.4);
  ctx.fillStyle = b.body;
  ctx.beginPath(); ctx.moveTo(-26, -8); ctx.quadraticCurveTo(-27, -20, -12, -19); ctx.lineTo(-2, -19); ctx.lineTo(-2, -8); ctx.quadraticCurveTo(-14, -2, -26, -8); ctx.fill(); line();
  ctx.fillStyle = '#3A332C'; ctx.beginPath(); ctx.roundRect(-20, -22, 18, 4, 2); ctx.fill(); line(1); // seat
  ctx.fillStyle = '#4A433B'; ctx.beginPath(); ctx.roundRect(-4, -8, 14, 4, 2); ctx.fill(); line(1); // floorboard
  ctx.fillStyle = b.body;
  ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(13, -26); ctx.quadraticCurveTo(20, -27, 21, -20); ctx.lineTo(24, -6); ctx.quadraticCurveTo(18, 0, 9, -4); ctx.fill(); line();
  ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(15, -27); ctx.lineTo(10, -32); ctx.stroke();
  ctx.fillStyle = '#FFF4C8'; ctx.beginPath(); ctx.ellipse(22, -18, 2.4, 3.2, 0, 0, Math.PI * 2); ctx.fill(); line(1);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(-16, -15, 6, 1.8, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (darkness > 0.2) {
    const g = ctx.createRadialGradient(x + 26 * d, y - 14, 2, x + 60 * d, y - 8, 60);
    g.addColorStop(0, 'rgba(255,241,192,.8)'); g.addColorStop(1, 'rgba(255,241,192,0)');
    ctx.fillStyle = g; ctx.fillRect(x + (d > 0 ? 20 : -120), y - 44, 100, 70);
  }
}
