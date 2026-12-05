// The café's day: what happens at which hour (local time). Each slot nudges the street:
// which vendors pass by, how busy the road is, and a guitarist in the evening.
import type { VendorKind } from './draw/vendors';

export interface Slot { id: string; from: number; to: number; icon: string; name: string; desc: string; vendors?: VendorKind[]; traffic?: number }
export const DAY: Slot[] = [
  { id: 'sang', from: 6, to: 9, icon: '🌅', name: 'Cà phê sáng', desc: 'Xe bánh mì và xôi ghé thường hơn, người ta ghé làm ly cà phê trước giờ làm.', vendors: ['banhmi', 'xoi'], traffic: 1.4 },
  { id: 'trua', from: 11, to: 13, icon: '🍱', name: 'Nghỉ trưa', desc: 'Dân văn phòng ra ngồi, xe chè và bánh mì chạy ngang.', vendors: ['che', 'banhmi'] },
  { id: 'chieu', from: 15, to: 17, icon: '🌽', name: 'Xế chiều ăn vặt', desc: 'Bánh tráng nướng, bắp xào, kem thay nhau ghé.', vendors: ['banhtrang', 'bap', 'kem'] },
  { id: 'tantam', from: 17, to: 19, icon: '🛵', name: 'Giờ tan tầm', desc: 'Xe cộ đông gấp đôi, hoàng hôn đẹp nhất ngày.', traffic: 2.2 },
  { id: 'acoustic', from: 20, to: 22, icon: '🎸', name: 'Đêm nhạc acoustic', desc: 'Anh Tư ôm đàn ngồi góc quán. Bấm vào anh để nghe một đoạn anh tự sáng tác.' },
  { id: 'khuya', from: 22, to: 24, icon: '🌙', name: 'Quán khuya', desc: 'Đường vắng, đèn vàng, hợp ngồi tâm sự.', traffic: 0.4 },
];
// weekends, mid-morning: board games
export const WEEKEND: Slot = { id: 'co', from: 9, to: 11, icon: '♟️', name: 'Giải cờ cuối tuần', desc: 'Rủ bạn một bàn cờ tướng hay cờ vua, ai thắng cả quán vỗ tay.' };

export function slotsFor(d: Date): Slot[] {
  const wk = d.getDay() === 0 || d.getDay() === 6;
  return [...DAY, ...(wk ? [WEEKEND] : [])].sort((a, b) => a.from - b.from);
}
export function currentSlot(d: Date): Slot | null {
  const h = d.getHours() + d.getMinutes() / 60;
  return slotsFor(d).find((s) => h >= s.from && h < s.to) ?? null;
}
export function nextSlot(d: Date): Slot | null {
  const h = d.getHours() + d.getMinutes() / 60;
  return slotsFor(d).find((s) => s.from > h) ?? null;
}

// ---------- Anh Tư's guitar: a short plucked phrase on a Vietnamese-flavoured pentatonic scale, made up each time
let ac: AudioContext | null = null;
export function strum(seed = Math.random()) {
  try { ac ??= new AudioContext(); } catch { return; }
  void ac.resume();
  const scale = [196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3]; // G A C D E G A C
  let r = seed * 9301 + 49297;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  let t = ac.currentTime + 0.05, idx = Math.floor(rnd() * 4) + 2;
  for (let i = 0; i < 14; i++) {
    idx = Math.max(0, Math.min(scale.length - 1, idx + Math.round((rnd() - 0.5) * 3)));
    pluck(ac, scale[idx], t, i === 13 ? 1.6 : 0.7);
    if (i % 4 === 0) pluck(ac, scale[0] / 2, t, 1.2, 0.25); // a soft bass note
    t += [0.28, 0.28, 0.42, 0.14][i % 4];
  }
}
// Karplus-Strong string: a burst of noise through a short delay line that slowly dies away
function pluck(ac: AudioContext, f: number, at: number, dur: number, vol = 0.32) {
  const sr = ac.sampleRate, n = Math.round(sr / f), len = Math.round(sr * dur);
  const buf = ac.createBuffer(1, len, sr), out = buf.getChannelData(0), ring = new Float32Array(n);
  for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
  for (let i = 0, p = 0; i < len; i++) {
    const nx = (p + 1) % n; const v = 0.497 * (ring[p] + ring[nx]);
    out[i] = ring[p]; ring[p] = v; p = nx;
  }
  const src = ac.createBufferSource(); src.buffer = buf;
  const g = ac.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(g).connect(ac.destination); src.start(at);
}
