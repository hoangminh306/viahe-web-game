export type Ctx = CanvasRenderingContext2D;

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

export function shadow(ctx: Ctx, x: number, y: number, rx: number, ry = 4) {
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
}

// Breaks text into at most maxLines lines that fit maxWidth (current ctx.font).
export function wrap(ctx: Ctx, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const s = line ? `${line} ${w}` : w;
    if (ctx.measureText(s).width > maxWidth && line) { lines.push(line); line = w; } else line = s;
  }
  lines.push(line);
  return lines.slice(0, maxLines);
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const FONT = 'Quicksand, system-ui, sans-serif';
