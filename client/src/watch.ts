// "Hàng ghế xem chung": one YouTube screen per room. Anyone pastes a link; play, pause and jumps are
// shared through the server (position + server time), so everyone watches the same moment.
import type { YtState, YtReq } from '../../shared/protocol';
import { EMOJI, isEmoji } from './draw/emoji';

interface YTPlayer {
  loadVideoById(id: string, start?: number): void; cueVideoById(id: string, start?: number): void;
  playVideo(): void; pauseVideo(): void; stopVideo(): void; seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number; getPlayerState(): number; mute(): void; unMute(): void; isMuted(): boolean;
  getVideoData?(): { title?: string }; destroy(): void;
}
declare global { interface Window { YT?: { Player: new (el: HTMLElement, o: unknown) => YTPlayer }; onYouTubeIframeAPIReady?: () => void } }

export interface WatchNet { online(): boolean; send(op: 'load' | 'play' | 'pause' | 'seek' | 'stop' | 'ended', id?: string, pos?: number): void; queue(op: 'add' | 'vote' | 'remove', id: string): void; myId(): string; isHost(): boolean; myName(): string; react(k: string): void }
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let net: WatchNet;
let st: YtState | null = null, off = 0; // server clock - my clock
let player: YTPlayer | null = null, ready = false, curId = '', applying = 0;
let apiLoad: Promise<void> | null = null;

export function ytId(s: string): string | null {
  s = s.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (/(^|\.)youtu\.be$/.test(u.hostname)) return u.pathname.slice(1, 12) || null;
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) {
      const v = u.searchParams.get('v'); if (v) return v.slice(0, 11);
      const m = u.pathname.match(/\/(shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/); if (m) return m[2];
    }
  } catch { /* not a URL */ }
  return null;
}
const target = () => (st ? st.pos + (st.playing ? (Date.now() + off - st.at) / 1000 : 0) : 0);
const isOpen = () => $('watchov').classList.contains('on');
// the player lives in one fixed box that never moves in the page (moving an iframe reloads it): docked over
// the dialog's placeholder, floating in a corner as a mini player (PiP), or hidden off screen
let mini = false, miniPos: { x: number; y: number } | null = null, placeRaf = 0;
const audible = () => isOpen() || mini;
function place() {
  const box = $('ytstage');
  box.classList.toggle('mini', mini && !isOpen());
  if (isOpen()) {
    const r = $('ytdock').getBoundingClientRect();
    box.hidden = false; Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, right: '', bottom: '' });
  } else if (mini && st) {
    box.hidden = false;
    Object.assign(box.style, { width: '', height: '', left: miniPos ? `${miniPos.x}px` : '', top: miniPos ? `${miniPos.y}px` : '', right: miniPos ? '' : '12px', bottom: miniPos ? '' : 'calc(150px + env(safe-area-inset-bottom))' });
  } else box.hidden = true;
  cancelAnimationFrame(placeRaf);
  if (isOpen()) placeRaf = requestAnimationFrame(place); // follow the dialog while it scrolls or animates
}

function loadApi() {
  apiLoad ??= new Promise<void>((res, rej) => {
    if (window.YT?.Player) return res();
    window.onYouTubeIframeAPIReady = () => res();
    const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.onerror = () => { apiLoad = null; rej(new Error('yt')); };
    document.head.appendChild(sc);
  });
  return apiLoad;
}
async function ensurePlayer() {
  if (player) return;
  await loadApi();
  const box = $('ytbox'); box.textContent = '';
  const host = document.createElement('div'); box.appendChild(host);
  player = new window.YT!.Player(host, {
    host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
    playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
    events: { onReady: () => { ready = true; apply(); }, onStateChange: (e: { data: number }) => onState(e.data) },
  });
}
// my own play/pause/jump on the YouTube controls → tell the room
function onState(code: number) {
  if (!st || !player) return;
  if (code === 1) { const t = player.getVideoData?.().title; if (t) $('ytnow').textContent = `▶ ${t} · ${st.by} mở`; $('ytask').hidden = true; }
  if (code === 0) { send('ended', undefined, st.id); return; } // finished: next request
  if (Date.now() - applying < 1500) return;
  const pos = player.getCurrentTime();
  if (code === 1 && !st.playing) send('play', pos);
  else if (code === 2 && st.playing) send('pause', pos);
  else if (code === 1 && Math.abs(pos - target()) > 3) send('seek', pos);
}
function apply() {
  if (!player || !ready) return;
  applying = Date.now();
  if (!st) { if (curId) player.stopVideo(); curId = ''; return; }
  const t = target();
  if (curId !== st.id) { curId = st.id; if (st.playing) player.loadVideoById(st.id, t); else player.cueVideoById(st.id, t); }
  else {
    if (Math.abs(player.getCurrentTime() - t) > 2) player.seekTo(t, true);
    if (st.playing) player.playVideo(); else player.pauseVideo();
  }
  if (!audible()) player.mute(); else if (!userMuted) player.unMute();
  // the browser may refuse to start a video nobody here clicked: offer one big button
  if (st.playing) setTimeout(() => { if (player && st?.playing && player.getPlayerState() !== 1 && audible()) $('ytask').hidden = false; }, 1800);
}
let userMuted = false;
function send(op: 'load' | 'play' | 'pause' | 'seek' | 'stop' | 'ended', pos?: number, id?: string) {
  if (net.online()) { net.send(op, id, pos); return; }
  // offline: be our own server
  const now = Date.now();
  if (op === 'ended') { if (st && id === st.id) localNext(); return; }
  const at = st ? target() : 0;
  if (op === 'load' && id) st = { id, title: '', by: net.myName(), pos: 0, playing: true, at: now };
  else if (op === 'stop') st = null;
  else if (st) st = { ...st, pos: pos ?? at, playing: op === 'play' ? true : op === 'pause' ? false : st.playing, at: now };
  onYt(st, now, net.myName(), op);
}
export function onYt(v: YtState | null, now: number, by?: string, op?: string) {
  off = now - Date.now();
  const was = st?.id;
  st = v;
  if (!v) mini = false;
  bar(); place();
  if (v && v.id !== was && by && by !== net.myName()) onNews?.(`${by} vừa mở một video trên màn hình chung, bấm 📺 Xem chung để coi cùng!`);
  if (op === 'stop' && by) onNews?.(`${by} đã tắt màn hình chung.`);
  if (player) apply(); else if (v && audible()) void ensurePlayer().catch(failed);
}
let onNews: ((line: string) => void) | null = null;
function failed() { $('ytbox').innerHTML = '<p class="ytmsg">Không tải được YouTube. Kiểm tra mạng rồi mở lại nha.</p>'; }
function bar() {
  $('ytempty').hidden = !!st;
  $('ytstop').hidden = !st;
  $('ytnow').textContent = st ? `${st.playing ? '▶' : '⏸'} ${st.title || 'Video YouTube'} · ${st.by} mở` : '';
  $('ytpip').hidden = !st;
  $('ytminititle').textContent = st ? `📺 ${st.by} mở` : '📺 Xem chung';
}
export const watching = () => st;
// ---------- song requests
let queue: YtReq[] = [];
export function onQueue(list: YtReq[]) { queue = list; renderQueue(); }
function renderQueue() {
  const ol = $('ytq'); ol.textContent = '';
  if (!queue.length) { const li = document.createElement('li'); li.className = 'ytqempty'; li.textContent = 'Chưa có bài nào trong hàng chờ.'; ol.appendChild(li); return; }
  const sorted = [...queue].sort((a, b) => b.votes.length - a.votes.length || a.at - b.at);
  for (const q of sorted) {
    const li = document.createElement('li');
    const t = document.createElement('div'); t.className = 'ytqt';
    const b = document.createElement('b'); b.textContent = q.title || `Video ${q.id}`; const sm = document.createElement('small'); sm.textContent = `${q.by} yêu cầu`;
    t.append(b, sm);
    const heart = document.createElement('button'); heart.type = 'button'; heart.className = 'ytqv' + (q.votes.includes(net.myId()) ? ' on' : ''); heart.textContent = `❤ ${q.votes.length}`; heart.onclick = () => queueOp('vote', q.id);
    li.append(t, heart);
    if (q.byId === net.myId() || net.isHost()) { const x = document.createElement('button'); x.type = 'button'; x.className = 'ytqx'; x.textContent = '✕'; x.setAttribute('aria-label', 'Bỏ bài này'); x.onclick = () => queueOp('remove', q.id); li.appendChild(x); }
    ol.appendChild(li);
  }
}
function queueOp(op: 'add' | 'vote' | 'remove', id: string) {
  if (net.online()) { net.queue(op, id); return; }
  const me = net.myId(), it = queue.find((x) => x.id === id);
  if (op === 'add') { if (it || st?.id === id) return; queue.push({ id, title: '', by: net.myName(), byId: me, votes: [me], at: Date.now() }); if (!st) { localNext(); return; } }
  else if (it && op === 'vote') it.votes = it.votes.includes(me) ? it.votes.filter((v) => v !== me) : [...it.votes, me];
  else if (it && op === 'remove') queue = queue.filter((x) => x !== it);
  renderQueue();
}
function localNext() {
  const next = [...queue].sort((a, b) => b.votes.length - a.votes.length || a.at - b.at)[0];
  const now = Date.now();
  if (next) queue = queue.filter((x) => x !== next);
  st = next ? { id: next.id, title: next.title, by: next.by, pos: 0, playing: true, at: now } : null;
  onYt(st, now, next?.by, next ? 'load' : 'stop'); renderQueue();
}
export function openWatch() {
  $('watchov').classList.add('on');
  bar(); place();
  if (st) void ensurePlayer().then(apply, failed);
}
export function floatReact(k: string) {
  if (!audible() || !isEmoji(k)) return;
  const e = document.createElement('span'); e.className = 'ytfloat'; e.textContent = EMOJI[k].g;
  e.style.left = `${10 + Math.random() * 80}%`;
  $('ytreacts').appendChild(e); setTimeout(() => e.remove(), 2600);
}
export function initWatch(n: WatchNet, news: (line: string) => void) {
  net = n; onNews = news;
  $('watchb').addEventListener('click', openWatch);
  $<HTMLFormElement>('watchf').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $<HTMLInputElement>('watchurl'), id = ytId(inp.value);
    if (!id) { inp.setCustomValidity('Link YouTube chưa đúng, thử dán lại nha'); inp.reportValidity(); return; }
    inp.setCustomValidity(''); inp.value = '';
    void ensurePlayer().then(() => send('load', 0, id), failed);
  });
  $<HTMLFormElement>('ytqf').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $<HTMLInputElement>('ytqurl'), id = ytId(inp.value);
    if (!id) { inp.setCustomValidity('Link YouTube chưa đúng, thử dán lại nha'); inp.reportValidity(); return; }
    inp.setCustomValidity(''); inp.value = '';
    void ensurePlayer().then(() => queueOp('add', id), failed);
  });
  $('ytqurl').addEventListener('input', () => $<HTMLInputElement>('ytqurl').setCustomValidity(''));
  renderQueue();
  $('watchurl').addEventListener('input', () => $<HTMLInputElement>('watchurl').setCustomValidity(''));
  $('ytstop').addEventListener('click', () => send('stop'));
  $('ytask').addEventListener('click', () => { $('ytask').hidden = true; if (player) { player.unMute(); player.seekTo(target(), true); player.playVideo(); } });
  $('ytmute').addEventListener('click', () => { userMuted = !userMuted; if (player) { if (userMuted) player.mute(); else player.unMute(); } $('ytmute').textContent = userMuted ? '🔈 Bật tiếng' : '🔊 Tắt tiếng máy tôi'; });
  document.querySelectorAll<HTMLButtonElement>('#ytemo button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k!; net.react(k); floatReact(k); }));
  // closing the screen only quiets it on this device; the room keeps watching
  // closing the dialog while something plays drops it into the corner (PiP); ✕ there turns it off here
  let wasOpen = false;
  new MutationObserver(() => {
    const o = isOpen();
    if (wasOpen && !o && st) mini = true;
    wasOpen = o;
    place();
    if (!player) return;
    if (audible()) { if (!userMuted) player.unMute(); apply(); } else player.mute();
  }).observe($('watchov'), { attributes: true, attributeFilter: ['class'] });
  $('ytpip').addEventListener('click', () => { mini = true; $('watchov').classList.remove('on'); });
  $('ytexpand').addEventListener('click', () => { mini = false; openWatch(); });
  $('ytminiclose').addEventListener('click', () => { mini = false; place(); player?.mute(); });
  addEventListener('resize', place);
  // drag the mini player by its bar
  const barEl = $('ytminibar'); let dragFrom: { x: number; y: number; bx: number; by: number } | null = null;
  barEl.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).tagName === 'BUTTON') return; const r = $('ytstage').getBoundingClientRect(); dragFrom = { x: e.clientX, y: e.clientY, bx: r.left, by: r.top }; barEl.setPointerCapture(e.pointerId); });
  barEl.addEventListener('pointermove', (e) => {
    if (!dragFrom) return;
    const r = $('ytstage').getBoundingClientRect();
    miniPos = { x: Math.max(0, Math.min(innerWidth - r.width, dragFrom.bx + e.clientX - dragFrom.x)), y: Math.max(0, Math.min(innerHeight - r.height, dragFrom.by + e.clientY - dragFrom.y)) };
    place();
  });
  barEl.addEventListener('pointerup', () => { dragFrom = null; });
  $('ytstage').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { $('ytstage').classList.add('touch'); setTimeout(() => $('ytstage').classList.remove('touch'), 3000); } });
  setInterval(() => { if (player && ready && st?.playing && isOpen() && player.getPlayerState() === 1 && Math.abs(player.getCurrentTime() - target()) > 2.5) { applying = Date.now(); player.seekTo(target(), true); } }, 5000);
}
