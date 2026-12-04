// Push-to-talk: record while the button is held, transcribe with the browser's speech recognition (vi-VN).
import { VOICE_MAX_MS, VOICE_AUDIO_MAX } from '../../shared/protocol';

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
  get recording() { return !!this.rec; }

  async start(): Promise<boolean> {
    if (this.rec) return true;
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { return false; }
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
    if (ms < 400) return null;
    const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
    const audio = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(blob); });
    if (audio.length > VOICE_AUDIO_MAX) return null;
    return { audio, text: this.text, ms: Math.min(ms, VOICE_MAX_MS) };
  }
}

export function play(audio: string) {
  try { const a = new Audio(audio); a.play().catch(() => { /* autoplay blocked until the page is clicked */ }); } catch { /* ignore */ }
}
