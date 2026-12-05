// Things on the street that bring in the outside world: the café radio (shared speaker),
// chú bán báo (today's headlines, links to the papers) and the chalkboard football schedule.
// Data comes from our server's /api/* (it fetches the public sources and caches them).
const $ = (id: string) => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

let apiBase: string | null = null;
export function setApiBase(wsUrl: string | null) { apiBase = wsUrl ? wsUrl.replace(/^ws/, 'http').replace(/\/$/, '') : null; }
export async function api<T>(path: string): Promise<T> {
  if (!apiBase) throw new Error('offline');
  const r = await fetch(`${apiBase}${path}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// a dialog shell shared by the three panels
export function open(title: string, sub: string) {
  $('infotitle').textContent = title; $('infosub').textContent = sub;
  const body = $('infobody'); body.textContent = '';
  const ov = $('infoov'); ov.classList.remove('on'); void ov.offsetWidth; ov.classList.add('on');
  return body;
}
function tabs(body: HTMLElement, items: [string, string][], onPick: (k: string, list: HTMLElement) => void, first = items[0][0]) {
  const bar = el('div', 'itabs'), list = el('div', 'ilist');
  for (const [k, label] of items) {
    const b = el('button', 'itab', label); b.type = 'button';
    b.onclick = () => { bar.querySelectorAll('.itab').forEach((x) => x.classList.toggle('on', x === b)); list.textContent = ''; onPick(k, list); };
    if (k === first) b.classList.add('on');
    bar.appendChild(b);
  }
  body.append(bar, list);
  onPick(first, list);
}
function loading(list: HTMLElement) { list.textContent = ''; list.appendChild(el('p', 'iload', 'Đang lấy…')); }
function failed(list: HTMLElement, e: unknown) {
  list.textContent = '';
  list.appendChild(el('p', 'iload', (e as Error).message === 'offline' ? 'Phần này cần máy chủ của quán (bản thử chơi một mình chưa có).' : 'Nguồn tin đang bận, lát nữa thử lại nha.'));
}
const hhmm = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'vừa xong'; if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60); return h < 24 ? `${h} giờ trước` : new Date(t).toLocaleDateString('vi-VN');
}

// ---------- radio / music: one speaker per room
export interface Speaker { send(url: string, title: string, credit: string): void; online(): boolean; say(line: string): void; myName(): string }
interface Station { id: string; name: string; url: string; hls: boolean; tags: string; bitrate: number }
interface Track { id: string; name: string; artist: string; url: string; dur: number; license: string; page: string }
const audio = new Audio(); audio.preload = 'none';
let hls: { destroy(): void } | null = null;
let now: { url: string; title: string; credit: string; by: string } | null = null;
let queue: Track[] = []; let qi = -1; let mine = false;
let muted = false;
let speaker: Speaker;
export let playing = false;

export function initRadio(s: Speaker) {
  speaker = s;
  audio.volume = Math.min(1, Math.max(0, Number(localStorage.getItem('vh_vol') ?? 0.8)));
  ($('npvol') as HTMLInputElement).value = String(audio.volume);
  audio.addEventListener('playing', () => { playing = true; bar(); });
  audio.addEventListener('pause', () => { playing = false; bar(); });
  audio.addEventListener('error', () => { playing = false; bar('Đài này đang không phát được, chọn đài khác nha'); });
  // music: whoever queued the list moves the room to the next song
  audio.addEventListener('ended', () => { if (mine && queue.length) playTrack((qi + 1) % queue.length); });
  $('npvol').addEventListener('input', (e) => { audio.volume = Number((e.target as HTMLInputElement).value); if (audio.volume > 0 && muted) { muted = false; audio.muted = false; bar(); } localStorage.setItem('vh_vol', String(audio.volume)); });
  $('npmute').addEventListener('click', () => { muted = !muted; audio.muted = muted; bar(); });
  $('npoff').addEventListener('click', () => { mine = false; queue = []; if (speaker.online()) speaker.send('', '', ''); else onRadio({ by: speaker.myName(), url: '', title: '', credit: '' }); });
  $('npopen').addEventListener('click', () => openRadio());
  $('npplay').addEventListener('click', () => { muted = false; audio.muted = false; void audio.play().then(() => bar(), () => bar('Trình duyệt chưa cho phát, thử bấm lại nha')); });
}
async function attach(url: string, isHls: boolean) {
  hls?.destroy(); hls = null;
  if ((isHls || /\.m3u8(\?|$)/.test(url)) && !audio.canPlayType('application/vnd.apple.mpegurl')) {
    const { default: Hls } = await import('hls.js');
    if (Hls.isSupported()) { const h = new Hls(); h.loadSource(url); h.attachMedia(audio); hls = h; return; }
  }
  audio.src = url;
}
// Called for our own picks offline and for everyone's picks online.
export function onRadio(m: { by: string; url: string; title: string; credit: string }) {
  if (!m.url) {
    now = null; hls?.destroy(); hls = null; audio.pause(); audio.removeAttribute('src'); audio.load();
    bar(); if (m.by) speaker.say(`${m.by} tắt loa rồi`);
    return;
  }
  if (m.by !== speaker.myName()) mine = false;
  now = m;
  void attach(m.url, false).then(() => audio.play().catch(() => bar(`${m.by} mở nhạc cho cả quán, bấm ▶ để nghe cùng`)));
  bar();
}
function pick(url: string, title: string, credit: string, isHls = false) {
  if (speaker.online()) speaker.send(url, title, credit);
  else { now = { url, title, credit, by: speaker.myName() }; void attach(url, isHls).then(() => audio.play().catch(() => bar('Chạm vào màn hình một cái để nghe'))); bar(); }
}
function playTrack(i: number) {
  qi = i; const t = queue[i]; mine = true;
  pick(t.url, `${t.name} – ${t.artist}`, `${t.artist} · nhạc Creative Commons trên Jamendo`);
}
function bar(note = '') {
  const b = $('nowplay');
  b.hidden = !now;
  if (!now) return;
  $('nptitle').textContent = now.title || 'Radio';
  $('npsub').textContent = note || `${now.by} mở${now.credit ? ` · ${now.credit}` : ''}${muted ? ' · đang tắt tiếng ở máy bạn' : ''}`;
  $('npmute').textContent = muted ? '🔈' : '🔊';
  b.classList.toggle('live', playing && !muted);
  // the browser blocked autoplay (someone else picked the station): one big button to join in
  ($('npplay') as HTMLElement).hidden = playing || muted;
  b.classList.toggle('ask', !playing && !muted);
}
// Retry play on the next tap if the browser blocked autoplay.
document.addEventListener('pointerdown', () => { if (now && audio.paused && !muted) audio.play().catch(() => {}); }, { capture: true });

export function openRadio(first = 'vnmusic') {
  const body = open('Đài radio của quán', 'Chọn một đài hay một bài: cả quán cùng nghe. Ai cũng tắt tiếng riêng được.');
  const req = el('button', 'btn fbradio', '🎶 Hộp nhạc yêu cầu (nhạc Việt trên YouTube)'); req.type = 'button';
  req.onclick = () => { document.getElementById('infoov')?.classList.remove('on'); document.getElementById('watchb')?.click(); setTimeout(() => document.getElementById('ytqurl')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); };
  body.appendChild(req);
  tabs(body, [['vnmusic', 'Nhạc Việt'], ['vn', 'Đài Việt Nam'], ['sport', '⚽ Tường thuật bóng đá'], ['lofi', 'Lofi'], ['jazz', 'Jazz'], ['music', 'Nhạc không bản quyền']], (k, list) => {
    loading(list);
    if (k === 'music') return void musicTab(list);
    api<Station[]>(`/api/radio?set=${k}`).then((ss) => {
      list.textContent = '';
      if (!ss.length) list.appendChild(el('p', 'iload', 'Chưa tìm thấy đài nào đang phát.'));
      for (const s of ss) {
        const row = el('button', 'irow'); row.type = 'button';
        row.append(el('b', '', s.name), el('small', '', [s.tags, s.bitrate ? `${s.bitrate} kbps` : ''].filter(Boolean).join(' · ')));
        row.onclick = () => pick(s.url, s.name, 'radio-browser.info', s.hls);
        list.appendChild(row);
      }
      if (k === 'sport') list.prepend(el('p', 'icredit', 'Các đài phát tường thuật trực tiếp khi có trận: VOV thường tường thuật các trận của đội tuyển Việt Nam, các đài thể thao nước ngoài tường thuật giải của họ. Ngoài giờ đá thì đài phát chương trình thường.'));
      list.appendChild(el('p', 'icredit', k === 'vnmusic' ? 'Các đài phát nhạc tiếng Việt (trong và ngoài nước) từ radio-browser.info, nhà đài lo bản quyền bài hát. Quán không tự phát file nhạc Việt có bản quyền.' : 'Danh sách đài từ radio-browser.info. Đài phát trực tiếp từ nhà đài.'));
    }, (e) => failed(list, e));
  }, first);
}
async function musicTab(list: HTMLElement) {
  list.textContent = '';
  const tags: [string, string][] = [['lofi', 'Lofi'], ['chillout', 'Chill'], ['acoustic', 'Acoustic'], ['jazz', 'Jazz'], ['piano', 'Piano'], ['vietnamese', 'Nghệ sĩ Việt']];
  const chips = el('div', 'ichips'), tracks = el('div', '');
  list.append(chips, tracks);
  const load = async (tag: string) => {
    chips.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === tag));
    loading(tracks);
    try {
      const r = await api<{ needsKey: boolean; tracks: Track[] }>(`/api/music?tag=${tag}`);
      tracks.textContent = '';
      if (r.needsKey) { tracks.appendChild(el('p', 'iload', 'Chủ quán chưa cài khóa Jamendo (JAMENDO_CLIENT_ID) trên máy chủ, nên chưa có nhạc. Nghe radio trước nha!')); return; }
      if (!r.tracks.length) tracks.appendChild(el('p', 'iload', 'Chưa tìm thấy bài nào ở mục này, thử mục khác nha.'));
      r.tracks.forEach((t, i) => {
        const row = el('div', 'irow trk');
        const play = el('button', 'iplay', '▶'); play.type = 'button'; play.setAttribute('aria-label', `Mở ${t.name}`);
        play.onclick = () => { queue = r.tracks; playTrack(i); };
        const txt = el('div', ''); txt.append(el('b', '', t.name), el('small', '', `${t.artist} · ${Math.floor(t.dur / 60)}:${String(t.dur % 60).padStart(2, '0')}`));
        const lic = el('a', 'ilic', 'Giấy phép') as HTMLAnchorElement; lic.href = t.license; lic.target = '_blank'; lic.rel = 'noopener';
        row.append(play, txt, lic); tracks.appendChild(row);
      });
      tracks.appendChild(el('p', 'icredit', 'Nhạc Creative Commons từ Jamendo, phát kèm tên tác giả. Hết bài tự chuyển bài kế.'));
    } catch (e) { failed(tracks, e); }
  };
  for (const [k, label] of tags) { const b = el('button', 'ichip', label); b.type = 'button'; b.dataset.k = k; b.onclick = () => void load(k); chips.appendChild(b); }
  await load('lofi');
}

// ---------- chú bán báo
interface Paper { id: string; name: string; color: string; items: { title: string; link: string; at: number; img?: string }[] }
export function openNews() {
  const body = open('Báo hôm nay', 'Chú lựa sẵn tin mới nhất, bấm vào tin để đọc trên trang báo.');
  const list = el('div', 'ilist'); body.appendChild(list); loading(list);
  api<{ papers: Paper[] }>('/api/news').then(({ papers }) => {
    list.textContent = '';
    const stack = el('div', 'papers'), heads = el('div', '');
    const show = (p: Paper, card: HTMLElement) => {
      stack.querySelectorAll('.paper').forEach((x) => x.classList.toggle('on', x === card));
      heads.textContent = '';
      for (const it of p.items) {
        const a = el('a', 'irow news') as HTMLAnchorElement; a.href = it.link; a.target = '_blank'; a.rel = 'noopener';
        let th: HTMLElement;
        if (it.img) { const im = el('img', 'thumb') as HTMLImageElement; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = it.img; im.onerror = () => { im.replaceWith(Object.assign(el('span', 'thumb none', '📰'))); }; th = im; }
        else th = el('span', 'thumb none', '📰');
        a.append(th, el('b', '', it.title), el('small', '', it.at ? ago(it.at) : p.name));
        heads.appendChild(a);
      }
    };
    papers.forEach((p, i) => {
      const card = el('button', 'paper'); card.type = 'button'; card.style.setProperty('--c', p.color); card.style.animationDelay = `${i * 0.08}s`;
      card.append(el('b', '', p.name), el('small', '', new Date().toLocaleDateString('vi-VN')));
      card.onclick = () => show(p, card);
      stack.appendChild(card);
      if (i === 0) show(p, card);
    });
    list.append(stack, heads, el('p', 'icredit', 'Tin lấy từ RSS của các báo, chỉ hiện tiêu đề và đường dẫn tới bài gốc.'));
  }, (e) => failed(list, e));
}

// ---------- bảng lịch bóng đá
interface Match { at: number; league: string; home: string; away: string; hs: string; as: string; hl?: string; al?: string; state: string; detail: string }
// Licensed places to watch in Vietnam (2026/27 season). Only official broadcasters, never pirate streams.
const WATCH: Record<string, { name: string; url: string }[]> = {
  epl: [{ name: 'FPT Play', url: 'https://fptplay.vn' }],
  ucl: [{ name: 'TV360', url: 'https://tv360.vn' }, { name: 'MyTV', url: 'https://mytv.com.vn' }],
  laliga: [{ name: 'SCTV Online', url: 'https://sctvonline.vn' }],
  vn: [{ name: 'VTVgo', url: 'https://vtvgo.vn' }, { name: 'FPT Play', url: 'https://fptplay.vn' }],
};
// national team names in Vietnamese (clubs keep their own names)
const VI: Record<string, string> = { Vietnam: 'Việt Nam', Thailand: 'Thái Lan', Indonesia: 'Indonesia', Malaysia: 'Malaysia', Singapore: 'Singapore', Philippines: 'Philippines', Cambodia: 'Campuchia', Laos: 'Lào', Myanmar: 'Myanmar', 'Timor-Leste': 'Timor-Leste', 'Kyrgyz Republic': 'Kyrgyzstan', 'Chinese Taipei': 'Đài Bắc Trung Hoa', 'South Korea': 'Hàn Quốc', Japan: 'Nhật Bản', China: 'Trung Quốc', 'China PR': 'Trung Quốc', 'Saudi Arabia': 'Ả Rập Xê Út', 'United Arab Emirates': 'UAE', Bangladesh: 'Bangladesh', 'Hong Kong': 'Hồng Kông', India: 'Ấn Độ', Iran: 'Iran', Iraq: 'Iraq', Qatar: 'Qatar', Australia: 'Úc', 'North Korea': 'Triều Tiên', Yemen: 'Yemen', Lebanon: 'Li-băng', Syria: 'Syria', Jordan: 'Jordan', Oman: 'Oman', Uzbekistan: 'Uzbekistan', Nepal: 'Nepal' };
const vi = (n: string) => VI[n] ?? n;
function crest(url: string | undefined, name: string) {
  const box = el('span', 'crest');
  const fallback = () => { box.textContent = name.replace(/[^A-Za-zÀ-ỹ ]/g, '').split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase(); };
  if (url) { box.classList.add('img'); const im = el('img') as HTMLImageElement; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = url; im.onerror = () => { im.remove(); box.classList.remove('img'); fallback(); }; box.appendChild(im); } else fallback();
  return box;
}
export let nextVN: Match | null = null;
export const vnName = (n: string) => vi(n); // shown in chalk on the board
export function primeFootball() { api<{ matches: Match[]; upcoming?: Match[] }>('/api/football?l=vn').then((r) => { nextVN = r.upcoming?.[0] ?? null; }, () => {}); }
export function openFootball() {
  const body = open('Lịch bóng đá', 'Giờ Việt Nam theo máy bạn. Dữ liệu từ ESPN, cập nhật mỗi 5 phút.');
  const live = el('button', 'btn pri fbradio', '📻 Nghe tường thuật trực tiếp'); live.type = 'button'; live.onclick = () => openRadio('sport');
  body.appendChild(live);
  tabs(body, [['vn', 'Đội tuyển VN'], ['epl', 'Ngoại hạng Anh'], ['ucl', 'Cúp C1'], ['laliga', 'La Liga']], (k, list) => {
    loading(list);
    api<{ title: string; matches: Match[]; upcoming?: Match[]; recent?: Match[] }>(`/api/football?l=${k}`).then(({ matches, upcoming, recent }) => {
      list.textContent = '';
      if (!matches.length) { list.appendChild(el('p', 'iload', 'Chưa có lịch thi đấu trong mấy ngày tới.')); return; }
      let day = '';
      const nUp = upcoming?.length ?? 0;
      if (k === 'vn') list.appendChild(el('h3', 'isec', upcoming?.length ? 'Sắp đá' : 'Chưa có lịch trận tiếp theo'));
      matches.forEach((m, i) => {
        if (k === 'vn' && i === nUp && recent?.length) { list.appendChild(el('h3', 'isec', 'Kết quả gần đây')); day = ''; }
        const d = new Date(m.at).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: new Date(m.at).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
        if (d !== day) { day = d; list.appendChild(el('h4', 'iday', d)); }
        const row = el('div', 'irow match' + (m.state === 'in' ? ' live' : ''));
        const mid = m.state === 'pre' ? hhmm(m.at) : m.hs !== '' && m.as !== '' ? `${m.hs} – ${m.as}` : 'Chưa có tỷ số';
        const h = el('span', 'tm'); h.append(crest(m.hl, m.home), el('span', '', k === 'vn' ? vi(m.home) : m.home));
        const a = el('span', 'tm r'); a.append(el('span', '', k === 'vn' ? vi(m.away) : m.away), crest(m.al, m.away));
        row.append(h, el('b', 'sc', mid), a);
        row.appendChild(el('small', 'st', m.state === 'in' ? `Đang đá · ${m.detail}` : m.state === 'post' ? `Kết thúc${k === 'vn' ? ` · ${m.league}` : ''}` : (k === 'vn' ? m.league : '')));
        if (m.state !== 'post' && m.at - Date.now() < 3 * 86400_000) {
          const w = el('div', 'watch'); w.appendChild(el('small', '', m.state === 'in' ? 'Xem ngay:' : 'Xem ở:'));
          for (const s of WATCH[k] ?? []) { const ln = el('a', 'wbtn', s.name) as HTMLAnchorElement; ln.href = s.url; ln.target = '_blank'; ln.rel = 'noopener'; w.appendChild(ln); }
          row.appendChild(w);
        }
        list.appendChild(row);
      });
      list.appendChild(el('p', 'icredit', k === 'vn' ? 'Nơi phát trận của tuyển tùy từng giải, xem lại thông báo của nhà đài trước giờ đá. Chỉ dẫn tới nơi phát có bản quyền.' : 'Chỉ dẫn tới nơi phát có bản quyền tại Việt Nam, có thể cần tài khoản hoặc gói cước của nhà đài.'));
    }, (e) => failed(list, e));
  });
}

// ---------- vé số: latest results by region + which provinces draw on which day
interface LDraw { date: string; weekday: string; provinces: { name: string; prizes: [string, string[]][] }[] }
interface LRegion { id: string; name: string; time: string; draws: LDraw[] }
const DAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
export function openLottery() {
  const body = open('Xổ số kiến thiết', 'Kết quả mới nhất và lịch quay trong tuần. Chỉ để xem, chơi có trách nhiệm nha.');
  const list = el('div', 'ilist'); body.appendChild(list); loading(list);
  api<{ regions: LRegion[] }>('/api/lottery').then(({ regions }) => {
    list.remove();
    tabs(body, regions.map((r) => [r.id, r.name] as [string, string]), (k, box) => {
      const r = regions.find((x) => x.id === k)!;
      const d = r.draws[0];
      box.appendChild(el('h3', 'isec', `${d.weekday}, ${d.date} · quay lúc ${r.time}`));
      for (const p of d.provinces) {
        const card = el('div', 'lotto');
        if (p.name) card.appendChild(el('b', 'lname', p.name));
        const tbl = el('div', 'lgrid');
        for (const [g, nums] of p.prizes) {
          tbl.append(el('span', 'lg' + (g === 'ĐB' ? ' db' : ''), g === 'ĐB' ? 'Đặc biệt' : `Giải ${g}`), el('span', 'ln' + (g === 'ĐB' ? ' db' : ''), nums.join('  ·  ')));
        }
        card.appendChild(tbl); box.appendChild(card);
      }
      // schedule: provinces seen per weekday in the recent draws
      const byDay = new Map<string, Set<string>>();
      for (const dr of r.draws) { const s = byDay.get(dr.weekday) ?? new Set(); dr.provinces.forEach((p) => p.name && s.add(p.name)); byDay.set(dr.weekday, s); }
      if ([...byDay.values()].some((s) => s.size)) {
        box.appendChild(el('h3', 'isec', 'Lịch quay (theo các kỳ gần đây)'));
        const sch = el('div', 'lsched');
        for (const day of DAYS) {
          const s = byDay.get(day); if (!s?.size) continue;
          sch.append(el('b', '', day), el('span', '', [...s].join(', ')));
        }
        box.appendChild(sch);
      } else box.appendChild(el('p', 'icredit', `${r.name} quay mỗi ngày lúc ${r.time}.`));
      box.appendChild(el('p', 'icredit', 'Kết quả lấy từ xskt.com.vn. Dò lại với công ty xổ số trước khi lãnh thưởng.'));
    });
  }, (e) => failed(list, e));
}
