// Tết season: dates, countdown, and the café's Tết decorations.
import { SHOP, BRAND } from './config';
import { type Ctx, rr, circle, rand, FONT } from './draw/util';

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

export type DecorMode = 'auto' | 'tet' | 'trungthu' | 'bongda' | 'none';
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

// ---------- múa lân: a troupe walks along the curb, stops to dance in front of VIAHE
export interface Lion { x: number; danceLeft: number; danced: boolean; say: string; sayAt: number; bowAt: number }
export const LION_Y = 436;
export const newLion = (): Lion => ({ x: 1100, danceLeft: 8, danced: false, say: '', sayAt: -1e9, bowAt: -1e9 });

// Returns false once the troupe has left the screen.
export function updateLion(l: Lion, dt: number): boolean {
  const stopX = (SHOP.x0 + SHOP.x1) / 2;
  if (!l.danced && l.x <= stopX) { l.danceLeft -= dt; if (l.danceLeft <= 0) l.danced = true; }
  else l.x -= 42 * dt;
  return l.x > -260;
}
export const lionDancing = (l: Lion) => !l.danced && l.x <= (SHOP.x0 + SHOP.x1) / 2;

export function drawLion(ctx: Ctx, l: Lion, t: number, now: number) {
  const x = l.x, y = LION_Y, dancing = lionDancing(l);
  const bow = now - l.bowAt < 1500;
  // drummer with a big drum on a cart, behind the lion
  const dx = x + 120;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(dx, y + 2, 34, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#151515'; circle(ctx, dx - 18, y - 6, 7); ctx.fill(); circle(ctx, dx + 18, y - 6, 7); ctx.fill();
  ctx.fillStyle = '#C8231F'; ctx.beginPath(); ctx.ellipse(dx, y - 30, 22, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F4E3B5'; ctx.beginPath(); ctx.ellipse(dx - 4, y - 30, 16, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F2C230'; for (let i = 0; i < 8; i++) { circle(ctx, dx + Math.cos(i) * 20, y - 30 + Math.sin(i) * 18, 1.8); ctx.fill(); }
  const hit = Math.sin(t * 14) > 0;
  ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(dx + 30, y - 52); ctx.lineTo(dx + 10, hit ? y - 34 : y - 46); ctx.stroke();
  // lion body: cloth draped over two dancers
  const lift = dancing ? Math.max(0, Math.sin(t * 3.2)) * 26 : Math.abs(Math.sin(t * 6)) * 4;
  const headX = x - 10, headY = y - 54 - lift + (bow ? 16 : 0);
  ctx.fillStyle = '#F4EEDC';
  for (const lx of [x - 14, x - 2, x + 46, x + 58]) ctx.fillRect(lx, y - 16, 6, 16);
  ctx.fillStyle = '#C8231F';
  ctx.beginPath(); ctx.moveTo(headX + 10, headY + 6); ctx.quadraticCurveTo(x + 30, y - 52 - lift * 0.4, x + 72, y - 30); ctx.lineTo(x + 72, y - 14); ctx.lineTo(x - 4, y - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F2C230'; for (let i = 0; i < 12; i++) ctx.fillRect(x - 4 + i * 6.4, y - 16, 4, 6); // fringe
  ctx.fillStyle = '#F2C230'; for (let i = 0; i < 6; i++) { circle(ctx, x + 10 + i * 10, y - 34 - lift * 0.3 + (i % 2) * 6, 3); ctx.fill(); }
  // tail
  ctx.strokeStyle = '#F2C230'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 72, y - 26); ctx.quadraticCurveTo(x + 90, y - 40 + Math.sin(t * 8) * 6, x + 84, y - 52); ctx.stroke();
  // head
  ctx.save(); ctx.translate(headX, headY); ctx.rotate(dancing ? Math.sin(t * 3.2) * 0.25 : 0);
  ctx.fillStyle = '#D8231F'; rr(ctx, -26, -24, 50, 44, 16); ctx.fill();
  ctx.fillStyle = '#F2C230'; rr(ctx, -26, -24, 50, 10, 8); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-2, -38); ctx.lineTo(2, -24); ctx.fill(); // horn
  const blink = (t % 3) < 0.15;
  ctx.fillStyle = '#FFFFFF'; circle(ctx, -12, -6, 8); ctx.fill(); circle(ctx, 8, -6, 8); ctx.fill();
  ctx.fillStyle = '#17140F'; if (blink) { ctx.fillRect(-18, -6, 12, 2); ctx.fillRect(2, -6, 12, 2); } else { circle(ctx, -10, -5, 4); ctx.fill(); circle(ctx, 10, -5, 4); ctx.fill(); }
  const mouth = dancing ? 4 + Math.abs(Math.sin(t * 6)) * 8 : 4;
  ctx.fillStyle = '#7A1010'; rr(ctx, -18, 8, 36, mouth, 4); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; for (let i = 0; i < 5; i++) ctx.fillRect(-16 + i * 7, 8, 4, 3);
  ctx.fillStyle = '#F4F4F4'; for (let i = 0; i < 7; i++) { circle(ctx, -26 + i * 8.5, 20, 5); ctx.fill(); } // beard
  ctx.restore();
  // Ông Địa leading with a fan
  const ox = x - 78;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(ox, y + 1, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2B2620'; ctx.fillRect(ox - 8, y - 12, 6, 12); ctx.fillRect(ox + 2, y - 12, 6, 12);
  ctx.fillStyle = '#F2C230'; ctx.beginPath(); ctx.ellipse(ox, y - 26, 16, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F2C9A0'; ctx.beginPath(); ctx.ellipse(ox, y - 24, 9, 10, 0, 0, Math.PI * 2); ctx.fill(); // belly
  ctx.fillStyle = '#F7B9A6'; circle(ctx, ox, y - 52, 15); ctx.fill();
  ctx.strokeStyle = '#7A1010'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ox, y - 50, 8, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(ox - 5, y - 56, 3, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(ox + 5, y - 56, 3, Math.PI, 0); ctx.stroke();
  ctx.save(); ctx.translate(ox + 16, y - 36); ctx.rotate(Math.sin(t * 5) * 0.6);
  ctx.fillStyle = '#E9D9A6'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 16, -2.4, -0.7); ctx.closePath(); ctx.fill();
  ctx.restore();
}
