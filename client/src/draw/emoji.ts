// Animated emoji reactions that float up from a character.
import type { EmojiKey } from '../../../shared/protocol';

export const EMOJI: Record<EmojiKey, { g: string; label: string }> = {
  heart: { g: '❤️', label: 'Thương' }, haha: { g: '😂', label: 'Haha' }, wow: { g: '😮', label: 'Wow' },
  sad: { g: '😢', label: 'Buồn' }, angry: { g: '😡', label: 'Giận' }, like: { g: '👍', label: 'Like' },
  party: { g: '🎉', label: 'Ăn mừng' }, fire: { g: '🔥', label: 'Cháy' }, coffee: { g: '☕', label: 'Cà phê' }, clap: { g: '👏', label: 'Vỗ tay' },
};
export const isEmoji = (k: string): k is EmojiKey => k in EMOJI;
export const EMOJI_MS = 2400;

// x, y: the top of the head. age: ms since sent.
export function drawEmoji(ctx: CanvasRenderingContext2D, k: EmojiKey, x: number, y: number, age: number) {
  if (age < 0 || age > EMOJI_MS) return;
  const t = age / EMOJI_MS;
  const fade = t > 0.75 ? (1 - t) / 0.25 : 1;
  const pop = age < 220 ? 0.3 + (age / 220) * 1.0 : age < 380 ? 1.3 - ((age - 220) / 160) * 0.3 : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const g = EMOJI[k].g;
  const one = (dx: number, dy: number, size: number, rot = 0) => {
    ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(rot);
    ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.fillText(g, 0, 0); ctx.restore();
  };
  const rise = -t * 46;
  switch (k) {
    case 'heart': // a little fountain of hearts
      for (let i = 0; i < 5; i++) { const d = Math.max(0, t - i * 0.08); one(Math.sin(i * 2.1 + d * 6) * 18, -d * 70, (14 + (i % 2) * 6) * pop); }
      break;
    case 'haha': one(Math.sin(age / 35) * 4, rise, 30 * pop, Math.sin(age / 60) * 0.25); break; // shaking with laughter
    case 'wow': one(0, rise, 30 * pop * (1 + 0.1 * Math.sin(age / 90))); break;
    case 'sad': one(0, rise * 0.4, 28 * pop); ctx.fillStyle = '#7FB8E8'; ctx.beginPath(); ctx.ellipse(x + 10, y - 4 + (age % 700) / 20, 2.5, 4, 0, 0, Math.PI * 2); ctx.fill(); break; // falling tear
    case 'angry': one(Math.sin(age / 25) * 3, rise * 0.5, 30 * pop); for (let i = 0; i < 3; i++) one(-14 + i * 14, -26 + rise * 0.5 - ((age / 8 + i * 20) % 30), 10, 0); break;
    case 'like': one(0, rise, 30 * pop, -0.4 + Math.min(0.4, age / 500)); break; // thumbs swing up
    case 'party': one(0, rise, 30 * pop, Math.sin(age / 120) * 0.3); break;
    case 'fire': one(0, rise, 28 * pop * (1 + 0.12 * Math.sin(age / 50))); break; // flicker
    case 'coffee': one(0, rise, 28 * pop); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(x - 4 + i * 8, y + rise - 16); ctx.quadraticCurveTo(x + 2 + i * 8 + Math.sin(age / 150 + i) * 5, y + rise - 26, x - 2 + i * 8, y + rise - 36); ctx.stroke(); } break;
    case 'clap': one(0, rise, 28 * pop * (age % 300 < 150 ? 1.12 : 0.95)); break;
  }
  ctx.restore();
}

// A pulsing mic over someone who is talking (recording, or their clip is playing).
export function drawTalking(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const k = ((t * 1.6 + i * 0.5) % 1);
    ctx.strokeStyle = `rgba(196,106,43,${1 - k})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 10 + k * 14, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#C46A2B'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.roundRect(x - 3, y - 6, 6, 9, 3); ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y + 1, 5, 0.1, Math.PI - 0.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 8); ctx.stroke();
  ctx.restore();
}
