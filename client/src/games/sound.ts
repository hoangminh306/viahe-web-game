// Little sounds for table games: a drum hit and a bell (made with WebAudio), and a Vietnamese voice
// through the browser's speech synthesis when the device has one.
let ac: AudioContext | null = null;
const ctx = () => { try { ac ??= new AudioContext(); void ac.resume(); return ac; } catch { return null; } };
export function drum(at = 0) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.4);
}
export function bell(at = 0, f = 1320) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at;
  for (const [mul, vol] of [[1, 0.22], [2.76, 0.08], [5.4, 0.04]] as const) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f * mul; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1.2);
  }
}
let viVoice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  viVoice = vs.find((v) => /^vi/i.test(v.lang) && /female|nữ|linh|an|hoaimy/i.test(v.name)) ?? vs.find((v) => /^vi/i.test(v.lang)) ?? null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
export const hasViVoice = () => { pickVoice(); return !!viVoice; };
export function say(text: string, o: { pitch?: number; rate?: number } = {}) {
  if (!('speechSynthesis' in window) || !viVoice) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\(\d+\)/g, ''));
  u.voice = viVoice; u.lang = viVoice.lang; u.rate = o.rate ?? 1.08; u.pitch = o.pitch ?? 1.25; u.volume = 1;
  speechSynthesis.speak(u);
  return true;
}
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); stopBeat(); };
// iOS only lets a page speak after it has spoken once inside a tap
export function unlockVoice() {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); ctx();
}
// A sung call: each phrase is its own utterance with its own pitch and speed, queued back to back,
// so the voice goes up and down like a lô tô singer instead of reading in one flat tone.
export interface Phrase { t: string; pitch: number; rate: number }
export function sing(parts: Phrase[], onEnd?: () => void) {
  if (!('speechSynthesis' in window) || !viVoice || !parts.length) return false;
  speechSynthesis.cancel();
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p.t);
    u.voice = viVoice; u.lang = viVoice!.lang; u.pitch = p.pitch; u.rate = p.rate; u.volume = 1;
    if (i === parts.length - 1 && onEnd) u.onend = onEnd;
    speechSynthesis.speak(u);
  });
  return true;
}
// cymbal: a short burst of filtered noise
export function xeng(at = 0, vol = 0.18) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at, len = 0.25;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 5000; g.gain.value = vol;
  src.connect(hp).connect(g).connect(a.destination); src.start(t);
}
function drumV(at: number, vol: number) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.2);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.35);
}
// the band behind the singer: "tùng · tùng · xèng" looping softly while she sings
let beatTimer = 0;
export function startBeat(bpm = 118) {
  stopBeat();
  const beat = 60 / bpm; let step = 0;
  const bar = () => {
    // schedule one bar ahead: tùng (1), tùng (2), xèng (3), tùng tùng (4 and its off-beat)
    drumV(0, 0.32); drumV(beat, 0.24); xeng(beat * 2, 0.14); drumV(beat * 3, 0.24); drumV(beat * 3.5, 0.18);
    if (step++ % 2 === 1) xeng(beat * 3.5, 0.08);
  };
  bar(); beatTimer = window.setInterval(bar, beat * 4 * 1000);
}
export function stopBeat() { if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; } }
