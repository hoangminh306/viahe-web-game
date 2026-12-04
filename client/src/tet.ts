// Tết season: dates, countdown, and the café's Tết decorations.
import { SHOP, BRAND } from './config';
import { type Ctx, circle, rand, FONT } from './draw/util';

// Mùng 1 Tết (Lunar New Year's day) for upcoming years.
const TET: Record<number, string> = { 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23' };
const DAY = 86400000;
const BEFORE = 17, AFTER = 15; // decorations go up ~23 tháng Chạp and come down after Rằm-ish

function localMidnight(iso: string) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }

// The next (or current) Tết day as a local-midnight timestamp.
export function nextTet(now = new Date()): number | null {
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const iso = TET[y];
    if (iso && localMidnight(iso) + AFTER * DAY > now.getTime()) return localMidnight(iso);
  }
  return null;
}

export type DecorMode = 'auto' | 'tet' | 'none';
export function isTet(mode: DecorMode, now = new Date()): boolean {
  if (mode !== 'auto') return mode === 'tet';
  const t = nextTet(now);
  return t !== null && now.getTime() >= t - BEFORE * DAY && now.getTime() < t + AFTER * DAY;
}

export function countdownText(now = new Date()): string {
  const t = nextTet(now);
  if (t === null) return '';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((t - today) / DAY);
  if (days > 60) return '';
  if (days > 0) return `Còn ${days} ngày đến Tết`;
  if (days === 0) return 'Mùng 1 Tết! Chúc mừng năm mới';
  if (days > -3) return `Mùng ${1 - days} Tết`;
  return 'Vẫn còn không khí Tết';
}

// ---------- drawing
function lantern(ctx: Ctx, x: number, y: number, t: number, s = 1) {
  const sw = Math.sin(t * 1.6 + x) * 3;
  ctx.strokeStyle = '#6A1A12'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 10 * s); ctx.lineTo(x + sw * 0.3, y); ctx.stroke();
  const cx = x + sw;
  ctx.fillStyle = '#D8231F'; ctx.beginPath(); ctx.ellipse(cx, y + 11 * s, 10 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F2C230'; ctx.fillRect(cx - 6 * s, y - 1 * s, 12 * s, 3 * s); ctx.fillRect(cx - 6 * s, y + 21 * s, 12 * s, 3 * s);
  ctx.strokeStyle = 'rgba(242,194,48,.6)'; ctx.beginPath(); ctx.moveTo(cx, y + 2 * s); ctx.lineTo(cx, y + 21 * s); ctx.stroke();
  ctx.strokeStyle = '#F2C230'; ctx.beginPath(); ctx.moveTo(cx, y + 24 * s); ctx.lineTo(cx, y + 32 * s); ctx.stroke();
}

function blossomTree(ctx: Ctx, x: number, base: number, flower: string) {
  ctx.fillStyle = '#7A3A1C'; ctx.fillRect(x - 11, base - 22, 22, 22); // pot
  ctx.fillStyle = '#F2C230'; ctx.fillRect(x - 11, base - 18, 22, 3);
  ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const branches: [number, number][] = [[-20, -70], [4, -82], [22, -64], [-8, -52], [14, -46]];
  branches.forEach(([dx, dy]) => { ctx.beginPath(); ctx.moveTo(x, base - 22); ctx.quadraticCurveTo(x + dx * 0.3, base - 22 + dy * 0.6, x + dx, base - 22 + dy); ctx.stroke(); });
  for (let i = 0; i < 46; i++) {
    const [dx, dy] = branches[i % branches.length];
    const k = 0.45 + ((i * 37) % 55) / 100;
    ctx.fillStyle = i % 7 === 0 ? '#FFFFFF' : flower;
    circle(ctx, x + dx * k + ((i * 13) % 9) - 4, base - 22 + dy * k + ((i * 7) % 9) - 4, 3.2); ctx.fill();
  }
}

function firecrackers(ctx: Ctx, x: number, y0: number, y1: number) {
  for (let y = y0; y < y1; y += 7) {
    ctx.fillStyle = '#D8231F'; ctx.fillRect(x + ((y / 7) % 2 ? -7 : 1), y, 7, 5);
    ctx.fillStyle = '#F2C230'; ctx.fillRect(x + ((y / 7) % 2 ? -7 : 1), y, 7, 1);
  }
}

// Point on the first power-line wire of a span (same curve as street.ts draws).
function wireY(a: number, b: number, x: number) {
  const sag = 26 + (b - a) * 0.03, t = (x - a) / (b - a);
  return (1 - t) ** 2 * 64 + 2 * t * (1 - t) * (66 + sag) + t * t * 66;
}

const petals = Array.from({ length: 26 }, () => ({ x: rand(0, 960), y: rand(-300, 540), v: rand(18, 40), p: rand(0, 6), c: Math.random() < 0.55 ? '#F2C230' : '#F4A6C0' }));

export function drawTetBack(ctx: Ctx, t: number) {
  const x0 = SHOP.x0, x1 = SHOP.x1, mid = (x0 + x1) / 2;
  // banner across the shop's top floor
  ctx.fillStyle = '#C8231F'; ctx.fillRect(x0 + 26, 24, x1 - x0 - 52, 18);
  ctx.fillStyle = '#F2C230'; ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('CHÚC MỪNG NĂM MỚI 2027', mid, 37);
  // câu đối on the shop pillars
  for (const px of [x0 + 2, x1 - 14]) {
    ctx.fillStyle = '#C8231F'; ctx.fillRect(px, 196, 12, 74);
    ctx.fillStyle = '#F2C230'; for (let i = 0; i < 6; i++) circle(ctx, px + 6, 204 + i * 12, 2.5), ctx.fill();
  }
  // firecracker strings on both power poles
  firecrackers(ctx, 336, 150, 250); firecrackers(ctx, 702, 150, 250);
  // lanterns on the wires and under the awning
  for (const x of [120, 200, 280]) lantern(ctx, x, wireY(-30, 336, x), t, 0.8);
  for (const x of [770, 850, 920]) lantern(ctx, x, wireY(702, 990, x), t, 0.8);
  for (const x of [x0 + 34, x0 + 96, x1 - 96, x1 - 34]) lantern(ctx, x, 200, t);
  // mai (yellow) and đào (pink) at the door
  blossomTree(ctx, x0 + 22, 280, '#F2C230');
  blossomTree(ctx, x1 - 22, 280, '#F4A6C0');
}

export function drawTetFront(ctx: Ctx, dt: number, dark: number, t: number) {
  for (const p of petals) {
    p.y += p.v * dt; p.x += Math.sin(t + p.p) * 12 * dt;
    if (p.y > 540) { p.y = rand(-40, 0); p.x = rand(0, 960); }
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(p.x, p.y, 3, 2, t + p.p, 0, Math.PI * 2); ctx.fill();
  }
  if (dark > 0.1) {
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [SHOP.x0 + 34, SHOP.x0 + 96, SHOP.x1 - 96, SHOP.x1 - 34, 120, 200, 280, 770, 850, 920]) {
      const y = x < SHOP.x0 ? wireY(-30, 336, x) + 10 : x > SHOP.x1 ? wireY(702, 990, x) + 10 : 212;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 34);
      g.addColorStop(0, `rgba(255,80,60,${0.5 * dark * 1.6})`); g.addColorStop(1, 'rgba(255,80,60,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 34, y - 34, 68, 68);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  void BRAND;
}
