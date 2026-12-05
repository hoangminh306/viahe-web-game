// Interactive spots on the sidewalk: the xin xăm altar and the fortune teller, plus confetti and the shaking ống xăm.
import { type Ctx, rr, circle, shadow, rand, FONT } from './util';
import { art, hasArt } from './art';
import { drawPerson, faceFor } from './people';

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

// ---------- radio on the counter, chú bán báo, and the chalkboard with the football schedule
export const RADIO = { x: 622, y: 236 };
export const NEWS = { x: 748, y: 300 };
export const BOARD = { x: 418, y: 294 };

export function drawRadio(ctx: Ctx, t: number, on: boolean) {
  const { x, y } = RADIO;
  if (art(ctx, 'radio', x, y)) return;
  const bob = on ? Math.abs(Math.sin(t * 7)) * 1.2 : 0;
  ctx.fillStyle = '#5A4634'; rr(ctx, x - 15, y - 17 - bob, 30, 17, 4); ctx.fill();
  ctx.strokeStyle = '#2B2620'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 9, y - 17 - bob); ctx.lineTo(x - 4, y - 25 - bob); ctx.lineTo(x + 4, y - 25 - bob); ctx.lineTo(x + 9, y - 17 - bob); ctx.stroke();
  ctx.fillStyle = '#E8DCC4'; circle(ctx, x - 7, y - 8 - bob, 5); ctx.fill(); circle(ctx, x + 7, y - 8 - bob, 5); ctx.fill();
  ctx.fillStyle = '#2B2620'; circle(ctx, x - 7, y - 8 - bob, 2.5 + (on ? Math.sin(t * 14) * 0.8 : 0)); ctx.fill(); circle(ctx, x + 7, y - 8 - bob, 2.5 + (on ? Math.cos(t * 14) * 0.8 : 0)); ctx.fill();
  ctx.fillStyle = on ? '#F2C230' : '#8A7A66'; ctx.fillRect(x - 3, y - 15 - bob, 6, 3);
  if (on) {
    // little notes drifting up
    ctx.fillStyle = '#C46A2B'; ctx.font = '13px serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.6 + i / 3) % 1;
      ctx.globalAlpha = 1 - k; ctx.fillText(i % 2 ? '♪' : '♫', x + 10 + Math.sin(k * 6 + i) * 8, y - 26 - k * 34); 
    }
    ctx.globalAlpha = 1;
  }
}

export function drawNewsStand(ctx: Ctx, t: number, wave: number) {
  const { x, y } = NEWS;
  if (art(ctx, 'news', x + 8, y + 4)) return;
  // folding rack with today's papers, masthead colours of a few dailies (no logos)
  const rx = x + 24;
  shadow(ctx, rx, y + 2, 20, 4);
  ctx.strokeStyle = '#5A4634'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(rx - 16, y); ctx.lineTo(rx - 10, y - 40); ctx.lineTo(rx + 10, y - 40); ctx.lineTo(rx + 16, y); ctx.stroke();
  const cols = ['#9F224E', '#ED1C24', '#0D4A8F', '#0A7F3F'];
  cols.forEach((c, i) => {
    const px = rx - 13 + (i % 2) * 14, py = y - 38 + Math.floor(i / 2) * 18;
    ctx.fillStyle = '#FFFDF7'; ctx.fillRect(px, py, 12, 16);
    ctx.fillStyle = c; ctx.fillRect(px, py, 12, 4);
    ctx.fillStyle = '#B9AE9A'; ctx.fillRect(px + 2, py + 7, 8, 1.2); ctx.fillRect(px + 2, py + 10, 8, 1.2); ctx.fillRect(px + 2, py + 13, 5, 1.2);
  });
  // stool + chú bán báo reading
  ctx.fillStyle = '#2F5DA8'; ctx.beginPath(); ctx.moveTo(x - 11, y - 12); ctx.lineTo(x + 11, y - 12); ctx.lineTo(x + 8, y + 1); ctx.lineTo(x - 8, y + 1); ctx.fill();
  drawPerson(ctx, { x, y, shirt: '#7A8B5A', hair: '#9A9A9A', sitting: true, hat: 'cap' }, t);
  // the paper he holds up (waves it when someone calls him)
  const lift = wave > 0 ? Math.sin(wave * 20) * 4 : 0;
  ctx.fillStyle = '#FFFDF7'; ctx.save(); ctx.translate(x - 2, y - 28 + lift); ctx.rotate(-0.08);
  ctx.fillRect(-12, -10, 20, 14); ctx.fillStyle = '#ED1C24'; ctx.fillRect(-12, -10, 20, 3);
  ctx.fillStyle = '#B9AE9A'; ctx.fillRect(-9, -4, 14, 1.2); ctx.fillRect(-9, -1, 14, 1.2);
  ctx.restore();
}

export function drawBoard(ctx: Ctx, line: string) {
  const { x, y } = BOARD;
  if (art(ctx, 'board', x, y + 2)) return;
  shadow(ctx, x, y + 2, 22, 4);
  ctx.strokeStyle = '#7A5A3A'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x - 12, y - 52); ctx.moveTo(x + 18, y); ctx.lineTo(x + 12, y - 52); ctx.stroke();
  ctx.fillStyle = '#8A5A2B'; rr(ctx, x - 22, y - 56, 44, 40, 3); ctx.fill();
  ctx.fillStyle = '#2E3B33'; rr(ctx, x - 19, y - 53, 38, 34, 2); ctx.fill();
  ctx.fillStyle = '#F4EEDC'; ctx.textAlign = 'center';
  ctx.font = '700 7px Quicksand, sans-serif'; ctx.fillText('BÓNG ĐÁ', x, y - 44);
  ctx.font = '600 6px Quicksand, sans-serif';
  const words = line.split(' '); let l1 = '', l2 = '';
  for (const w of words) (l1.length + w.length < 11 ? (l1 += (l1 ? ' ' : '') + w) : (l2 += (l2 ? ' ' : '') + w));
  ctx.fillText(l1, x, y - 34); ctx.fillText(l2.slice(0, 12), x, y - 26);
  ctx.fillStyle = '#F2C230'; circle(ctx, x + 13, y - 22, 2.5); ctx.fill();
}

// ---------- lịch bloc on the café wall, and Anh Tư with his guitar (evenings)
export const CAL = { x: 466, y: 214 };
export function drawCalendar(ctx: Ctx, day: number, month: number, lunar: string) {
  const { x, y } = CAL;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 13, y - 36, 28, 38);
  ctx.fillStyle = '#FFFDF7'; rr(ctx, x - 14, y - 38, 28, 38, 2); ctx.fill();
  ctx.strokeStyle = '#3A2A22'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#C8231F'; ctx.fillRect(x - 14, y - 38, 28, 9);
  ctx.fillStyle = '#FFFDF7'; ctx.font = '700 6px Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`THÁNG ${month}`, x, y - 31.5);
  ctx.fillStyle = '#C8231F'; ctx.font = '700 15px Quicksand, sans-serif'; ctx.fillText(String(day), x, y - 14);
  ctx.fillStyle = '#3A2A22'; ctx.font = '600 5.5px Quicksand, sans-serif'; ctx.fillText(lunar, x, y - 5);
  // the nail and a few torn-off pages
  ctx.fillStyle = '#6B655C'; circle(ctx, x, y - 41, 1.6); ctx.fill();
  ctx.restore();
}
export const GUITAR = { x: 214, y: 322 };
export function drawGuitarist(ctx: Ctx, t: number, playing: boolean) {
  const { x, y } = GUITAR;
  ctx.fillStyle = '#C8342C'; ctx.beginPath(); ctx.moveTo(x - 11, y - 12); ctx.lineTo(x + 11, y - 12); ctx.lineTo(x + 8, y + 1); ctx.lineTo(x - 8, y + 1); ctx.fill();
  drawPerson(ctx, { x, y, shirt: '#2E5E3E', hair: '#2B211A', sitting: true, face: faceFor('anhtu-guitar') }, t);
  // guitar across the body
  const sw = playing ? Math.sin(t * 9) * 1.5 : 0;
  ctx.save(); ctx.translate(x + 2, y - 20); ctx.rotate(-0.45);
  ctx.fillStyle = '#B8743A'; ctx.strokeStyle = '#3A2A22'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(-6, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(3, 0, 7, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3A2A22'; circle(ctx, -2, 0, 2.2); ctx.fill();
  ctx.fillStyle = '#6B3E17'; ctx.fillRect(8, -1.6, 22, 3.2); ctx.strokeRect(8, -1.6, 22, 3.2);
  ctx.fillStyle = '#3A2A22'; ctx.fillRect(29, -2.4, 5, 4.8);
  ctx.restore();
  // strumming hand
  ctx.fillStyle = '#F2C9A0'; circle(ctx, x - 2, y - 18 + sw, 3); ctx.fill(); ctx.strokeStyle = '#3A2A22'; ctx.lineWidth = 1; ctx.stroke();
  if (playing) {
    ctx.fillStyle = '#C46A2B'; ctx.font = '14px serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.fillText(i % 2 ? '♪' : '♫', x - 14 + Math.sin(k * 5 + i) * 10, y - 60 - k * 40); }
    ctx.globalAlpha = 1;
  }
}

// ---------- notes board on the wall (bảng lời nhắn)
export const NOTEB = { x: 738, y: 214 };
export function drawNoteBoard(ctx: Ctx, n: number) {
  const { x, y } = NOTEB;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 21, y - 31, 44, 32);
  ctx.fillStyle = '#8A5A2B'; rr(ctx, x - 23, y - 34, 46, 34, 3); ctx.fill();
  ctx.fillStyle = '#C9A06A'; rr(ctx, x - 20, y - 31, 40, 28, 2); ctx.fill();
  const colors = ['#FFE27A', '#FFC4D6', '#BDE7C5', '#BFD7F5', '#F7C9A0'];
  for (let i = 0; i < Math.min(n, 6); i++) {
    const px = x - 17 + (i % 3) * 12, py = y - 28 + Math.floor(i / 3) * 12;
    ctx.save(); ctx.translate(px + 5, py + 5); ctx.rotate(((i * 37) % 7 - 3) * 0.05);
    ctx.fillStyle = colors[i % colors.length]; ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = '#C8231F'; ctx.beginPath(); ctx.arc(0, -4, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (!n) { ctx.fillStyle = '#5A3A22'; ctx.font = '600 6px Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Lời nhắn', x, y - 14); }
  ctx.restore();
}

// ---------- "đặt trước" tent card on a booked table
export function drawHeld(ctx: Ctx, tb: { x: number; y: number }, b: { at: number; n: string }) {
  const x = tb.x, y = tb.y - 30;
  ctx.save();
  ctx.fillStyle = '#FFFDF7'; ctx.strokeStyle = '#3A2A22'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x - 12, y - 16); ctx.lineTo(x + 12, y - 16); ctx.lineTo(x + 15, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#C8231F'; ctx.font = '700 5.5px Quicksand, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ĐẶT TRƯỚC', x, y - 9);
  ctx.fillStyle = '#3A2A22'; ctx.font = '600 5px Quicksand, sans-serif';
  ctx.fillText(new Date(b.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), x, y - 3);
  ctx.restore();
}

// ---------- rain canopy (bạt) rolled out from the café over the middle tables
export const CANOPY = { x0: 330, x1: 722, y1: 420 };
export function drawCanopy(ctx: Ctx, t: number, k: number) {
  if (k < 0.02) return;
  const cx = (CANOPY.x0 + CANOPY.x1) / 2, half = ((CANOPY.x1 - CANOPY.x0) / 2) * k;
  const x0 = cx - half, x1 = cx + half, top = 272, bot = 288;
  ctx.save();
  // poles
  ctx.strokeStyle = '#6B655C'; ctx.lineWidth = 3;
  for (const px of [x0 + 4, x1 - 4]) { ctx.beginPath(); ctx.moveTo(px, bot); ctx.lineTo(px, 436); ctx.stroke(); }
  // striped fabric
  const sw = 26;
  for (let sx = x0, i = 0; sx < x1; sx += sw, i++) {
    ctx.fillStyle = i % 2 ? '#E8DCC4' : '#2E5E3E';
    ctx.fillRect(sx, top, Math.min(sw, x1 - sx), bot - top);
  }
  // scalloped hem that sways a little in the wind
  for (let sx = x0, i = 0; sx < x1; sx += sw, i++) {
    ctx.fillStyle = i % 2 ? '#E8DCC4' : '#2E5E3E';
    ctx.beginPath(); ctx.arc(sx + sw / 2, bot + Math.sin(t * 3 + i) * 0.8, Math.min(sw, x1 - sx) / 2, 0, Math.PI); ctx.fill();
  }
  ctx.strokeStyle = '#3A2A22'; ctx.lineWidth = 1.4; ctx.strokeRect(x0, top, x1 - x0, bot - top);
  // drips off the edge
  ctx.fillStyle = 'rgba(200,225,255,.8)';
  for (let i = 0; i < 10; i++) { const dx = x0 + ((i * 41) % (x1 - x0 || 1)), dy = bot + 10 + ((t * 120 + i * 33) % 60); ctx.fillRect(dx, dy, 1.2, 4); }
  ctx.restore();
}

// ---------- "Tiệm Glow Up": the orange house next to the café is the makeover shop.
// Neon sign on its blank board, shutter half up with a lit mirror inside. Walk in to change your look.
// Painted street: the orange house (x 272–412). Code-drawn street: the cream shutter house (x 339–436).
interface GlowBox { x: number; y: number; x0: number; x1: number; sign: [number, number, number, number]; room: [number, number, number, number] }
const GLOW_ART: GlowBox = { x: 342, y: 300, x0: 272, x1: 412, sign: [274, 95, 138, 40], room: [278, 232, 128, 68] };
const GLOW_CODE: GlowBox = { x: 388, y: 292, x0: 339, x1: 436, sign: [341, 180, 94, 30], room: [345, 226, 86, 54] };
export const glowBox = () => (hasArt('street') ? GLOW_ART : GLOW_CODE);
export function drawGlowHouse(ctx: Ctx, t: number, dark: number, busy: boolean, signOnly = false) {
  const G = glowBox(), [sx, sy, sw, sh] = G.sign, [rx, ry, rw, rh] = G.room, cx = sx + sw / 2;
  const flick = Math.sin(t * 9) > 0.96 ? 0.55 : 1, big = sh / 40;
  ctx.save();
  ctx.fillStyle = '#24152B'; rr(ctx, sx, sy, sw, sh, 6); ctx.fill();
  ctx.strokeStyle = '#3A2244'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#FF4FB0'; ctx.shadowBlur = 10 + dark * 10;
  ctx.globalAlpha = flick; ctx.fillStyle = '#FFB3DE'; ctx.font = `800 ${Math.round(19 * big)}px ${FONT}`; ctx.fillText('GLOW UP', cx, sy + 22 * big);
  ctx.globalAlpha = 1; ctx.shadowColor = '#4FE3FF'; ctx.fillStyle = '#B8F4FF'; ctx.font = `700 ${Math.max(7, Math.round(9 * big))}px ${FONT}`; ctx.fillText('✦ tiệm đổi vibe ✦', cx, sy + 35 * big);
  ctx.shadowBlur = 0;
  if (signOnly) { ctx.restore(); return; }
  // shutter rolled half up, lit room with a ring-light mirror
  const g = ctx.createLinearGradient(0, ry, 0, ry + rh);
  g.addColorStop(0, busy ? '#7A2E86' : '#4A2456'); g.addColorStop(1, '#2A1531');
  ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = '#B0542A'; ctx.fillRect(rx - 2, ry - 6, rw + 4, 7); ctx.fillStyle = '#7A3A1C'; ctx.fillRect(rx - 2, ry, rw + 4, 2);
  const mx = rx + rw / 2, my = ry + rh * 0.47, k = rh / 68;
  ctx.fillStyle = '#CFD8E6'; ctx.beginPath(); ctx.ellipse(mx, my, 13 * k, 18 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = busy ? '#F6E7FF' : '#9FB2C8'; ctx.beginPath(); ctx.ellipse(mx, my, 10 * k, 15 * k, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillStyle = (Math.floor(t * 4) + i) % 3 === 0 ? '#FFF6C9' : '#FFD86B';
    ctx.beginPath(); ctx.arc(mx + Math.cos(a) * 16 * k, my + Math.sin(a) * 21 * k, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // a little chair and a plant inside
  const fy = ry + rh;
  ctx.fillStyle = '#FF7FC4'; rr(ctx, rx + 22 * k, fy - 18 * k, 18 * k, 6 * k, 2); ctx.fill(); ctx.fillRect(rx + 24 * k, fy - 12 * k, 3, 10 * k); ctx.fillRect(rx + 35 * k, fy - 12 * k, 3, 10 * k);
  ctx.fillStyle = '#2E5E3E'; ctx.beginPath(); ctx.ellipse(rx + rw - 18 * k, fy - 16 * k, 7 * k, 9 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#C46A2B'; ctx.fillRect(rx + rw - 23 * k, fy - 10 * k, 10 * k, 9 * k);
  if (busy) for (let i = 0; i < 6; i++) {
    const q = (t * 0.6 + i / 6) % 1;
    ctx.globalAlpha = 1 - q; ctx.fillStyle = i % 2 ? '#FFB3DE' : '#B8F4FF';
    ctx.font = `700 ${8 + i}px ${FONT}`; ctx.fillText('✦', rx + 22 + i * (rw - 44) / 5, fy - 4 - q * 60);
  }
  ctx.restore();
}

// The green house's blank board lights up as a little cinema marquee while the room watches a video.
export const MARQUEE = { x0: 733, x1: 877, y0: 92, y1: 137 };
export function drawMarquee(ctx: Ctx, t: number, by: string, playing: boolean) {
  if (!hasArt('street')) return;
  const { x0, x1, y0, y1 } = MARQUEE, cx = (x0 + x1) / 2;
  ctx.save();
  ctx.fillStyle = '#10241A'; rr(ctx, x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4, 5); ctx.fill();
  for (let i = 0; i < 16; i++) { // chasing bulbs
    const on = (Math.floor(t * 6) + i) % 3 === 0;
    ctx.fillStyle = on ? '#FFE27A' : '#8A6A2A';
    const k = i / 16, px = x0 + 4 + k * (x1 - x0 - 8);
    ctx.beginPath(); ctx.arc(px, y0 + 5, 1.8, 0, Math.PI * 2); ctx.arc(px, y1 - 5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center'; ctx.shadowColor = '#7CFFB2'; ctx.shadowBlur = 8;
  ctx.fillStyle = '#C9FFE0'; ctx.font = `800 15px ${FONT}`; ctx.fillText(playing ? '📺 ĐANG CHIẾU' : '📺 TẠM DỪNG', cx, y0 + 25);
  ctx.shadowBlur = 0; ctx.fillStyle = '#E8DCC4'; ctx.font = `700 9px ${FONT}`;
  ctx.fillText(`${by} mở · bấm để xem chung`.slice(0, 34), cx, y0 + 38);
  ctx.restore();
}
