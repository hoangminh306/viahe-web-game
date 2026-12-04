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
}

const SKIN = '#F2C9A0';

export function drawPerson(ctx: Ctx, p: Look, t: number) {
  const x = p.x;
  const lift = p.lift ?? 0;
  const y = (p.sitting ? p.y - 10 : p.y) - lift;
  const bob = p.walking ? Math.abs(Math.sin(t * 10)) * 3 : 0;
  if (!p.sitting) {
    shadow(ctx, x, p.y + 1, Math.max(6, 13 - lift / 4));
    ctx.fillStyle = p.aodai ? '#F4EEDC' : '#2B2620';
    const step = p.walking ? Math.sin(t * 10) * 2 : 0;
    ctx.fillRect(x - 7, y - 10 - bob + step, 5, 10 - step);
    ctx.fillRect(x + 2, y - 10 - bob - step, 5, 10 + step);
  }
  ctx.fillStyle = p.shirt;
  if (p.aodai) {
    // áo dài: fitted top, long front and back panels flaring to the knees, mandarin collar
    rr(ctx, x - 10, y - 31 - bob, 20, 16, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 10, y - 17 - bob); ctx.lineTo(x + 10, y - 17 - bob); ctx.lineTo(x + 13, y - 2 - bob); ctx.lineTo(x - 13, y - 2 - bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 17 - bob); ctx.lineTo(x, y - 2 - bob); ctx.stroke();
    ctx.fillStyle = '#F2C230'; ctx.fillRect(x - 4, y - 32 - bob, 8, 3);
    ctx.fillStyle = 'rgba(242,194,48,.75)'; for (let i = 0; i < 3; i++) { circle(ctx, x - 4 + i * 4, y - 24 - bob + (i % 2) * 3, 1.6); ctx.fill(); }
  } else { rr(ctx, x - 11, y - 30 - bob, 22, 22, 8); ctx.fill(); }
  if (p.apron) { ctx.fillStyle = '#E8DCC4'; ctx.fillRect(x - 8, y - 24 - bob, 16, 16); }

  const emo = p.emote ?? '';
  if (emo === 'wave' || emo === 'cheers') {
    const a = Math.sin(t * 11) * 6;
    ctx.strokeStyle = SKIN; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 10, y - 24 - bob); ctx.lineTo(x + 20 + a, y - 44 - bob); ctx.stroke();
    if (emo === 'cheers') drawCup(ctx, x + 21 + a, y - 40 - bob, '#C9A27A');
  }

  // head
  ctx.fillStyle = SKIN; circle(ctx, x, y - 44 - bob, 15); ctx.fill();
  ctx.fillStyle = p.hair ?? '#2B211A';
  ctx.beginPath(); ctx.arc(x, y - 48 - bob, 15.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  // face
  const blink = (t + x / 97) % 4 < 0.12;
  ctx.fillStyle = '#17140F';
  if (emo === 'laugh') {
    ctx.lineWidth = 2; ctx.strokeStyle = '#17140F';
    ctx.beginPath(); ctx.arc(x - 5, y - 42 - bob, 3, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 5, y - 42 - bob, 3, Math.PI, 0); ctx.stroke();
  } else if (blink) {
    ctx.fillRect(x - 7, y - 43 - bob, 4, 1.5); ctx.fillRect(x + 3, y - 43 - bob, 4, 1.5);
  } else {
    circle(ctx, x - 5, y - 43 - bob, 2); ctx.fill(); circle(ctx, x + 5, y - 43 - bob, 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(224,122,106,.35)';
  circle(ctx, x - 9, y - 38 - bob, 3); ctx.fill(); circle(ctx, x + 9, y - 38 - bob, 3); ctx.fill();

  if (p.hat === 'non') {
    // nón lá
    ctx.fillStyle = '#E9D9A6';
    ctx.beginPath(); ctx.moveTo(x - 24, y - 52 - bob); ctx.lineTo(x, y - 76 - bob); ctx.lineTo(x + 24, y - 52 - bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#C9B57E'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 24 + i * 6, y - 52 - bob - i * 6 + 6); ctx.lineTo(x + 24 - i * 6, y - 52 - bob - i * 6 + 6); ctx.stroke(); }
  } else if (p.hat === 'cap') {
    ctx.fillStyle = '#B23A48';
    ctx.beginPath(); ctx.arc(x, y - 52 - bob, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(x + (p.facing === -1 ? -22 : 0), y - 54 - bob, 22, 4);
  }
}

export function drawCup(ctx: Ctx, x: number, y: number, color: string) {
  ctx.fillStyle = 'rgba(255,255,255,.85)'; rr(ctx, x - 5, y - 16, 10, 14, 2); ctx.fill();
  ctx.fillStyle = color; ctx.fillRect(x - 4, y - 11, 8, 8);
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(x - 4, y - 14, 8, 2);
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
