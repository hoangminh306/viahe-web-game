// Optional hand-made / AI-made art. Drop PNGs into client/public/art/ and list them in art/manifest.json
// (e.g. ["street","table","cat-lie"]); any sprite listed there replaces the code drawing of the same name.
// Nothing listed = the game draws everything in code, as before. See ART.md for names, sizes and prompts.
import type { Ctx } from './util';

// World size each sprite is drawn at (the 960×540 scene), and where its anchor sits:
// 'bottom' = (x, y) is the middle of the bottom edge (things standing on the pavement), 'full' = whole scene.
export const SPRITES: Record<string, { w: number; h: number; anchor: 'bottom' | 'full' }> = {
  street: { w: 960, h: 540, anchor: 'full' },
  'table': { w: 62, h: 49, anchor: 'bottom' },
  'stool-red': { w: 28, h: 21, anchor: 'bottom' },
  'stool-blue': { w: 28, h: 21, anchor: 'bottom' },
  'cat-lie': { w: 46, h: 28, anchor: 'bottom' },
  'cat-walk': { w: 44, h: 37, anchor: 'bottom' },
  'cat-sit': { w: 29, h: 36, anchor: 'bottom' },
  'tree': { w: 263, h: 330, anchor: 'bottom' },
  'altar': { w: 65, h: 70, anchor: 'bottom' },
  'teller': { w: 68, h: 80, anchor: 'bottom' },
  'radio': { w: 40, h: 32, anchor: 'bottom' },
  'news': { w: 78, h: 76, anchor: 'bottom' },
  'vendor-kem': { w: 73, h: 82, anchor: 'bottom' },
  'vendor-bap': { w: 81, h: 82, anchor: 'bottom' },
  'vendor-banhmi': { w: 95, h: 82, anchor: 'bottom' },
  'vendor-che': { w: 86, h: 82, anchor: 'bottom' },
  'vendor-xoi': { w: 86, h: 82, anchor: 'bottom' },
  'vendor-banhtrang': { w: 89, h: 82, anchor: 'bottom' },
  'vendor-veso': { w: 45, h: 82, anchor: 'bottom' },
  'vendor-hoatet': { w: 107, h: 82, anchor: 'bottom' },
  board: { w: 50, h: 62, anchor: 'bottom' },
  // traffic: a scooter with its rider(s), side view facing RIGHT
  'bike-1': { w: 92, h: 78, anchor: 'bottom' },
  'bike-2': { w: 92, h: 78, anchor: 'bottom' },
  'bike-3': { w: 92, h: 78, anchor: 'bottom' },
  'bike-4': { w: 110, h: 78, anchor: 'bottom' },
};
const imgs = new Map<string, HTMLImageElement>();

export async function loadArt() {
  if (location.protocol === 'file:') return; // opened from disk: no art folder to fetch
  // the hosted preview ships art/ next to its single HTML file
  const base = import.meta.env.MODE === 'preview' ? 'art/' : `${import.meta.env.BASE_URL}art/`;
  let names: string[] = [];
  try {
    const r = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
    if (!r.ok) return;
    names = await r.json();
  } catch { return; } // offline preview / no art: keep the code drawings
  for (const entry of names) {
    // "table" means table.png; "street.webp" names the file directly
    const n = entry.replace(/\.(png|webp|jpg)$/, '');
    if (!(n in SPRITES)) continue;
    const im = new Image();
    im.onload = () => imgs.set(n, im);
    im.src = `${base}${/\.(png|webp|jpg)$/.test(entry) ? entry : `${entry}.png`}`;
  }
}
export const hasArt = (name: string) => imgs.has(name);

// Draws the sprite if it was supplied; returns false so the caller can fall back to its code drawing.
// Walk cycle for a still sprite: the body bobs with each step, the legs (a box in the sprite, as fractions)
// swing back and forth by shearing that strip, and the rest of the sprite stays put. Returns false without art.
export function artWalk(ctx: Ctx, name: string, x: number, y: number, t: number, legs: { x0: number; x1: number; y0: number }, speed = 9): boolean {
  const im = imgs.get(name); if (!im) return false;
  const s = SPRITES[name], ph = t * speed;
  const bob = Math.abs(Math.sin(ph)) * 1.6;
  const sw = Math.sin(ph) * 0.32; // leg shear
  const left = x - s.w / 2, top = y - s.h;
  const ly = legs.y0 * s.h, lsy = legs.y0 * im.height;
  // 1) everything above the legs, plus the parts beside the legs (cart, baskets) below that line
  ctx.drawImage(im, 0, 0, im.width, lsy, left, top - bob, s.w, ly);
  if (legs.x0 > 0) ctx.drawImage(im, 0, lsy, legs.x0 * im.width, im.height - lsy, left, top + ly, legs.x0 * s.w, s.h - ly);
  if (legs.x1 < 1) ctx.drawImage(im, legs.x1 * im.width, lsy, (1 - legs.x1) * im.width, im.height - lsy, left + legs.x1 * s.w, top + ly, (1 - legs.x1) * s.w, s.h - ly);
  // 2) the legs: left half and right half sheared opposite ways around the hips, so they scissor like a stride
  const lx = left + legs.x0 * s.w, lw = (legs.x1 - legs.x0) * s.w, lh = s.h - ly;
  const sx = legs.x0 * im.width, sW = (legs.x1 - legs.x0) * im.width, sH = im.height - lsy;
  for (const half of [0, 1]) {
    ctx.save();
    ctx.beginPath(); ctx.rect(lx + half * lw / 2 - (half ? 0 : 8), top + ly - bob, lw / 2 + 8, lh + bob + 2); ctx.clip();
    ctx.translate(lx + lw / 2, top + ly - bob);
    ctx.transform(1, 0, half ? -sw : sw, 1, 0, 0);
    ctx.drawImage(im, sx, lsy, sW, sH, -lw / 2, 0, lw, lh + bob);
    ctx.restore();
  }
  return true;
}

export function art(ctx: Ctx, name: string, x = 0, y = 0, flip = false): boolean {
  const im = imgs.get(name); if (!im) return false;
  const s = SPRITES[name];
  if (s.anchor === 'full') { ctx.drawImage(im, 0, 0, s.w, s.h); return true; }
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -s.w / 2, -s.h, s.w, s.h);
  ctx.restore();
  return true;
}
