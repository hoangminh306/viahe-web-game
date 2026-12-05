// Room map: hosts can list their café on a map (city-level location only); others knock and the host lets them in.
// Hosts can also ask someone to leave (they can't come back for 10 minutes).
import type { PublicRoom } from '../../shared/protocol';
const $ = (id: string) => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export interface RoomsHost {
  apiBase: () => string | null;
  isHost: () => boolean;
  online: () => boolean;
  place: () => { name: string; lat: number; lon: number };
  publish: (on: boolean, name: string) => void;
  knock: (id: string) => void;
  say: (line: string) => void;
}
let h: RoomsHost;
let pub: { id: string; on: boolean; name: string; city: string } | null = null;
// a random id kept in this browser, so a kick sticks for a while
export function token() {
  try { let t = localStorage.getItem('vh_tok'); if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('vh_tok', t); } return t; } catch { return ''; }
}
export function initRooms(host: RoomsHost) {
  h = host;
  $('mapb').addEventListener('click', () => void openMap());
}
export function setRoomInfo(p: typeof pub) { pub = p; renderPub(); }

function renderPub() {
  const box = $('mappub'); box.textContent = '';
  if (!h.online()) { box.appendChild(el('p', 'small', 'Bản đồ cần máy chủ của quán (bản thử chơi một mình chưa có).')); return; }
  if (!h.isHost()) { box.appendChild(el('p', 'small', pub?.on ? `Phòng này đang hiện trên bản đồ: “${pub.name}”.` : 'Chỉ chủ phòng mới đưa phòng lên bản đồ được.')); return; }
  const name = el('input') as HTMLInputElement; name.maxLength = 40; name.placeholder = 'Tên quán của bạn (vd: Góc phố chill)'; name.value = pub?.name ?? '';
  const sw = el('label', 'pubsw'); const cb = el('input') as HTMLInputElement; cb.type = 'checkbox'; cb.checked = !!pub?.on;
  sw.append(cb, el('span', '', 'Hiện phòng của tôi trên bản đồ'));
  const save = el('button', 'btn pri', 'Lưu'); save.type = 'button';
  save.onclick = () => { h.publish(cb.checked, name.value.trim()); h.say(cb.checked ? 'Quán lên bản đồ rồi, ai xin vào sẽ báo bạn nha!' : 'Đã ẩn quán khỏi bản đồ'); void loadMarkers(); };
  box.append(sw, el('div', 'row mt'), el('p', 'small', `Vị trí hiện gần đúng theo thành phố (${h.place().name}), không lộ địa chỉ.`));
  (box.querySelector('.row') as HTMLElement).append(name, save);
}

// ---------- the map (Leaflet + OpenStreetMap tiles, loaded only when opened)
let map: import('leaflet').Map | null = null;
let layer: import('leaflet').LayerGroup | null = null;
let L: typeof import('leaflet') | null = null;
async function openMap() {
  const ov = $('mapov'); ov.classList.add('on');
  renderPub();
  if (!h.online() || !h.apiBase()) { $('mapbox').replaceChildren(el('div', 'mapmsg', 'Cần máy chủ để xem các quán khác.')); return; }
  if (!L) { L = (await import('leaflet')).default; await import('leaflet/dist/leaflet.css'); }
  if (!map) {
    $('mapbox').textContent = '';
    map = L.map('mapbox', { zoomControl: true, attributionControl: true }).setView([16.0, 106.5], 5);
    // free tile servers that need no key, tried in order; only switch when one loads nothing at all
    const SOURCES = [
      { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap' },
      { url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap (DE)' },
      { url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap France', subdomains: 'abc' },
    ];
    let i = 0;
    const useSource = () => {
      const src = SOURCES[i]; let ok = 0, bad = 0;
      const tl = L!.tileLayer(src.url, { maxZoom: 12, attribution: src.attribution, subdomains: src.subdomains ?? 'abc' }).addTo(map!);
      tl.on('tileload', () => { ok++; });
      tl.on('tileerror', () => {
        if (++bad < 6 || ok > 0 || i >= SOURCES.length - 1) return;
        map!.removeLayer(tl); i++; useSource();
      });
    };
    useSource();
    layer = L.layerGroup().addTo(map);
  }
  setTimeout(() => map?.invalidateSize(), 60);
  await loadMarkers();
}
async function loadMarkers() {
  if (!L || !map || !layer) return;
  let list: PublicRoom[] = [];
  try { const r = await fetch(`${h.apiBase()}/api/rooms`); list = await r.json(); } catch { /* offline */ }
  layer.clearLayers();
  $('mapcount').textContent = list.length ? `${list.length} quán đang mở` : 'Chưa có quán nào công khai, mở quán của bạn đi!';
  // rooms in the same city sit on the same spot: fan them out a little
  const seen = new Map<string, number>();
  for (const r of list) {
    const k = `${r.lat},${r.lon}`, i = seen.get(k) ?? 0; seen.set(k, i + 1);
    const a = i * 2.4, d = i ? 0.06 + i * 0.015 : 0;
    const icon = L.divIcon({ className: 'roompin', html: `<span><i>☕</i></span><b>${r.n}</b>`, iconSize: [40, 40], iconAnchor: [20, 38] });
    const m = L.marker([r.lat + Math.sin(a) * d, r.lon + Math.cos(a) * d], { icon }).addTo(layer);
    const pop = el('div', 'roompop');
    pop.append(el('b', '', r.name), el('small', '', `${r.city} · ${r.n} người đang ngồi`));
    if (pub && r.id === pub.id) pop.appendChild(el('small', 'here', 'Bạn đang ngồi ở quán này'));
    else {
      const k2 = el('button', 'btn pri', 'Xin vào'); k2.type = 'button';
      k2.onclick = () => { h.knock(r.id); k2.disabled = true; k2.textContent = 'Đã gõ cửa…'; };
      pop.appendChild(k2);
    }
    m.bindPopup(pop);
  }
}

// ---------- the host's side of a knock
export function onKnock(kid: string, n: string, answer: (ok: boolean) => void) {
  const box = el('div', 'knock');
  box.append(el('b', '', `${n} muốn vào quán`), el('small', '', 'Bạn có cho vào không?'));
  const yes = el('button', 'btn pri', 'Cho vào'), no = el('button', 'btn', 'Từ chối');
  yes.type = no.type = 'button';
  const done = (ok: boolean) => { answer(ok); box.remove(); clearTimeout(timer); };
  yes.onclick = () => done(true); no.onclick = () => done(false);
  const row = el('div', 'row'); row.append(no, yes); box.appendChild(row);
  $('knocks').appendChild(box);
  const timer = setTimeout(() => done(false), 45000); // nobody answered: politely no
  void kid;
}

// ---------- people in the room, with "mời ra" for the host
let peopleKey = '';
export function renderPeople(list: { id: string; n: string; c: string }[], host: boolean, kick: (id: string, n: string) => void) {
  const key = `${host}|${list.map((p) => p.id + p.n + p.c).join(',')}`;
  if (key === peopleKey) return; // snapshots arrive 10×/s; only redraw when something changed
  peopleKey = key;
  const box = $('plist'); box.textContent = '';
  box.hidden = !list.length;
  for (const p of list) {
    const row = el('div', 'prow');
    const dot = el('i', 'pdot'); dot.style.background = p.c;
    row.append(dot, el('span', '', p.n));
    if (host) { const b = el('button', 'pkick', 'Mời ra'); b.type = 'button'; b.onclick = () => kick(p.id, p.n); row.appendChild(b); }
    box.appendChild(row);
  }
}
