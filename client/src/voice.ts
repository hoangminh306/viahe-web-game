// Push-to-talk: record while the button is held, transcribe with the browser's speech recognition (vi-VN).
import { VOICE_MAX_MS, VOICE_AUDIO_MAX, normAudio } from '../../shared/protocol';

type Rec = { start(): void; stop(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const SR = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;
export const canTranscribe = !!SR;

export interface Clip { audio: string; text: string; ms: number }

export class PushToTalk {
  private rec: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private sr: Rec | null = null;
  private text = '';
  private srDone: Promise<void> = Promise.resolve();
  private startedAt = 0;
  private cap = 0;
  onAutoStop: (() => void) | null = null;
  tooBig = false;
  get recording() { return !!this.rec; }

  async start(): Promise<boolean> {
    if (this.rec) return true;
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); } catch { return false; }
    const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) ?? '';
    this.chunks = [];
    this.rec = new MediaRecorder(this.stream, type ? { mimeType: type, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 });
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start(250);
    this.startedAt = performance.now();
    this.cap = window.setTimeout(() => this.onAutoStop?.(), VOICE_MAX_MS);
    this.text = '';
    if (SR) {
      const sr = new SR();
      sr.lang = 'vi-VN'; sr.continuous = true; sr.interimResults = false;
      sr.onresult = (e) => { this.text = Array.from(e.results).filter((r) => r.isFinal).map((r) => r[0].transcript).join(' ').trim(); };
      this.srDone = new Promise((res) => { sr.onend = () => res(); sr.onerror = () => res(); });
      try { sr.start(); this.sr = sr; } catch { this.sr = null; }
    }
    return true;
  }

  // Resolves null when the clip was too short or could not be encoded.
  async stop(): Promise<Clip | null> {
    const rec = this.rec;
    if (!rec) return null;
    clearTimeout(this.cap);
    this.rec = null;
    const ms = Math.round(performance.now() - this.startedAt);
    const stopped = new Promise<void>((res) => { rec.onstop = () => res(); });
    rec.stop();
    this.sr?.stop();
    await stopped;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    await Promise.race([this.srDone, new Promise((r) => setTimeout(r, 1500))]);
    this.sr = null;
    this.tooBig = false;
    if (ms < 400) return null;
    const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
    const audio = normAudio(await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(blob); }));
    if (audio.length > VOICE_AUDIO_MAX) { this.tooBig = true; return null; }
    return { audio, text: this.text, ms: Math.min(ms, VOICE_MAX_MS) };
  }
}

// Browsers only let a page make sound after the person has touched it, so one AudioContext is
// unlocked on the first tap/click/key and reused for every clip.
let ac: AudioContext | null = null;
let pending: string | null = null;
function unlock() {
  try {
    ac ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ac.state === 'suspended') void ac.resume();
    // iOS needs a sound started inside the gesture: play one silent sample.
    const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0);
  } catch { /* no Web Audio */ }
  if (pending) { const p = pending; pending = null; void play(p); }
}
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
export const audioReady = () => !!ac && ac.state === 'running';

// Resolves false when the sound could not start yet (the clip then plays on the next tap).
export async function play(audio: string): Promise<boolean> {
  if (ac && ac.state === 'running') {
    try {
      const buf = await (await fetch(audio)).arrayBuffer();
      const decoded = await ac.decodeAudioData(buf);
      const src = ac.createBufferSource(); src.buffer = decoded; src.connect(ac.destination); src.start();
      return true;
    } catch { /* fall back to an <audio> element below (e.g. a format Web Audio can't decode) */ }
  }
  try { await new Audio(audio).play(); return true; } catch { pending = audio; return false; }
}
