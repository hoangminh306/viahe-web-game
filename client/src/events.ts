// Seasonal street events: Trung thu (moon, star lanterns, children's lantern parade) and the football season
// (a TV under the awning, the whole café cheering, and "đi bão" when the home team wins).
import { SHOP, W } from './config';
import { type Ctx, circle, rr, rand, pick, FONT } from './draw/util';
import { drawPerson } from './draw/people';

// ---------- Trung thu (15th of the 8th lunar month)
const TRUNGTHU: Record<number, string> = { 2026: '2026-09-25', 2027: '2027-09-15', 2028: '2028-10-03', 2029: '2029-09-22', 2030: '2030-09-12' };
export function isTrungThuSeason(now = new Date()): boolean {
  const iso = TRUNGTHU[now.getFullYear()];
  if (!iso) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const day = new Date(y, m - 1, d).getTime(), t = now.getTime();
  return t >= day - 10 * 86400000 && t < day + 2 * 86400000;
}

function star(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  ctx.closePath(); ctx.fill();
}
function starLantern(ctx: Ctx, x: number, y: number, t: number, col: string) {
  const sw = Math.sin(t * 1.4 + x) * 2;
  ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + sw, y - 2); ctx.stroke();
  star(ctx, x + sw, y + 10, 13, col);
  star(ctx, x + sw, y + 10, 6, 'rgba(255,240,180,.8)');
  ctx.strokeStyle = '#F2C230'; ctx.beginPath(); ctx.moveTo(x + sw, y + 22); ctx.lineTo(x + sw - 3, y + 32); ctx.moveTo(x + sw, y + 22); ctx.lineTo(x + sw + 3, y + 32); ctx.stroke();
}

export function drawMoon(ctx: Ctx, dark: number) {
  if (dark < 0.15) return;
  const g = ctx.createRadialGradient(860, 40, 10, 860, 40, 70);
  g.addColorStop(0, `rgba(255,236,170,${0.9 * Math.min(1, dark * 2)})`); g.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = g; ctx.fillRect(780, -40, 160, 160);
  ctx.fillStyle = `rgba(255,244,205,${Math.min(1, dark * 2)})`; circle(ctx, 860, 40, 26); ctx.fill();
  ctx.fillStyle = 'rgba(200,180,120,.35)'; circle(ctx, 852, 34, 5); ctx.fill(); circle(ctx, 868, 48, 4); ctx.fill(); // the banyan tree of chú Cuội, roughly
}

export function drawTrungThuBack(ctx: Ctx, t: number) {
  const x0 = SHOP.x0, x1 = SHOP.x1;
  ctx.fillStyle = '#C8231F'; ctx.fillRect(x0 + 26, 24, x1 - x0 - 52, 18);
  ctx.fillStyle = '#F2C230'; ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('TRUNG THU VUI VẺ', (x0 + x1) / 2, 37);
  const cols = ['#D8231F', '#F2C230', '#E87A2B', '#C8231F'];
  [110, 190, 270, 760, 840, 920].forEach((x, i) => starLantern(ctx, x, 92 + (i % 2) * 8, t, cols[i % 4]));
  [x0 + 40, x0 + 110, x1 - 110, x1 - 40].forEach((x, i) => starLantern(ctx, x, 196, t, cols[(i + 1) % 4]));
  // a tray of mooncakes on the counter
  for (let i = 0; i < 3; i++) { ctx.fillStyle = '#C9873E'; circle(ctx, 530 + i * 16, 232, 7); ctx.fill(); ctx.fillStyle = '#E0A85A'; circle(ctx, 530 + i * 16, 231, 4); ctx.fill(); }
}

// Children walking along the sidewalk with star lanterns, a drummer at the back.
export interface Parade { x: number; say: string; sayAt: number }
export const newParade = (): Parade => ({ x: -260, say: '', sayAt: -1e9 });
export function updateParade(p: Parade, dt: number) { p.x += 34 * dt; return p.x < W + 60; }
export function drawParade(ctx: Ctx, p: Parade, t: number) {
  const kids = ['#E9C46A', '#B23A48', '#3B6EA8', '#8DB36B', '#F2A7A0'];
  kids.forEach((c, i) => {
    const x = p.x - i * 46, y = 432 + Math.sin(t * 5 + i) * 1.5;
    ctx.save(); ctx.translate(x, y); ctx.scale(0.75, 0.75); drawPerson(ctx, { x: 0, y: 0, shirt: c, walking: true }, t + i); ctx.restore();
    ctx.strokeStyle = '#8C6A3A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, y - 22); ctx.lineTo(x + 22, y - 54); ctx.stroke();
    starLantern(ctx, x + 22, y - 54, t, i % 2 ? '#F2C230' : '#D8231F');
  });
  const dx = p.x - 5 * 46; // drummer
  ctx.save(); ctx.translate(dx, 432); ctx.scale(0.8, 0.8); drawPerson(ctx, { x: 0, y: 0, shirt: '#C8231F', walking: true }, t); ctx.restore();
  ctx.fillStyle = '#C8231F'; circle(ctx, dx + 16, 412, 10); ctx.fill(); ctx.fillStyle = '#F4E3B5'; circle(ctx, dx + 16, 412, 7); ctx.fill();
}
export const PARADE_SONGS = ['Tết Trung thu rước đèn đi chơi!', 'Tùng dinh dinh, cắc tùng dinh dinh!', 'Em rước đèn đi khắp phố phường!', 'Rước đèn ông sao nè!'];

// ---------- football season
export interface Match { home: number; away: number; minute: number; ball: { x: number; y: number; vx: number; vy: number }; nextGoal: number; ft: boolean; ftAt: number; flash: number; who: 0 | 1 }
export const TV = { x: 452, y: 196, w: 62, h: 40 };
export const newMatch = (): Match => ({ home: 0, away: 0, minute: 0, ball: { x: 0.5, y: 0.5, vx: 0.3, vy: 0.2 }, nextGoal: rand(30, 60), ft: false, ftAt: 0, flash: 0, who: 0 });

// 90 minutes play in about 6 real minutes. Returns 'home' / 'away' when someone scores, 'ft' at full time.
export function updateMatch(m: Match, dt: number, now: number): 'home' | 'away' | 'ft' | null {
  if (m.ft) { if (now - m.ftAt > 40000) Object.assign(m, newMatch()); return null; }
  m.minute += dt * (90 / 360);
  const b = m.ball;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < 0.05 || b.x > 0.95) b.vx *= -1;
  if (b.y < 0.1 || b.y > 0.9) b.vy *= -1;
  if (Math.random() < dt * 0.6) { b.vx = rand(-0.4, 0.4); b.vy = rand(-0.3, 0.3); }
  m.nextGoal -= dt;
  if (m.minute >= 90) { m.ft = true; m.ftAt = now; return 'ft'; }
  if (m.nextGoal <= 0) {
    m.nextGoal = rand(35, 80);
    const home = Math.random() < 0.58;
    if (home) m.home++; else m.away++;
    m.flash = now; m.who = home ? 0 : 1; b.x = 0.5; b.y = 0.5;
    return home ? 'home' : 'away';
  }
  return null;
}

export function drawTV(ctx: Ctx, m: Match, now: number) {
  const { x, y, w, h } = TV;
  ctx.fillStyle = '#111'; rr(ctx, x - 3, y - 3, w + 6, h + 14, 4); ctx.fill();
  ctx.fillStyle = '#2E8B57'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); ctx.beginPath(); ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w / 2, y + h - 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 6, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = '#D8231F'; circle(ctx, x + 6 + ((m.ball.x * w + i * 9) % (w - 10)), y + 6 + ((i * 7 + m.ball.y * 20) % (h - 10)), 1.8); ctx.fill();
    ctx.fillStyle = '#3B6EA8'; circle(ctx, x + w - 6 - ((m.ball.x * w * 0.8 + i * 11) % (w - 10)), y + 8 + ((i * 9 + m.ball.x * 15) % (h - 12)), 1.8); ctx.fill();
  }
  ctx.fillStyle = '#FFF'; circle(ctx, x + m.ball.x * w, y + m.ball.y * h, 1.6); ctx.fill();
  ctx.fillStyle = '#17140F'; ctx.fillRect(x, y + h, w, 9);
  ctx.fillStyle = '#FFF'; ctx.font = `700 7px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(`NHÀ ${m.home}-${m.away} KHÁCH  ${m.ft ? 'HẾT' : Math.floor(m.minute) + "'"}`, x + w / 2, y + h + 7);
  if (now - m.flash < 2500) { ctx.fillStyle = m.who === 0 ? 'rgba(216,35,31,.55)' : 'rgba(59,110,168,.55)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#FFF'; ctx.font = `700 10px ${FONT}`; ctx.fillText('VÀO!', x + w / 2, y + h / 2 + 4); }
}

export function drawFlags(ctx: Ctx, t: number) {
  for (const [x, y] of [[120, 96], [210, 104], [770, 100], [860, 96], [930, 104]] as const) {
    const wv = Math.sin(t * 4 + x) * 2;
    ctx.fillStyle = '#C8231F'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18, y + wv); ctx.lineTo(x + 18, y + 12 + wv); ctx.lineTo(x, y + 12); ctx.fill();
  }
}

// "Đi bão": a stream of motorbikes waving red flags and honking after a home win.
export interface Storm { bikes: { x: number; y: number; v: number; c: string; flag: number }[]; say: string; sayAt: number }
export function newStorm(): Storm {
  const bikes = Array.from({ length: 9 }, (_, i) => ({ x: -60 - i * 70 - rand(0, 30), y: i % 2 ? 482 : 520, v: rand(120, 170), c: pick(['#B23A48', '#3B6EA8', '#E8DCC4', '#222', '#E9C46A']), flag: rand(0, 6) }));
  return { bikes, say: '', sayAt: -1e9 };
}
export function updateStorm(s: Storm, dt: number) { s.bikes.forEach((b) => (b.x += b.v * dt)); return s.bikes.some((b) => b.x < W + 80); }
export function drawStorm(ctx: Ctx, s: Storm, t: number) {
  for (const b of s.bikes) {
    ctx.fillStyle = '#111'; circle(ctx, b.x - 16, b.y, 7); ctx.fill(); circle(ctx, b.x + 16, b.y, 7); ctx.fill();
    ctx.fillStyle = b.c; rr(ctx, b.x - 20, b.y - 16, 40, 12, 5); ctx.fill();
    ctx.fillStyle = '#4A4036'; ctx.fillRect(b.x - 6, b.y - 28, 10, 12); ctx.fillRect(b.x - 18, b.y - 28, 10, 12);
    ctx.fillStyle = '#C8231F'; circle(ctx, b.x, b.y - 34, 8); ctx.fill(); circle(ctx, b.x - 12, b.y - 34, 8); ctx.fill();
    ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x - 14, b.y - 30); ctx.lineTo(b.x - 22, b.y - 66); ctx.stroke();
    const wv = Math.sin(t * 10 + b.flag) * 4;
    ctx.fillStyle = '#D8231F'; ctx.beginPath(); ctx.moveTo(b.x - 22, b.y - 66); ctx.lineTo(b.x - 46, b.y - 62 + wv); ctx.lineTo(b.x - 46, b.y - 48 + wv); ctx.lineTo(b.x - 22, b.y - 52); ctx.fill();
  }
}
export const CHEERS = ['Vàooo!!!', 'Đẹp quá trời!', 'Hay quá đi!', 'Siêu phẩm!'];
export const SIGHS = ['Trời ơi!', 'Thủ môn làm gì vậy?', 'Tiếc quá!'];
