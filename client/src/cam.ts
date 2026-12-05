// Camera bubbles: anyone in the room can turn their camera on; it shows as a round video above their head.
// Peer-to-peer WebRTC, one one-way connection per (sender → viewer); our server only relays the signalling.
// No TURN server: on some mobile networks a connection may fail, and that person then just shows no bubble.
type Sig = { k: 'offer' | 'answer' | 'ice'; d: 'out' | 'in'; sdp?: RTCSessionDescriptionInit; cand?: RTCIceCandidateInit };
const ICE: RTCConfiguration = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };

export class Cams {
  private local: MediaStream | null = null;
  private out = new Map<string, RTCPeerConnection>(); // my camera → viewer
  private inc = new Map<string, RTCPeerConnection>(); // their camera → me
  readonly videos = new Map<string, HTMLVideoElement>(); // 'me' and peer ids
  constructor(private send: (to: string, data: Sig) => void, private flag: (on: boolean) => void) {}
  get on() { return !!this.local; }

  async start(peers: string[]): Promise<boolean> {
    if (this.local) return true;
    try {
      this.local = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 192 }, height: { ideal: 192 }, frameRate: { ideal: 15, max: 20 }, facingMode: 'user' }, audio: false });
    } catch { return false; }
    this.videos.set('me', this.videoFor(this.local, true));
    this.flag(true);
    for (const id of peers) void this.offer(id);
    return true;
  }
  stop() {
    this.local?.getTracks().forEach((t) => t.stop()); this.local = null;
    for (const pc of this.out.values()) pc.close();
    this.out.clear(); this.drop('me'); this.flag(false);
  }
  // keep connections in line with who is in the room (new people get my camera, gone people are closed)
  sync(peers: string[]) {
    const set = new Set(peers);
    if (this.local) for (const id of peers) if (!this.out.has(id)) void this.offer(id);
    for (const [id, pc] of this.out) if (!set.has(id)) { pc.close(); this.out.delete(id); }
    for (const [id, pc] of this.inc) if (!set.has(id)) { pc.close(); this.inc.delete(id); this.drop(id); }
  }
  // the peer turned their camera off
  gone(id: string) { const pc = this.inc.get(id); if (pc) { pc.close(); this.inc.delete(id); } this.drop(id); }

  private videoFor(stream: MediaStream, mirror = false) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = stream;
    if (mirror) v.dataset.mirror = '1';
    void v.play().catch(() => {});
    return v;
  }
  private drop(id: string) { const v = this.videos.get(id); if (v) { v.srcObject = null; this.videos.delete(id); } }

  private async offer(id: string) {
    if (!this.local) return;
    this.out.get(id)?.close();
    const pc = new RTCPeerConnection(ICE); this.out.set(id, pc);
    for (const tr of this.local.getTracks()) pc.addTrack(tr, this.local);
    pc.onicecandidate = (e) => { if (e.candidate) this.send(id, { k: 'ice', d: 'out', cand: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { pc.close(); if (this.out.get(id) === pc) this.out.delete(id); } };
    const o = await pc.createOffer(); await pc.setLocalDescription(o);
    this.send(id, { k: 'offer', d: 'out', sdp: pc.localDescription!.toJSON() });
  }
  async signal(from: string, raw: unknown) {
    const m = raw as Sig; if (!m || typeof m !== 'object') return;
    try {
      if (m.k === 'offer' && m.sdp) {
        this.inc.get(from)?.close();
        const pc = new RTCPeerConnection(ICE); this.inc.set(from, pc);
        pc.onicecandidate = (e) => { if (e.candidate) this.send(from, { k: 'ice', d: 'in', cand: e.candidate.toJSON() }); };
        pc.ontrack = (e) => { this.videos.set(from, this.videoFor(e.streams[0] ?? new MediaStream([e.track]))); };
        await pc.setRemoteDescription(m.sdp);
        const a = await pc.createAnswer(); await pc.setLocalDescription(a);
        this.send(from, { k: 'answer', d: 'in', sdp: pc.localDescription!.toJSON() });
      } else if (m.k === 'answer' && m.sdp) {
        await this.out.get(from)?.setRemoteDescription(m.sdp);
      } else if (m.k === 'ice' && m.cand) {
        // their "out" connection pairs with my "in" one, and the other way round
        const pc = m.d === 'out' ? this.inc.get(from) : this.out.get(from);
        await pc?.addIceCandidate(m.cand);
      }
    } catch { /* a stale or broken negotiation: the next sync starts over */ }
  }
}

// A round video bubble above someone's head.
export function drawCamBubble(ctx: CanvasRenderingContext2D, v: HTMLVideoElement, x: number, y: number, r = 22) {
  if (v.readyState < 2) return;
  const vw = v.videoWidth || 1, vh = v.videoHeight || 1, s = Math.min(vw, vh);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + r + 3, r * 0.7, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath(); ctx.save(); ctx.clip();
  ctx.translate(x, y); if (v.dataset.mirror) ctx.scale(-1, 1);
  ctx.drawImage(v, (vw - s) / 2, (vh - s) / 2, s, s, -r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = '#FFFDF7'; ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = '#3A2A22'; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, Math.PI * 2); ctx.stroke();
  // tail pointing to the head
  ctx.fillStyle = '#FFFDF7'; ctx.beginPath(); ctx.moveTo(x - 5, y + r - 1); ctx.lineTo(x, y + r + 7); ctx.lineTo(x + 5, y + r - 1); ctx.fill();
  ctx.restore();
}
