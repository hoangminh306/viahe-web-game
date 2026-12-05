// Chibi characters, name tags and speech bubbles.
import { W } from '../config';
import { type Ctx, rr, circle, shadow, wrap, FONT } from './util';

export type Hat = 'non' | 'cap' | null;
export interface Look {
  x: number; y: number;
  shirt: string;
  hair?: string;
  hat?: Hat;
  apron?: boolean;
  sitting?: boolean;
  walking?: boolean;
  emote?: string; // active emote, '' when none
  facing?: 1 | -1;
  aodai?: boolean; // Tết outfit
  lift?: number; // jump height in px (celebrations)
  face?: Face | null;
  raincoat?: string; // a see-through plastic poncho with hood (áo mưa) in this colour
}

// ---------- look options (a 7-character code, one base-36 digit per part)
export const FACE_OPTS = {
  skin: ['#F6D6B8', '#F2C9A0', '#DDA97F', '#B47C55'],
  hair: ['Ngắn', 'Mái bằng', 'Tóc dài', 'Đuôi ngựa', 'Búi tó', 'Tóc xoăn', 'Đầu đinh'],
  hairColor: ['#2B211A', '#5A3A22', '#8A5A2B', '#C9A35A', '#A33A3A', '#7A7A7A'],
  eyes: ['Chấm tròn', 'Mắt to', 'Cười híp', 'Lim dim', 'Mi cong'],
  nose: ['Không', 'Chấm', 'Nhỏ xinh'],
  mouth: ['Mỉm cười', 'Chữ O', 'Mèo :3', 'Cười tươi'],
  acc: ['Không', 'Kính cận', 'Nón lá', 'Mũ lưỡi trai', 'Băng đô'],
} as const;
export const FACE_KEYS = ['skin', 'hair', 'hairColor', 'eyes', 'nose', 'mouth', 'acc'] as const;
export type Face = { [K in (typeof FACE_KEYS)[number]]: number };
export const faceFrom = (code?: string): Face | null => {
  if (!code || !/^[0-9a-z]{7}$/.test(code)) return null;
  const d = [...code].map((ch) => parseInt(ch, 36));
  const f = {} as Face;
  FACE_KEYS.forEach((k, i) => { f[k] = Math.min(d[i], FACE_OPTS[k].length - 1); });
  return f;
};
export const faceCode = (f: Face) => FACE_KEYS.map((k) => f[k].toString(36)).join('');
// a stable random look for NPCs and players who never chose one
export function faceFor(seed: string): Face {
  let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const pick = (n: number) => { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; return h % n; };
  return { skin: pick(3), hair: pick(7), hairColor: pick(3), eyes: pick(3), nose: pick(3), mouth: pick(2), acc: 0 };
}

const OUT = '#3A2A22'; // the outline colour of the painted art
const stroke = (ctx: Ctx, w = 1.4) => { ctx.strokeStyle = OUT; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); };

export function drawPerson(ctx: Ctx, p: Look, t: number) {
  const x = p.x;
  const lift = p.lift ?? 0;
  const y = (p.sitting ? p.y - 10 : p.y) - lift;
  const bob = p.walking ? Math.abs(Math.sin(t * 10)) * 3 : 0;
  const f = p.face ?? faceFor(`${p.shirt}${p.hair ?? ''}`);
  const skin = FACE_OPTS.skin[f.skin];
  const hairC = p.hair ?? FACE_OPTS.hairColor[f.hairColor];
  const hat = p.hat ?? (f.acc === 2 ? 'non' : f.acc === 3 ? 'cap' : null);
  const hy = y - 44 - bob; // head centre
  if (!p.sitting) {
    shadow(ctx, x, p.y + 1, Math.max(6, 13 - lift / 4));
    const step = p.walking ? Math.sin(t * 10) * 2 : 0;
    ctx.fillStyle = p.aodai ? '#F4EEDC' : '#2B2620';
    for (const [lx, d] of [[x - 7, step], [x + 2, -step]] as const) { ctx.beginPath(); ctx.roundRect(lx, y - 10 - bob + d, 5, 10 - d, 2); ctx.fill(); stroke(ctx, 1); }
  }
  // long hair and ponytails hang behind the head and shoulders
  ctx.fillStyle = hairC;
  if (f.hair === 2) { ctx.beginPath(); ctx.roundRect(x - 15, hy - 6, 30, 28, [6, 6, 10, 10]); ctx.fill(); stroke(ctx); }
  if (f.hair === 3) { const sw = Math.sin(t * 6) * (p.walking ? 3 : 1); ctx.beginPath(); ctx.ellipse(x + 15 + sw, hy + 4, 5, 11, 0.35, 0, Math.PI * 2); ctx.fill(); stroke(ctx); }
  // body
  ctx.fillStyle = p.shirt;
  if (p.aodai) {
    ctx.beginPath(); ctx.roundRect(x - 10, y - 31 - bob, 20, 16, 7); ctx.fill(); stroke(ctx);
    ctx.beginPath(); ctx.moveTo(x - 10, y - 17 - bob); ctx.lineTo(x + 10, y - 17 - bob); ctx.lineTo(x + 13, y - 2 - bob); ctx.lineTo(x - 13, y - 2 - bob); ctx.closePath(); ctx.fill(); stroke(ctx);
    ctx.fillStyle = '#F2C230'; ctx.fillRect(x - 4, y - 32 - bob, 8, 3);
    ctx.fillStyle = 'rgba(242,194,48,.75)'; for (let i = 0; i < 3; i++) { circle(ctx, x - 4 + i * 4, y - 24 - bob + (i % 2) * 3, 1.6); ctx.fill(); }
  } else {
    ctx.beginPath(); ctx.roundRect(x - 11, y - 30 - bob, 22, 22, 8); ctx.fill(); stroke(ctx);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(x - 8, y - 28 - bob, 6, 14, 3); ctx.fill();
  }
  if (p.apron) { ctx.fillStyle = '#E8DCC4'; ctx.beginPath(); ctx.roundRect(x - 8, y - 24 - bob, 16, 16, 3); ctx.fill(); stroke(ctx, 1); }

  const emo = p.emote ?? '';
  if (emo === 'wave' || emo === 'cheers') {
    const a = Math.sin(t * 11) * 6;
    ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 10, y - 24 - bob); ctx.lineTo(x + 20 + a, y - 44 - bob); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = 4.6; ctx.stroke();
    if (emo === 'cheers') drawCup(ctx, x + 21 + a, y - 34 - bob, '#C9A27A');
  }

  // head
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, hy, 15, 0, Math.PI * 2); ctx.fill(); stroke(ctx);
  // ears
  ctx.fillStyle = skin; for (const ex of [-15, 15]) { ctx.beginPath(); ctx.ellipse(x + ex, hy + 1, 3, 4, 0, 0, Math.PI * 2); ctx.fill(); stroke(ctx, 1); }
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, hy, 14.2, 0, Math.PI * 2); ctx.fill();
  drawHair(ctx, f.hair, x, hy, hairC, t);

  // face
  const blink = (t + x / 97) % 4 < 0.12;
  ctx.fillStyle = '#17140F'; ctx.strokeStyle = '#17140F'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  const ey = hy + 1;
  if (emo === 'laugh' || f.eyes === 2) {
    for (const ex of [-5, 5]) { ctx.beginPath(); ctx.arc(x + ex, ey + 1, 2.8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  } else if (blink || f.eyes === 3) {
    for (const ex of [-5, 5]) { ctx.beginPath(); ctx.moveTo(x + ex - 2.5, ey); ctx.lineTo(x + ex + 2.5, ey); ctx.stroke(); }
    if (f.eyes === 3 && !blink) for (const ex of [-5, 5]) { ctx.beginPath(); ctx.arc(x + ex, ey, 2.4, 0, Math.PI); ctx.fill(); }
  } else if (f.eyes === 1) {
    for (const ex of [-5, 5]) { ctx.beginPath(); ctx.ellipse(x + ex, ey, 2.6, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; circle(ctx, x + ex + 0.9, ey - 1.2, 1); ctx.fill(); ctx.fillStyle = '#17140F'; }
  } else if (f.eyes === 4) {
    for (const ex of [-5, 5]) { ctx.beginPath(); ctx.ellipse(x + ex, ey, 2.2, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + ex + (ex < 0 ? -2 : 2), ey - 2); ctx.lineTo(x + ex + (ex < 0 ? -4 : 4), ey - 3.5); ctx.stroke(); }
  } else { circle(ctx, x - 5, ey, 2); ctx.fill(); circle(ctx, x + 5, ey, 2); ctx.fill(); }
  // nose
  ctx.strokeStyle = 'rgba(120,70,40,.8)'; ctx.fillStyle = 'rgba(120,70,40,.55)'; ctx.lineWidth = 1.1;
  if (f.nose === 1) { circle(ctx, x, ey + 3.4, 0.9); ctx.fill(); }
  if (f.nose === 2) { ctx.beginPath(); ctx.moveTo(x + 0.5, ey + 1.5); ctx.quadraticCurveTo(x + 2, ey + 4.5, x - 0.5, ey + 4.6); ctx.stroke(); }
  // mouth
  const my = hy + 8;
  ctx.strokeStyle = '#6B2E22'; ctx.fillStyle = '#8A3A2C'; ctx.lineWidth = 1.4;
  if (emo === 'laugh' || f.mouth === 3) { ctx.beginPath(); ctx.moveTo(x - 3.5, my - 1); ctx.quadraticCurveTo(x, my + 5, x + 3.5, my - 1); ctx.closePath(); ctx.fill(); }
  else if (f.mouth === 1) { ctx.beginPath(); ctx.ellipse(x, my, 1.6, 2, 0, 0, Math.PI * 2); ctx.fill(); }
  else if (f.mouth === 2) { ctx.beginPath(); ctx.arc(x - 1.6, my - 0.5, 1.6, 0.1, Math.PI - 0.1); ctx.arc(x + 1.6, my - 0.5, 1.6, 0.1, Math.PI - 0.1); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(x, my - 2, 3, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); }
  // cheeks
  ctx.fillStyle = 'rgba(224,122,106,.35)';
  circle(ctx, x - 9, hy + 5, 3); ctx.fill(); circle(ctx, x + 9, hy + 5, 3); ctx.fill();

  // accessories
  if (f.acc === 1) {
    ctx.strokeStyle = '#17140F'; ctx.lineWidth = 1.3;
    for (const ex of [-5, 5]) { ctx.beginPath(); ctx.roundRect(x + ex - 4, ey - 3.2, 8, 6.4, 2.5); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 1, ey - 1); ctx.lineTo(x + 1, ey - 1); ctx.stroke();
  }
  if (f.acc === 4) { ctx.fillStyle = '#C8342C'; ctx.beginPath(); ctx.arc(x, hy, 15.2, Math.PI * 1.15, Math.PI * 1.85); ctx.lineWidth = 3.4; ctx.strokeStyle = '#C8342C'; ctx.stroke(); }
  if (p.raincoat) drawRaincoat(ctx, x, y - bob, hy, p.raincoat, !!p.sitting, t);
  if (hat === 'non' && !p.raincoat) {
    ctx.fillStyle = '#E9D9A6';
    ctx.beginPath(); ctx.moveTo(x - 24, hy - 8); ctx.lineTo(x, hy - 32); ctx.lineTo(x + 24, hy - 8); ctx.closePath(); ctx.fill(); stroke(ctx);
    ctx.strokeStyle = '#C9B57E'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 24 + i * 6, hy - 8 - i * 6 + 6); ctx.lineTo(x + 24 - i * 6, hy - 8 - i * 6 + 6); ctx.stroke(); }
  } else if (hat === 'cap' && !p.raincoat) {
    ctx.fillStyle = '#B23A48';
    ctx.beginPath(); ctx.arc(x, hy - 8, 13, Math.PI, 0); ctx.closePath(); ctx.fill(); stroke(ctx);
    ctx.beginPath(); ctx.roundRect(x + (p.facing === -1 ? -22 : 0), hy - 10, 22, 4, 2); ctx.fill(); stroke(ctx, 1);
  }
}

// áo mưa: a glossy plastic poncho from the shoulders to the knees, hood over the head, rain beading on it
function drawRaincoat(ctx: Ctx, x: number, y: number, hy: number, c: string, sitting: boolean, t: number) {
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = c;
  const hem = sitting ? y - 6 : y - 3;
  ctx.beginPath(); ctx.moveTo(x - 9, hy + 10); ctx.quadraticCurveTo(x - 20, hem - 8, x - 19 + Math.sin(t * 3) * 1, hem); ctx.lineTo(x + 19 + Math.sin(t * 3 + 1) * 1, hem); ctx.quadraticCurveTo(x + 20, hem - 8, x + 9, hy + 10); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1; stroke(ctx, 1.1);
  // hood
  ctx.globalAlpha = 0.8; ctx.fillStyle = c;
  ctx.beginPath(); ctx.arc(x, hy - 1, 17.5, Math.PI * 0.92, Math.PI * 2.08); ctx.lineTo(x + 13, hy + 11); ctx.lineTo(x - 13, hy + 11); ctx.closePath();
  ctx.moveTo(x + 12.5, hy + 2); ctx.arc(x, hy + 2, 12.5, 0, Math.PI * 2); // the face opening
  ctx.fill('evenodd');
  ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, hy - 1, 17.5, Math.PI * 0.92, Math.PI * 2.08); stroke(ctx, 1.1);
  // face opening shows through: redraw nothing; a shine line and droplets
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x - 12, hy + 14); ctx.quadraticCurveTo(x - 15, hem - 10, x - 13, hem - 3); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 8 + i * 5, hy + 18 + ((i * 7 + Math.floor(t * 2)) % 14), 0.9, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function drawHair(ctx: Ctx, style: number, x: number, hy: number, c: string, t: number) {
  ctx.fillStyle = c;
  const cap = (a0 = 1.05, a1 = 1.95, r = 15.5, dy = -4) => { ctx.beginPath(); ctx.arc(x, hy + dy, r, Math.PI * a0, Math.PI * a1); ctx.closePath(); ctx.fill(); stroke(ctx); };
  switch (style) {
    case 1: // mái bằng: helmet with a straight fringe
      ctx.beginPath(); ctx.moveTo(x - 16, hy + 6); ctx.lineTo(x - 16, hy - 6); ctx.arc(x, hy - 4, 16, Math.PI, 0); ctx.lineTo(x + 16, hy + 6); ctx.lineTo(x + 12, hy + 6); ctx.lineTo(x + 12, hy - 4); ctx.lineTo(x - 12, hy - 4); ctx.lineTo(x - 12, hy + 6); ctx.closePath(); ctx.fill(); stroke(ctx);
      break;
    case 2: // tóc dài: parted on top, falling past the ears
      cap(1.0, 2.0, 15.8, -3);
      ctx.beginPath(); ctx.moveTo(x, hy - 18); ctx.quadraticCurveTo(x - 6, hy - 10, x - 13, hy - 6); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
      break;
    case 3: cap(1.0, 2.0, 15.6, -4); break; // đuôi ngựa (tail drawn behind)
    case 4: // búi tó on top
      cap(1.05, 1.95, 15.5, -4);
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy - 19, 6.5, 0, Math.PI * 2); ctx.fill(); stroke(ctx);
      break;
    case 5: // xoăn: a row of curls
      for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + i * 0.16); ctx.beginPath(); ctx.arc(x + Math.cos(a) * 13, hy - 3 + Math.sin(a) * 13, 5.4, 0, Math.PI * 2); ctx.fill(); stroke(ctx, 1); }
      ctx.beginPath(); ctx.arc(x, hy - 4, 12, Math.PI, 0); ctx.fill();
      break;
    case 6: // đầu đinh: short spikes
      ctx.beginPath(); ctx.moveTo(x - 15, hy - 3);
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8); const r = i % 2 ? 19 : 15; ctx.lineTo(x + Math.cos(a) * r, hy - 2 + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); stroke(ctx);
      break;
    default: // ngắn: side-swept fringe
      cap(1.05, 1.95, 15.5, -4);
      ctx.beginPath(); ctx.moveTo(x - 13, hy - 8); ctx.quadraticCurveTo(x - 2, hy - 2, x + 8, hy - 9); ctx.lineTo(x + 6, hy - 14); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
  }
  void t;
}

// An iced drink in a clear plastic cup: drink with ice, a straw, a highlight and a soft shadow on the table.
// (x, y) is the middle of the cup's bottom edge.
export function drawCup(ctx: Ctx, x: number, y: number, color: string) {
  ctx.save();
  ctx.fillStyle = 'rgba(40,25,15,.25)'; ctx.beginPath(); ctx.ellipse(x + 1, y, 6, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  const top = y - 15, wt = 5, wb = 3.8;
  const body = () => { ctx.beginPath(); ctx.moveTo(x - wt, top); ctx.lineTo(x + wt, top); ctx.lineTo(x + wb, y); ctx.lineTo(x - wb, y); ctx.closePath(); };
  // straw behind the rim
  ctx.strokeStyle = '#C8342C'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 1, y - 4); ctx.lineTo(x + 3, top - 6); ctx.lineTo(x + 5.5, top - 8); ctx.stroke();
  // the drink, darker at the bottom, with a little milk swirl on top
  body(); ctx.save(); ctx.clip();
  const g = ctx.createLinearGradient(0, top, 0, y);
  g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.18, color); g.addColorStop(1, shade(color, -0.35));
  ctx.fillStyle = g; ctx.fillRect(x - wt, top + 2, wt * 2, y - top);
  // ice cubes
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.6;
  for (const [ix, iy, r] of [[-2.2, 4, 0.3], [1.4, 6.5, -0.4], [-0.8, 9, 0.2]] as const) {
    ctx.save(); ctx.translate(x + ix, top + iy); ctx.rotate(r); ctx.fillRect(-1.8, -1.6, 3.6, 3.2); ctx.strokeRect(-1.8, -1.6, 3.6, 3.2); ctx.restore();
  }
  ctx.restore();
  // clear cup: rim, outline and a highlight stripe
  body(); ctx.strokeStyle = 'rgba(58,42,34,.75)'; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(x - wt + 1.2, top + 1.5); ctx.lineTo(x - wt + 2.4, top + 1.5); ctx.lineTo(x - wb + 1.6, y - 1); ctx.lineTo(x - wb + 0.7, y - 1); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(x, top, wt, 1.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,34,.6)'; ctx.lineWidth = 0.7; ctx.stroke();
  // a few drops of condensation
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  for (const [dx, dy] of [[2.6, 6], [-1.5, 11], [3, 12]]) { ctx.beginPath(); ctx.arc(x + dx, top + dy, 0.45, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), f = (c: number) => Math.max(0, Math.min(255, Math.round(c * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function drawNameTag(ctx: Ctx, x: number, y: number, label: string, kind: 'me' | 'npc' | 'player') {
  ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(23,20,15,.7)'; rr(ctx, x - w / 2, y + 6, w, 17, 8); ctx.fill();
  ctx.fillStyle = kind === 'me' ? '#F2B27A' : kind === 'npc' ? '#D9CDB6' : '#FFFFFF';
  ctx.fillText(label, x, y + 19);
}

// Speech bubble; age in ms since it was said. Fades out at 6 s.
export function drawBubble(ctx: Ctx, x: number, headY: number, text: string, age: number) {
  if (!text || age > 6000) return;
  ctx.font = `600 14px ${FONT}`;
  const lines = wrap(ctx, text, 170);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18;
  const h = lines.length * 18 + 12;
  const bx = Math.min(W - w - 4, Math.max(4, x - w / 2));
  const by = headY - h;
  ctx.globalAlpha = Math.min(1, (6000 - age) / 400);
  ctx.fillStyle = '#FFFDF7'; rr(ctx, bx, by, w, h, 10); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 6, by + h); ctx.lineTo(x + 6, by + h); ctx.lineTo(x, by + h + 8); ctx.fill();
  ctx.fillStyle = '#17140F'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, bx + 9, by + 20 + i * 18));
  ctx.globalAlpha = 1; ctx.textAlign = 'center';
}
