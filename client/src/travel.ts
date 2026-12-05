// Getting to the café: xe ôm công nghệ (a "xe xanh" driver drops you at the curb), your own motorbike
// (parked at the curb afterwards), or walking in along the sidewalk.
import type { ArrivalKind } from '../../shared/protocol';
import { W } from './config';
import { type Ctx, circle, rr, shadow } from './draw/util';
import { drawPerson , type Face } from './draw/people';

export interface Arrival {
  kind: ArrivalKind;
  t0: number;
  to: { x: number; y: number }; // where the person ends up standing
  bx: number; by: number; // the bike while riding
  done: boolean;
  leftAt: number; // when the xe ôm driver drove off
}
export interface Parked { x: number; y: number; color: string }

const ROAD_Y = 486, CURB_Y = 440, RIDE_V = 190, WALK_V = 95;

export function startArrival(kind: ArrivalKind, to: { x: number; y: number }, now: number): Arrival {
  const fromRight = kind === 'arr_xeom';
  return { kind, t0: now, to, bx: kind === 'arr_dibo' ? -30 : fromRight ? W + 60 : -60, by: kind === 'arr_dibo' ? 430 : ROAD_Y, done: false, leftAt: 0 };
}

// Moves the person; returns their current spot and whether they're on the bike.
export function stepArrival(a: Arrival, dt: number, now: number, park: (p: Parked) => void, color: string): { x: number; y: number; riding: boolean } {
  if (a.kind === 'arr_dibo') {
    const dx = a.to.x - a.bx, dy = a.to.y - a.by, d = Math.hypot(dx, dy);
    if (d < 3) { a.done = true; return { x: a.to.x, y: a.to.y, riding: false }; }
    const s = Math.min(d, WALK_V * dt); a.bx += (dx / d) * s; a.by += (dy / d) * s;
    return { x: a.bx, y: a.by, riding: false };
  }
  const stopX = a.to.x + (a.kind === 'arr_xeom' ? 10 : -10);
  if (!a.leftAt && Math.abs(a.bx - stopX) > 2) { // riding in
    const dir = Math.sign(stopX - a.bx);
    a.bx += dir * Math.min(Math.abs(stopX - a.bx), Math.max(40, Math.min(RIDE_V, Math.abs(stopX - a.bx) * 2)) * dt);
    return { x: a.bx, y: a.by - 18, riding: true };
  }
  if (!a.leftAt) {
    a.leftAt = now;
    if (a.kind === 'arr_xemay') park({ x: a.bx, y: CURB_Y + 4, color });
  }
  // hop off and walk up onto the sidewalk
  const t = (now - a.leftAt) / 1000;
  const k = Math.min(1, t / 1.1);
  const x = a.bx + (a.to.x - a.bx) * k, y = (a.by - 18) + (a.to.y - (a.by - 18)) * k;
  if (a.kind === 'arr_xeom') a.bx -= 160 * dt * (t > 0.8 ? 1 : 0); // the driver heads off
  if (k >= 1 && (a.kind !== 'arr_xeom' || a.bx < -80)) a.done = true;
  return { x, y, riding: false };
}

export function drawBikeWithRider(ctx: Ctx, x: number, y: number, dir: 1 | -1, body: string, t: number) {
  shadow(ctx, x, y + 8, 30, 5);
  ctx.fillStyle = '#151515'; circle(ctx, x - 18, y, 8); ctx.fill(); circle(ctx, x + 18, y, 8); ctx.fill();
  ctx.fillStyle = body; rr(ctx, x - 22, y - 18, 44, 13, 6); ctx.fill();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 16 * dir, y - 12); ctx.lineTo(x + 22 * dir, y - 30); ctx.stroke();
  void t;
}

// Draws the xe ôm (green-jacket driver) or the person's own bike while they ride in.
export function drawArrival(ctx: Ctx, a: Arrival, shirt: string, t: number, riderOn: boolean, face?: Face | null) {
  if (a.kind === 'arr_dibo') return;
  const dir: 1 | -1 = a.kind === 'arr_xeom' ? -1 : 1;
  const driver = a.kind === 'arr_xeom';
  if (!driver && !riderOn) return; // own bike: parked bike is drawn by the street
  drawBikeWithRider(ctx, a.bx, a.by, dir, driver ? '#2E8B57' : shirt, t);
  if (driver) drawPerson(ctx, { x: a.bx + 8 * dir, y: a.by - 8, shirt: '#2E8B57', sitting: true, hat: 'cap' }, t);
  if (riderOn) drawPerson(ctx, { x: a.bx - (driver ? 10 : -2) * dir, y: a.by - 8, shirt, sitting: true, face }, t);
  // helmet on the rider
  if (riderOn) { ctx.fillStyle = '#F2C230'; ctx.beginPath(); ctx.arc(a.bx - (driver ? 10 : -2) * dir, a.by - 66, 16, Math.PI, 0); ctx.fill(); }
}

export function drawParked(ctx: Ctx, p: Parked) {
  drawBikeWithRider(ctx, p.x, p.y - 6, 1, p.color, 0);
}
