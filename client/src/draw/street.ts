// A Vietnamese street: tube houses (nhà ống) with balconies and signboards,
// tangled power lines, patterned sidewalk tiles, the VIAHE shopfront, asphalt road.
// The static part is painted once into an offscreen canvas; night lights are drawn per frame.
import { W, H, SHOP, COUNTER, BRAND } from '../config';
import { type Ctx, rr, circle, shadow, FONT } from './util';
import { art, hasArt } from './art';

interface House { x: number; w: number; top: number; wall: string; trim: string; sign?: { text: string; bg: string; fg: string }; ground: 'shutter' | 'open' | 'half'; flowers?: boolean; laundry?: boolean }

const HOUSES: House[] = [
  { x: 0, w: 120, top: 40, wall: '#E9C46A', trim: '#C9A24A', sign: { text: 'TẠP HÓA CÔ BA', bg: '#B23A48', fg: '#FFF3D6' }, ground: 'open', flowers: true },
  { x: 120, w: 110, top: 72, wall: '#9FD3C7', trim: '#79B3A6', sign: { text: 'SỬA XE', bg: '#2F5DA8', fg: '#FFFFFF' }, ground: 'half', laundry: true },
  { x: 230, w: 105, top: 30, wall: '#F2A7A0', trim: '#D98880', sign: { text: 'PHỞ BÒ', bg: '#C8342C', fg: '#FFE27A' }, ground: 'open' },
  { x: 335, w: 105, top: 58, wall: '#F4E3B5', trim: '#D8C38F', ground: 'shutter', flowers: true },
  { x: 700, w: 130, top: 46, wall: '#A8C5E8', trim: '#84A5CC', sign: { text: 'NHÀ THUỐC', bg: '#2E8B57', fg: '#FFFFFF' }, ground: 'open', laundry: true },
  { x: 830, w: 130, top: 66, wall: '#C9B4E0', trim: '#A792C4', sign: { text: 'TIỆM VÀNG', bg: '#C8342C', fg: '#FFD95A' }, ground: 'shutter', flowers: true },
];

// Windows that light up at night: [x, y, w, h].
export const WINDOWS: [number, number, number, number][] = [];
export const SIGNS: { x: number; y: number; w: number; h: number; bg: string }[] = [];

const GROUND_TOP = 206; // ground floor starts here
const WALK_TOP = 280;
const CURB = 446;

function house(ctx: Ctx, h: House) {
  const { x, w, top } = h;
  ctx.fillStyle = h.wall; ctx.fillRect(x, top, w, WALK_TOP - top);
  // parapet and side edges
  ctx.fillStyle = h.trim; ctx.fillRect(x, top, w, 8); ctx.fillRect(x, top, 3, WALK_TOP - top); ctx.fillRect(x + w - 3, top, 3, WALK_TOP - top);
  // upper floors: windows every 72px going up from the balcony floor
  for (let fy = 112; fy - 64 >= top; fy -= 72) {
    const winY = fy - 52;
    const ww = w - 40;
    ctx.fillStyle = '#4A5C66'; rr(ctx, x + 20, winY, ww, 40, 3); ctx.fill();
    ctx.strokeStyle = h.trim; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 20 + ww / 2, winY); ctx.lineTo(x + 20 + ww / 2, winY + 40); ctx.stroke();
    WINDOWS.push([x + 20, winY, ww, 40]);
  }
  // balcony floor (2nd floor) with railing
  ctx.fillStyle = '#4A5C66'; rr(ctx, x + 16, 128, w - 32, 50, 3); ctx.fill();
  WINDOWS.push([x + 16, 128, w - 32, 50]);
  ctx.fillStyle = h.trim; ctx.fillRect(x + 6, 178, w - 12, 6);
  ctx.strokeStyle = '#3A3A3A'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 8, 160); ctx.lineTo(x + w - 8, 160); ctx.stroke();
  for (let bx = x + 12; bx < x + w - 8; bx += 8) { ctx.beginPath(); ctx.moveTo(bx, 160); ctx.lineTo(bx, 178); ctx.stroke(); }
  // AC unit
  ctx.fillStyle = '#EDEDED'; ctx.fillRect(x + w - 34, 104, 24, 16); ctx.fillStyle = '#BBBBBB'; ctx.fillRect(x + w - 30, 108, 16, 2); ctx.fillRect(x + w - 30, 113, 16, 2);
  // plants on the balcony
  for (let px = x + 18; px < x + w - 14; px += 26) {
    ctx.fillStyle = '#A0522D'; ctx.fillRect(px - 5, 152, 10, 8);
    ctx.fillStyle = '#3E7A52'; circle(ctx, px, 148, 7); ctx.fill();
  }
  if (h.flowers) {
    // bông giấy hanging over the railing
    for (let i = 0; i < 26; i++) {
      const fx = x + 10 + ((i * 37) % (w - 20)), fy = 176 + ((i * 13) % 22);
      ctx.fillStyle = i % 3 ? '#E0468A' : '#3E7A52'; circle(ctx, fx, fy, 4); ctx.fill();
    }
  }
  if (h.laundry) {
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 14, 134); ctx.lineTo(x + w - 14, 134); ctx.stroke();
    ['#E9C46A', '#3B6EA8', '#FFFFFF', '#C8342C'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 22 + i * 20, 134, 12, 16); });
  }
  // signboard
  if (h.sign) {
    ctx.fillStyle = h.sign.bg; ctx.fillRect(x + 4, 186, w - 8, 20);
    ctx.fillStyle = h.sign.fg; ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(h.sign.text, x + w / 2, 200);
    SIGNS.push({ x: x + 4, y: 186, w: w - 8, h: 20, bg: h.sign.bg });
  } else { ctx.fillStyle = h.trim; ctx.fillRect(x + 4, 190, w - 8, 12); }
  // ground floor
  const gy = GROUND_TOP, gh = WALK_TOP - GROUND_TOP;
  if (h.ground === 'shutter' || h.ground === 'half') {
    const shut = h.ground === 'shutter' ? gh : gh * 0.45;
    if (h.ground === 'half') { ctx.fillStyle = '#2A2420'; ctx.fillRect(x + 8, gy, w - 16, gh); }
    ctx.fillStyle = '#9AA0A4'; ctx.fillRect(x + 8, gy, w - 16, shut);
    ctx.strokeStyle = '#7E8488'; ctx.lineWidth = 1;
    for (let ly = gy + 4; ly < gy + shut; ly += 5) { ctx.beginPath(); ctx.moveTo(x + 8, ly); ctx.lineTo(x + w - 8, ly); ctx.stroke(); }
    if (h.ground === 'half') { // tyres and tools
      ctx.fillStyle = '#1E1E1E'; circle(ctx, x + 30, gy + gh - 14, 11); ctx.fill(); circle(ctx, x + 56, gy + gh - 12, 9); ctx.fill();
      ctx.fillStyle = '#555'; circle(ctx, x + 30, gy + gh - 14, 4); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2E2620'; ctx.fillRect(x + 8, gy, w - 16, gh);
    // shelves of goods
    ['#E9C46A', '#C8342C', '#3B6EA8', '#8DB36B'].forEach((c, i) => { ctx.fillStyle = c; for (let k = 0; k < 6; k++) ctx.fillRect(x + 14 + k * ((w - 32) / 6), gy + 10 + i * 15, (w - 32) / 6 - 3, 10); });
  }
  // front step
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, WALK_TOP - 4, w, 4);
}

function viaheShop(ctx: Ctx) {
  const x = SHOP.x0, w = SHOP.x1 - SHOP.x0, top = 22;
  ctx.fillStyle = '#E8DCC4'; ctx.fillRect(x, top, w, WALK_TOP - top);
  ctx.fillStyle = '#D2C3A6'; ctx.fillRect(x, top, w, 8); ctx.fillRect(x, top, 4, WALK_TOP - top); ctx.fillRect(x + w - 4, top, 4, WALK_TOP - top);
  // upper floor: two big arched windows
  for (const wx of [x + 30, x + w / 2 + 14]) {
    ctx.fillStyle = '#4A5C66'; rr(ctx, wx, 44, w / 2 - 44, 62, [20, 20, 3, 3]); ctx.fill();
    WINDOWS.push([wx, 44, w / 2 - 44, 62]);
  }
  ctx.fillStyle = BRAND.leaf; for (let px = x + 24; px < x + w - 16; px += 30) { circle(ctx, px, 112, 9); ctx.fill(); }
  // sign: wordmark on espresso board
  ctx.fillStyle = BRAND.espresso; rr(ctx, x + w / 2 - 82, 120, 164, 36, 10); ctx.fill();
  ctx.fillStyle = BRAND.terracotta; ctx.font = `700 28px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('viahe', x + w / 2, 147);
  SIGNS.push({ x: x + w / 2 - 82, y: 120, w: 164, h: 36, bg: BRAND.terracotta });
  // open front + striped awning
  ctx.fillStyle = '#2A2018'; ctx.fillRect(x + 12, 186, w - 24, WALK_TOP - 186);
  ctx.fillStyle = '#3A2C20'; for (let i = 0; i < 5; i++) ctx.fillRect(x + 30 + i * 46, 196, 30, 8); // shelf of cups
  for (let i = 0; i < 13; i++) {
    const sx = x - 6 + i * 21;
    ctx.fillStyle = i % 2 ? BRAND.cream : BRAND.terracotta;
    ctx.beginPath(); ctx.moveTo(sx, 160); ctx.lineTo(sx + 21, 160); ctx.lineTo(sx + 25, 190); ctx.lineTo(sx - 4, 190); ctx.fill();
  }
  ctx.fillStyle = BRAND.terracotta; for (let i = 0; i < 13; i++) { ctx.beginPath(); ctx.arc(x + 4 + i * 21, 190, 10, 0, Math.PI); ctx.fill(); }
  // counter
  ctx.fillStyle = BRAND.cream; rr(ctx, COUNTER.x, COUNTER.y + 14, COUNTER.w, 32, 4); ctx.fill();
  ctx.fillStyle = BRAND.terracotta; ctx.fillRect(COUNTER.x, COUNTER.y + 14, COUNTER.w, 5);
  ctx.fillStyle = BRAND.espresso; ctx.font = `700 13px ${FONT}`; ctx.fillText('GỌI MÓN', COUNTER.x + COUNTER.w / 2, COUNTER.y + 37);
  // potted plants at the door
  for (const px of [x + 22, x + w - 22]) { ctx.fillStyle = '#A0522D'; ctx.fillRect(px - 9, WALK_TOP - 24, 18, 20); ctx.fillStyle = BRAND.leaf; circle(ctx, px, WALK_TOP - 34, 15); ctx.fill(); }
}

function sidewalk(ctx: Ctx) {
  for (let y = WALK_TOP; y < CURB; y += 28) {
    for (let x = ((y / 28) % 2) * -20; x < W; x += 40) {
      ctx.fillStyle = ((x / 40 + y / 28) | 0) % 2 ? '#C9B49A' : '#BFA88C';
      ctx.fillRect(x, y, 40, 28);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x + 6, y + 6, 28, 3);
    }
  }
  ctx.strokeStyle = 'rgba(80,60,40,.25)'; ctx.lineWidth = 1;
  for (let y = WALK_TOP; y < CURB; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // curb
  ctx.fillStyle = '#A39A8C'; ctx.fillRect(0, CURB, W, 9); ctx.fillStyle = '#857C70'; ctx.fillRect(0, CURB + 7, W, 2);
}

function road(ctx: Ctx) {
  ctx.fillStyle = '#3A3836'; ctx.fillRect(0, CURB + 9, W, H - CURB - 9);
  ctx.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, CURB + 14 + ((i * 31) % 70), 3, 2);
  ctx.fillStyle = '#E6E0D0'; for (let x = 0; x < W; x += 80) ctx.fillRect(x, 500, 44, 4);
  ctx.fillStyle = '#2A2826'; circle(ctx, 700, 522, 12); ctx.fill(); ctx.strokeStyle = '#4A4744'; ctx.lineWidth = 2; circle(ctx, 700, 522, 9); ctx.stroke();
}

function parkedBike(ctx: Ctx, x: number, y: number, body: string) {
  shadow(ctx, x, y + 2, 26, 4);
  ctx.fillStyle = '#151515'; circle(ctx, x - 17, y - 6, 8); ctx.fill(); circle(ctx, x + 17, y - 6, 8); ctx.fill();
  ctx.fillStyle = body; rr(ctx, x - 20, y - 22, 34, 13, 6); ctx.fill();
  ctx.fillStyle = '#222'; rr(ctx, x - 14, y - 27, 18, 6, 3); ctx.fill();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 14, y - 14); ctx.lineTo(x + 20, y - 34); ctx.lineTo(x + 12, y - 36); ctx.stroke();
}

// Power poles with sagging, tangled wires.
function powerLines(ctx: Ctx) {
  const poles = [336, 702];
  for (const px of poles) {
    ctx.fillStyle = '#9A9893'; ctx.fillRect(px - 5, 50, 10, CURB - 48);
    ctx.fillStyle = '#7E7C77'; ctx.fillRect(px - 16, 62, 32, 5); ctx.fillRect(px - 12, 84, 24, 4);
    ctx.fillStyle = '#6E7A80'; rr(ctx, px + 6, 96, 16, 26, 3); ctx.fill(); // transformer box
  }
  ctx.strokeStyle = '#1C1C1C'; ctx.lineWidth = 1.2;
  const spans: [number, number][] = [[-30, poles[0]], [poles[0], poles[1]], [poles[1], W + 30]];
  for (const [a, b] of spans) {
    for (let i = 0; i < 7; i++) {
      const ya = 64 + i * 4, yb = 66 + i * 3.5, sag = 26 + i * 7 + (b - a) * 0.03;
      ctx.beginPath(); ctx.moveTo(a, ya); ctx.quadraticCurveTo((a + b) / 2, Math.max(ya, yb) + sag, b, yb); ctx.stroke();
    }
  }
  // the tangle around each pole
  for (const px of poles) {
    for (let i = 0; i < 14; i++) {
      ctx.beginPath(); ctx.ellipse(px + Math.sin(i) * 8, 78 + (i % 5) * 4, 14 + (i % 4) * 4, 5 + (i % 3) * 2, i * 0.4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(px - 4, 92); ctx.quadraticCurveTo(px - 30, 150, px - 14, 200); ctx.stroke(); // a loose drop wire
  }
  // street lamp on the right pole
  ctx.fillStyle = '#3A3A3A'; ctx.fillRect(poles[1] - 40, 128, 40, 4); rr(ctx, poles[1] - 50, 130, 20, 9, 3); ctx.fill();
}

export const LAMP = { x: 662, y: 138 };

let cache: HTMLCanvasElement | null = null;
export function paintStreet(scale: number) {
  WINDOWS.length = 0; SIGNS.length = 0;
  const c = document.createElement('canvas');
  c.width = W * scale; c.height = H * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';
  HOUSES.forEach((h) => house(ctx, h));
  viaheShop(ctx);
  sidewalk(ctx);
  road(ctx);
  parkedBike(ctx, 190, 300, '#B23A48');
  parkedBike(ctx, 760, 302, '#2F5DA8');
  powerLines(ctx);
  cache = c;
  return c;
}

export function drawSky(ctx: Ctx, darkness: number, weather: string) {
  const g = ctx.createLinearGradient(0, 0, 0, 220);
  const day = weather === 'sun' ? ['#8EC9F0', '#D8EEF8'] : weather === 'cloud' ? ['#AEB8C0', '#D6DADC'] : ['#7E8C98', '#A9B3BA'];
  g.addColorStop(0, day[0]); g.addColorStop(1, day[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 220);
  if (darkness > 0) { ctx.fillStyle = `rgba(16,20,48,${Math.min(0.9, darkness * 1.5)})`; ctx.fillRect(0, 0, W, 220); }
}

export function drawStreet(ctx: Ctx) {
  if (art(ctx, 'street')) { cafeOverlay(ctx); return; }
  if (cache) ctx.drawImage(cache, 0, 0, W, H);
}

// On top of a painted background: our wordmark on its blank sign board, and the order counter.
function cafeOverlay(ctx: Ctx) {
  ctx.fillStyle = BRAND.terracotta; ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('viahe', 570, 100);
  ctx.fillStyle = BRAND.cream; rr(ctx, COUNTER.x, COUNTER.y + 14, COUNTER.w, 32, 4); ctx.fill();
  ctx.fillStyle = BRAND.terracotta; ctx.fillRect(COUNTER.x, COUNTER.y + 14, COUNTER.w, 5);
  ctx.fillStyle = BRAND.espresso; ctx.font = `700 13px ${FONT}`; ctx.fillText('GỌI MÓN', COUNTER.x + COUNTER.w / 2, COUNTER.y + 37);
}

// The big street tree with a whitewashed trunk; drawn as an entity so people pass behind/in front.
export function drawTree(ctx: Ctx) {
  const x = 62;
  if (art(ctx, 'tree', x, 352)) return;
  ctx.fillStyle = '#5A4634'; ctx.fillRect(x - 8, 150, 16, 200);
  ctx.fillStyle = '#F1EDE4'; ctx.fillRect(x - 8, 300, 16, 50); // vôi quét gốc cây
  ctx.fillStyle = '#7A6A58'; ctx.fillRect(x - 22, 346, 44, 8);
  ctx.fillStyle = '#2E5E3E';
  [[x, 120, 54], [x - 34, 150, 36], [x + 40, 150, 38], [x + 10, 80, 40], [x - 20, 100, 34]].forEach(([cx, cy, r]) => { circle(ctx, cx, cy, r); ctx.fill(); });
  ctx.fillStyle = '#3E7A52'; circle(ctx, x + 16, 104, 24); ctx.fill(); circle(ctx, x - 26, 138, 16); ctx.fill();
}

// Night lights: windows, signs, lamp glow, string lights on the awning.
export function drawNightLights(ctx: Ctx, darkness: number, t: number) {
  if (darkness <= 0.05) return;
  const a = Math.min(1, darkness * 1.8);
  if (!hasArt('street')) WINDOWS.forEach(([x, y, w, h], i) => {
    if (x < 130) return; // hidden behind the street tree
    if ((i * 7) % 5 < 3) { ctx.fillStyle = `rgba(255,204,120,${0.75 * a})`; ctx.fillRect(x, y, w, h); }
  });
  if (!hasArt('street')) SIGNS.forEach((s) => { ctx.fillStyle = s.bg; ctx.globalAlpha = 0.35 * a; ctx.fillRect(s.x - 4, s.y - 4, s.w + 8, s.h + 8); ctx.globalAlpha = 1; });
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x: number, y: number, r: number, k: number) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(255,190,110,${k * a})`); g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(LAMP.x, LAMP.y, 230, 0.55);
  glow((SHOP.x0 + SHOP.x1) / 2, 230, 210, 0.45);
  glow(150, 330, 160, 0.15); glow(650, 340, 160, 0.15);
  ctx.globalCompositeOperation = 'source-over';
  // string lights along the awning
  for (let i = 0; i < 24; i++) {
    const x = SHOP.x0 - 30 + i * 13.5, y = 196 + Math.sin(i / 23 * Math.PI) * 10;
    const on = (Math.floor(t * 2) + i) % 3 !== 0;
    ctx.fillStyle = on ? '#FFE3A0' : '#B08A50'; circle(ctx, x, y, 2.5); ctx.fill();
  }
}
