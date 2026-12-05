// Group photo at a table: camera selfie → background removed on the device → composed into a VIAHE polaroid.
import { PHOTO_IMG_MAX, type Photo } from '../../../shared/protocol';
import { MENU } from '../config';
import { drawPerson, drawCup } from '../draw/people';
import { FONT } from '../draw/util';

const $ = (id: string) => document.getElementById(id)!;

// ---------- capture
interface Seg { send(i: { image: HTMLCanvasElement }): Promise<void>; onResults(cb: (r: { segmentationMask: CanvasImageSource }) => void): void; setOptions(o: object): void }
let segPromise: Promise<Seg | null> | null = null;
// Start downloading the background-removal model early (it is several MB) so the photo isn't late.
export const preloadSegmenter = () => { void loadSegmenter(); };
function loadSegmenter(): Promise<Seg | null> {
  if (segPromise) return segPromise;
  segPromise = new Promise((resolve) => {
    const w = window as unknown as { SelfieSegmentation?: new (o: object) => Seg };
    const make = () => {
      try {
        const s = new w.SelfieSegmentation!({ locateFile: (f: string) => `${import.meta.env.BASE_URL}mediapipe/${f}` });
        s.setOptions({ modelSelection: 0, selfieMode: false });
        resolve(s);
      } catch { resolve(null); }
    };
    if (w.SelfieSegmentation) return make();
    const tag = document.createElement('script');
    tag.src = `${import.meta.env.BASE_URL}mediapipe/selfie_segmentation.js`;
    tag.onload = make; tag.onerror = () => resolve(null);
    document.head.appendChild(tag);
  });
  return segPromise;
}

async function cutOut(raw: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const frame = brighten(raw); // dim rooms at night: lift exposure first, the model and the photo both look better
  const out = document.createElement('canvas');
  out.width = frame.width; out.height = frame.height;
  const o = out.getContext('2d')!;
  const seg = await Promise.race([loadSegmenter(), new Promise<null>((r) => setTimeout(() => r(null), 20000))]);
  let masked = false;
  if (seg) {
    try {
      const mask = await new Promise<CanvasImageSource>((resolve, reject) => {
        seg.onResults((r) => resolve(r.segmentationMask));
        seg.send({ image: frame }).catch(reject);
        setTimeout(() => reject(new Error('timeout')), 6000);
      });
      const hard = hardMask(mask, out.width, out.height);
      if (hard) {
        // soften the edge a little so hair doesn't look cut with scissors
        o.filter = 'blur(1.5px)'; o.drawImage(hard, 0, 0); o.filter = 'none';
        o.globalCompositeOperation = 'source-in';
        o.drawImage(frame, 0, 0);
        o.globalCompositeOperation = 'source-over';
        masked = coverage(out) > 0.05; // nobody found (no face in view): use the oval instead
      }
      if (!masked) o.clearRect(0, 0, out.width, out.height);
    } catch { /* fall back below */ }
  }
  if (!masked) {
    // No segmentation available: keep a soft oval around the face.
    o.globalCompositeOperation = 'source-over';
    o.beginPath(); o.ellipse(out.width / 2, out.height * 0.55, out.width * 0.33, out.height * 0.47, 0, 0, Math.PI * 2); o.clip();
    o.drawImage(frame, 0, 0);
  }
  return trimAndShrink(out);
}

// The model gives a soft confidence per pixel; low-confidence pixels made a grey haze around people.
// Turn it into a clean mask: below 0.45 → gone, above 0.7 → solid, smooth in between; keep only the biggest blob.
export function hardMask(mask: CanvasImageSource, w: number, h: number): HTMLCanvasElement | null {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(mask, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  // some builds store confidence in alpha, others in the red channel with alpha = 255
  let opaque = true; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] < 250) { opaque = false; break; }
  const conf = new Float32Array(w * h);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const v = (opaque ? d[i] : d[i + 3]) / 255;
    const t = Math.min(1, Math.max(0, (v - 0.45) / 0.25));
    conf[j] = t * t * (3 - 2 * t);
  }
  // biggest connected region (on a coarse grid) so stray background bits drop out
  const S = 4, gw = Math.ceil(w / S), gh = Math.ceil(h / S), lab = new Int32Array(gw * gh).fill(-1);
  const on = (gx: number, gy: number) => conf[Math.min(h - 1, gy * S) * w + Math.min(w - 1, gx * S)] > 0.5;
  let best = -1, bestN = 0, id = 0; const sizes: number[] = [];
  for (let k = 0; k < gw * gh; k++) {
    if (lab[k] !== -1 || !on(k % gw, (k / gw) | 0)) continue;
    let n = 0; const st = [k]; lab[k] = id;
    while (st.length) {
      const q = st.pop()!; n++;
      const x = q % gw, y = (q / gw) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const nk = ny * gw + nx; if (lab[nk] !== -1 || !on(nx, ny)) continue;
        lab[nk] = id; st.push(nk);
      }
    }
    sizes.push(n); if (n > bestN) { bestN = n; best = id; }
    id++;
  }
  if (best < 0) return null;
  // keep friends sharing one camera too: any region at least a third of the biggest
  const big = sizes.map((n) => n >= bestN / 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const j = y * w + x, gx = (x / S) | 0, gy = (y / S) | 0;
    // keep pixels in the main blob or right next to it (edges)
    const L = lab[gy * gw + gx]; let keep = L >= 0 && big[L];
    if (!keep) for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = gx + ox, ny = gy + oy; if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && lab[ny * gw + nx] >= 0 && big[lab[ny * gw + nx]]) { keep = true; break; } }
    const a = keep ? Math.round(conf[j] * 255) : 0;
    d[j * 4] = d[j * 4 + 1] = d[j * 4 + 2] = 255; d[j * 4 + 3] = a;
  }
  g.putImageData(im, 0, 0);
  return c;
}

// Lift a dark frame towards a normal exposure (gain capped so noise doesn't explode).
function brighten(src: HTMLCanvasElement): HTMLCanvasElement {
  const t = document.createElement('canvas'); t.width = 48; t.height = 36;
  const g = t.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0, 48, 36);
  const d = g.getImageData(0, 0, 48, 36).data;
  let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const mean = sum / (d.length / 4);
  if (mean > 105) return src;
  const gain = Math.min(2.4, 120 / Math.max(20, mean));
  const out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
  const o = out.getContext('2d')!;
  o.filter = `brightness(${gain.toFixed(2)}) contrast(1.08) saturate(1.1)`;
  o.drawImage(src, 0, 0); o.filter = 'none';
  return out;
}

function coverage(c: HTMLCanvasElement) {
  const t = document.createElement('canvas'); t.width = 64; t.height = 48;
  const g = t.getContext('2d')!; g.drawImage(c, 0, 0, 64, 48);
  const d = g.getImageData(0, 0, 64, 48).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++;
  return n / (64 * 48);
}

// Crop to the visible pixels and scale so the person is ~240px tall; encode small enough to send.
function trimAndShrink(c: HTMLCanvasElement): HTMLCanvasElement {
  const s = 4, sw = Math.floor(c.width / s), sh = Math.floor(c.height / s);
  const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
  const t = tmp.getContext('2d')!; t.drawImage(c, 0, 0, sw, sh);
  const d = t.getImageData(0, 0, sw, sh).data;
  let x0 = sw, y0 = sh, x1 = 0, y1 = 0;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (d[(y * sw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = sw - 1; y1 = sh - 1; }
  const bx = x0 * s, by = y0 * s, bw = (x1 - x0 + 1) * s, bh = (y1 - y0 + 1) * s;
  const k = Math.min(1, 240 / bh);
  const r = document.createElement('canvas'); r.width = Math.round(bw * k); r.height = Math.round(bh * k);
  r.getContext('2d')!.drawImage(c, bx, by, bw, bh, 0, 0, r.width, r.height);
  return r;
}

// WebP keeps transparency and is small; Safari can't encode WebP and gives PNG, so shrink until it fits.
function encode(c: HTMLCanvasElement): string | null {
  let cur = c;
  for (let round = 0; round < 6; round++) {
    const url = encodeOnce(cur);
    if (url) return url;
    const s = document.createElement('canvas'); s.width = Math.round(cur.width * 0.8); s.height = Math.round(cur.height * 0.8);
    s.getContext('2d')!.drawImage(cur, 0, 0, s.width, s.height);
    cur = s;
  }
  return null;
}
function encodeOnce(c: HTMLCanvasElement): string | null {
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    const url = c.toDataURL('image/webp', q);
    if (url.startsWith('data:image/webp') && url.length <= PHOTO_IMG_MAX) return url;
  }
  const png = c.toDataURL('image/png');
  return png.length <= PHOTO_IMG_MAX ? png : null;
}

// Opens the camera panel, counts down, snaps and cuts out the selfie. Resolves null without a camera.
export async function snapSelfie(countdownMs: number, useCamera = true): Promise<string | null> {
  const ov = $('photoov'), video = $('pvideo') as HTMLVideoElement, num = $('pnum'), msg = $('pmsg');
  ov.classList.add('on'); ov.classList.remove('flash');
  msg.textContent = 'Đang mở camera… cười lên nào!';
  let stream: MediaStream | null = null;
  try {
    if (!useCamera) throw new Error('camera declined');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false });
    video.srcObject = stream; await video.play();
    video.hidden = false;
  } catch {
    video.hidden = true;
    msg.textContent = 'Không mở được camera, ảnh sẽ dùng nhân vật của bạn.';
  }
  for (let i = 3; i >= 1; i--) {
    num.textContent = String(i); num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
    await new Promise((r) => setTimeout(r, countdownMs / 3));
  }
  num.textContent = ''; ov.classList.add('flash');
  let img: string | null = null;
  if (stream && video.videoWidth) {
    const f = document.createElement('canvas'); f.width = video.videoWidth; f.height = video.videoHeight;
    const g = f.getContext('2d')!; g.translate(f.width, 0); g.scale(-1, 1); g.drawImage(video, 0, 0); // mirror like a selfie
    stream.getTracks().forEach((tr) => tr.stop());
    msg.textContent = 'Đang tách nền…';
    try { img = encode(await cutOut(f)); } catch { img = null; }
  }
  stream?.getTracks().forEach((tr) => tr.stop());
  video.srcObject = null;
  ov.classList.remove('on');
  return img;
}

// ---------- compose
const loadImg = (src: string) => new Promise<HTMLImageElement | null>((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

export interface PhotoContext { backdrop: HTMLCanvasElement; city: string; weather: string }

// A 760×900 polaroid: café backdrop, everyone behind the table, each one's own drink in front.
export async function renderPhoto(photo: Photo, pc: PhotoContext): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas'); c.width = 760; c.height = 900;
  const x = c.getContext('2d')!;
  x.fillStyle = '#FFFDF7'; x.fillRect(0, 0, 760, 900);
  const PX = 30, PY = 30, PW = 700, PH = 700;
  x.save(); x.beginPath(); x.rect(PX, PY, PW, PH); x.clip();
  // backdrop: the VIAHE shopfront cropped from the live scene (960×540 world canvas)
  x.drawImage(pc.backdrop, 330, 20, 480, 480, PX, PY, PW, PH);
  x.fillStyle = 'rgba(255,220,170,.10)'; x.fillRect(PX, PY, PW, PH);
  const parts = photo.parts.slice(0, 6);
  const n = parts.length, tableY = PY + PH - 170;
  const slot = PW / n;
  const imgs = await Promise.all(parts.map((p) => (p.img ? loadImg(p.img) : Promise.resolve(null))));
  parts.forEach((p, i) => {
    const cx = PX + slot * (i + 0.5);
    const im = imgs[i];
    if (im) {
      const h = Math.min(360, slot * 1.6), w = (im.width / im.height) * h;
      x.drawImage(im, cx - w / 2, tableY + 60 - h, w, h);
    } else {
      x.save(); x.translate(cx, tableY + 40); x.scale(3.4, 3.4);
      drawPerson(x, { x: 0, y: 0, shirt: p.c, sitting: true }, 0);
      x.restore();
    }
  });
  // the plastic table across the front
  x.fillStyle = '#E8DCC4'; x.fillRect(PX - 10, tableY + 40, PW + 20, 34);
  x.fillStyle = '#C46A2B'; x.fillRect(PX - 10, tableY + 70, PW + 20, 8);
  x.fillStyle = '#5A4634'; x.fillRect(PX + 60, tableY + 78, 14, 100); x.fillRect(PX + PW - 74, tableY + 78, 14, 100);
  parts.forEach((p, i) => {
    const cx = PX + slot * (i + 0.5);
    x.save(); x.translate(cx, tableY + 46); x.scale(3, 3);
    drawCup(x, 0, 0, p.dr !== null && MENU[p.dr] ? MENU[p.dr].color : '#D9B26A');
    x.restore();
  });
  x.restore();
  // caption
  const d = new Date(photo.at);
  x.fillStyle = '#C46A2B'; x.font = `700 44px ${FONT}`; x.textAlign = 'left'; x.fillText('viahe', PX, 800);
  x.fillStyle = '#17140F'; x.font = `600 20px ${FONT}`;
  x.fillText(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} · ${pc.city} · ${pc.weather}`, PX + 150, 790);
  x.font = `500 18px ${FONT}`; x.fillStyle = '#5A4634';
  const names = parts.map((p) => p.n).join(', ');
  x.fillText(names.length > 60 ? names.slice(0, 57) + '…' : names, PX + 150, 820);
  x.font = `500 14px ${FONT}`; x.fillStyle = '#9A8E7A'; x.fillText('Ảnh chỉ hiện trong phòng của bạn', PX + 150, 850);
  return c;
}
