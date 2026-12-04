// Kéo / Búa / Bao hand pictures, shared by the pick panel (HTML <img>) and the canvas reveal.
import type { RpsPick } from '../../../shared/protocol';

const SKIN = '#F2C9A0', LINE = '#B9825A', CUFF = '#C46A2B';
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="${LINE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;

const fist = `<rect x="16" y="26" width="32" height="26" rx="10" fill="${SKIN}"/>
<path d="M22 28v8M30 27v9M38 27v9" fill="none"/>
<path d="M16 38c-5 0-6-7 0-8h6" fill="${SKIN}"/>
<rect x="20" y="52" width="24" height="8" rx="2" fill="${CUFF}" stroke="none"/>`;

const SVGS: Record<RpsPick, string> = {
  bua: svg(fist),
  keo: svg(`<rect x="25" y="4" width="9" height="30" rx="4.5" fill="${SKIN}" transform="rotate(-12 29 30)"/>
<rect x="34" y="6" width="9" height="28" rx="4.5" fill="${SKIN}" transform="rotate(14 38 30)"/>${fist}`),
  bao: svg(`<rect x="13" y="14" width="8" height="24" rx="4" fill="${SKIN}" transform="rotate(-10 17 34)"/>
<rect x="21" y="6" width="8" height="30" rx="4" fill="${SKIN}"/>
<rect x="30" y="4" width="8" height="32" rx="4" fill="${SKIN}"/>
<rect x="39" y="8" width="8" height="28" rx="4" fill="${SKIN}"/>
<rect x="44" y="26" width="8" height="18" rx="4" fill="${SKIN}" transform="rotate(35 48 34)"/>
<rect x="15" y="28" width="34" height="24" rx="10" fill="${SKIN}"/>
<rect x="20" y="52" width="24" height="8" rx="2" fill="${CUFF}" stroke="none"/>`),
};

export const handUrl = (p: RpsPick) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVGS[p])}`;

const images = {} as Record<RpsPick, HTMLImageElement>;
for (const p of ['keo', 'bua', 'bao'] as RpsPick[]) { const im = new Image(); im.src = handUrl(p); images[p] = im; }

// A hand in a white badge that pops in; age in ms since the reveal. Losers are greyed out.
export function drawHandBadge(ctx: CanvasRenderingContext2D, p: RpsPick, x: number, y: number, age: number, out: boolean) {
  if (age < 0 || age > 2600) return;
  const k = age < 250 ? 0.4 + (age / 250) * 0.8 : age < 400 ? 1.2 - ((age - 250) / 150) * 0.2 : 1;
  const r = 20 * k;
  ctx.save();
  ctx.globalAlpha = age > 2200 ? (2600 - age) / 400 : 1;
  ctx.fillStyle = out ? '#D9D2C4' : '#FFFDF7';
  ctx.strokeStyle = out ? '#9A9286' : '#C46A2B'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (out) ctx.globalAlpha *= 0.55;
  if (images[p].complete) ctx.drawImage(images[p], x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
  ctx.restore();
}
