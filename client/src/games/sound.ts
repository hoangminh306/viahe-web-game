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
export function say(text: string) {
  if (!('speechSynthesis' in window) || !viVoice) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\(\d+\)/g, ''));
  u.voice = viVoice; u.lang = viVoice.lang; u.rate = 1.08; u.pitch = 1.25; u.volume = 1;
  speechSynthesis.speak(u);
  return true;
}
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
