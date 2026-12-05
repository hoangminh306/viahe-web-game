// Optional hand-made / AI-made art. Drop PNGs into client/public/art/ and list them in art/manifest.json
// (e.g. ["street","table","cat-lie"]); any sprite listed there replaces the code drawing of the same name.
// Nothing listed = the game draws everything in code, as before. See ART.md for names, sizes and prompts.
import type { Ctx } from './util';

// World size each sprite is drawn at (the 960×540 scene), and where its anchor sits:
// 'bottom' = (x, y) is the middle of the bottom edge (things standing on the pavement), 'full' = whole scene.
export const SPRITES: Record<string, { w: number; h: number; anchor: 'bottom' | 'full' }> = {
  street: { w: 960, h: 540, anchor: 'full' },
  table: { w: 72, h: 40, anchor: 'bottom' },
  'stool-red': { w: 26, h: 18, anchor: 'bottom' },
  'stool-blue': { w: 26, h: 18, anchor: 'bottom' },
  'cat-lie': { w: 44, h: 26, anchor: 'bottom' },
  'cat-walk': { w: 44, h: 30, anchor: 'bottom' },
  'cat-sit': { w: 28, h: 36, anchor: 'bottom' },
  tree: { w: 150, h: 330, anchor: 'bottom' },
  altar: { w: 64, h: 110, anchor: 'bottom' },
  radio: { w: 34, h: 30, anchor: 'bottom' },
  news: { w: 80, h: 76, anchor: 'bottom' },
  board: { w: 50, h: 62, anchor: 'bottom' },
  teller: { w: 110, h: 80, anchor: 'bottom' },
  'vendor-kem': { w: 120, h: 90, anchor: 'bottom' },
  'vendor-bap': { w: 120, h: 90, anchor: 'bottom' },
  'vendor-banhmi': { w: 120, h: 90, anchor: 'bottom' },
  'vendor-che': { w: 120, h: 90, anchor: 'bottom' },
  'vendor-xoi': { w: 90, h: 90, anchor: 'bottom' },
  'vendor-banhtrang': { w: 120, h: 90, anchor: 'bottom' },
  'vendor-veso': { w: 70, h: 80, anchor: 'bottom' },
  'vendor-hoatet': { w: 130, h: 100, anchor: 'bottom' },
};
const imgs = new Map<string, HTMLImageElement>();

export async function loadArt() {
  if (import.meta.env.MODE === 'preview' || location.protocol === 'file:') return; // single-file preview has no art folder
  const base = `${import.meta.env.BASE_URL}art/`;
  let names: string[] = [];
  try {
    const r = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
    if (!r.ok) return;
    names = await r.json();
  } catch { return; } // offline preview / no art: keep the code drawings
  for (const n of names) {
    if (!(n in SPRITES)) continue;
    const im = new Image();
    im.onload = () => imgs.set(n, im);
    im.src = `${base}${n}.png`;
  }
}
export const hasArt = (name: string) => imgs.has(name);

// Draws the sprite if it was supplied; returns false so the caller can fall back to its code drawing.
export function art(ctx: Ctx, name: string, x = 0, y = 0, flip = false): boolean {
  const im = imgs.get(name); if (!im) return false;
  const s = SPRITES[name];
  if (s.anchor === 'full') { ctx.drawImage(im, 0, 0, s.w, s.h); return true; }
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -s.w / 2, -s.h, s.w, s.h);
  ctx.restore();
  return true;
}
