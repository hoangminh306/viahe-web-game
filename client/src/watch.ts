// "Hàng ghế xem chung": one YouTube screen per room. Anyone pastes a link; play, pause and jumps are
// shared through the server (position + server time), so everyone watches the same moment.
import type { YtState } from '../../shared/protocol';
import { EMOJI, isEmoji } from './draw/emoji';

interface YTPlayer {
  loadVideoById(id: string, start?: number): void; cueVideoById(id: string, start?: number): void;
  playVideo(): void; pauseVideo(): void; stopVideo(): void; seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number; getPlayerState(): number; mute(): void; unMute(): void; isMuted(): boolean;
  getVideoData?(): { title?: string }; destroy(): void;
}
declare global { interface Window { YT?: { Player: new (el: HTMLElement, o: unknown) => YTPlayer }; onYouTubeIframeAPIReady?: () => void } }

export interface WatchNet { online(): boolean; send(op: 'load' | 'play' | 'pause' | 'seek' | 'stop', id?: string, pos?: number): void; myName(): string; react(k: string): void }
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
  if (!isOpen()) player.mute(); else if (!userMuted) player.unMute();
  // the browser may refuse to start a video nobody here clicked: offer one big button
  if (st.playing) setTimeout(() => { if (player && st?.playing && player.getPlayerState() !== 1 && isOpen()) $('ytask').hidden = false; }, 1800);
}
let userMuted = false;
function send(op: 'load' | 'play' | 'pause' | 'seek' | 'stop', pos?: number, id?: string) {
  if (net.online()) { net.send(op, id, pos); return; }
  // offline: be our own server
  const now = Date.now();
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
  bar();
  if (v && v.id !== was && by && by !== net.myName()) onNews?.(`${by} vừa mở một video trên màn hình chung, bấm 📺 Xem chung để coi cùng!`);
  if (op === 'stop' && by) onNews?.(`${by} đã tắt màn hình chung.`);
  if (player) apply(); else if (v && isOpen()) void ensurePlayer().catch(failed);
}
let onNews: ((line: string) => void) | null = null;
function failed() { $('ytbox').innerHTML = '<p class="ytmsg">Không tải được YouTube. Kiểm tra mạng rồi mở lại nha.</p>'; }
function bar() {
  $('ytempty').hidden = !!st;
  $('ytstop').hidden = !st;
  $('ytnow').textContent = st ? `${st.playing ? '▶' : '⏸'} ${st.title || 'Video YouTube'} · ${st.by} mở` : '';
}
export const watching = () => st;
export function openWatch() {
  $('watchov').classList.add('on');
  bar();
  if (st) void ensurePlayer().then(apply, failed);
}
export function floatReact(k: string) {
  if (!isOpen() || !isEmoji(k)) return;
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
  $('watchurl').addEventListener('input', () => $<HTMLInputElement>('watchurl').setCustomValidity(''));
  $('ytstop').addEventListener('click', () => send('stop'));
  $('ytask').addEventListener('click', () => { $('ytask').hidden = true; if (player) { player.unMute(); player.seekTo(target(), true); player.playVideo(); } });
  $('ytmute').addEventListener('click', () => { userMuted = !userMuted; if (player) { if (userMuted) player.mute(); else player.unMute(); } $('ytmute').textContent = userMuted ? '🔈 Bật tiếng' : '🔊 Tắt tiếng máy tôi'; });
  document.querySelectorAll<HTMLButtonElement>('#ytemo button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k!; net.react(k); floatReact(k); }));
  // closing the screen only quiets it on this device; the room keeps watching
  new MutationObserver(() => { if (!player) return; if (isOpen()) { if (!userMuted) player.unMute(); apply(); } else player.mute(); }).observe($('watchov'), { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { if (player && ready && st?.playing && isOpen() && player.getPlayerState() === 1 && Math.abs(player.getCurrentTime() - target()) > 2.5) { applying = Date.now(); player.seekTo(target(), true); } }, 5000);
}
