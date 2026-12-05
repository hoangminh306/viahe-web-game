// Public data the café shows: newspaper headlines (RSS), radio stations (radio-browser.info),
// royalty-free tracks (Jamendo, needs JAMENDO_CLIENT_ID) and football fixtures (ESPN's public scoreboard).
// Fetched by the server so browsers don't hit CORS, and cached so we stay polite to the sources.
import type { IncomingMessage, ServerResponse } from 'node:http';

const cache = new Map<string, { at: number; data: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const c = cache.get(key);
  if (c && Date.now() - c.at < ttlMs) return c.data as T;
  try {
    const data = await load();
    cache.set(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    if (c) return c.data as T; // stale is better than nothing
    throw e;
  }
}
async function get(url: string, as: 'text' | 'json' = 'json') {
  const r = await fetch(url, { headers: { 'user-agent': 'viahe-online/1.0 (+https://github.com/hoangminh306/viahe-web-game)' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return as === 'text' ? r.text() : r.json();
}

// ---------- news: only headline, time and link (readers open the paper's own site)
const PAPERS = [
  { id: 'vnexpress', name: 'VnExpress', color: '#9F224E', url: 'https://vnexpress.net/rss/tin-moi-nhat.rss' },
  { id: 'tuoitre', name: 'Tuổi Trẻ', color: '#ED1C24', url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss' },
  { id: 'thanhnien', name: 'Thanh Niên', color: '#0D4A8F', url: 'https://thanhnien.vn/rss/home.rss' },
  { id: 'dantri', name: 'Dân trí', color: '#0A7F3F', url: 'https://dantri.com.vn/rss/home.rss' },
];
const unxml = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).trim();
export function parseRss(xml: string) {
  const items: { title: string; link: string; at: number; img: string }[] = [];
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/g)) {
    const tag = (t: string) => { const x = m[0].match(new RegExp(`<${t}\\b[^>]*>([\\s\\S]*?)</${t}>`)); return x ? unxml(x[1]) : ''; };
    const title = tag('title'), link = tag('link'), at = Date.parse(tag('pubDate')) || 0;
    // a thumbnail: <enclosure url>, <media:content url> or the first <img> in the description
    const raw = m[0].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    const im = raw.match(/<enclosure[^>]+url="(https:[^"]+)"/) ?? raw.match(/<media:(?:content|thumbnail)[^>]+url="(https:[^"]+)"/) ?? raw.match(/<img[^>]+src="(https:[^"]+)"/);
    const img = im ? im[1].replace(/&amp;/g, '&') : '';
    if (title && /^https:\/\//.test(link)) items.push({ title: title.slice(0, 200), link, at, img });
    if (items.length >= 15) break;
  }
  return items;
}
async function news() {
  return cached('news', 10 * 60_000, async () => {
    const res = await Promise.allSettled(PAPERS.map(async (p) => ({ id: p.id, name: p.name, color: p.color, items: parseRss(await get(p.url, 'text') as string) })));
    const papers = res.flatMap((r) => (r.status === 'fulfilled' && r.value.items.length ? [r.value] : []));
    if (!papers.length) throw new Error('no papers');
    return { at: Date.now(), papers };
  });
}

// ---------- chuyện lạ: real headlines about mysteries and strange happenings (science + world desks too)
const STRANGE_FEEDS = [
  { name: 'VnExpress Khoa học', url: 'https://vnexpress.net/rss/khoa-hoc.rss' },
  { name: 'VnExpress Thế giới', url: 'https://vnexpress.net/rss/the-gioi.rss' },
];
const STRANGE_RE = /bí ẩn|kỳ lạ|kì lạ|lạ lùng|tâm linh|hiện tượng lạ|huyền bí|kỳ bí|giải mã|UFO|vật thể lạ|ma ám|xác ướp|lăng mộ|cổ đại|lời nguyền/i;
async function strange() {
  return cached('strange', 30 * 60_000, async () => {
    const extra = await Promise.allSettled(STRANGE_FEEDS.map(async (f) => ({ name: f.name, items: parseRss(await get(f.url, 'text') as string) })));
    const base = await news().catch(() => ({ papers: [] as { name: string; items: { title: string; link: string; img: string }[] }[] }));
    const all = [...extra.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])), ...base.papers];
    const seen = new Set<string>();
    const items = all.flatMap((p) => p.items.filter((it) => STRANGE_RE.test(it.title)).map((it) => ({ title: it.title, link: it.link, img: it.img, paper: p.name })))
      .filter((it) => !seen.has(it.link) && seen.add(it.link)).slice(0, 10);
    return { at: Date.now(), items };
  });
}

// ---------- radio
const RB = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://fi1.api.radio-browser.info', 'https://nl1.api.radio-browser.info'];
const RADIO_SETS: Record<string, string> = {
  vn: 'countrycode=VN',
  // Vietnamese-language stations anywhere (VN, Little Saigon…), music only: news/talk dropped below
  vnmusic: 'language=vietnamese',
  lofi: 'tag=lofi',
  jazz: 'tag=jazz',
  acoustic: 'tag=acoustic',
  // live football commentary: VOV (tường thuật các trận đội tuyển) first, then sports talk stations
  sport: 'name=VOV|tag=football|tag=sports|tag=sport',
};
interface RBStation { name: string; url_resolved: string; favicon: string; tags: string; codec: string; bitrate: number; hls: number; lastcheckok: number; stationuuid: string }
async function radio(set: string) {
  const q = RADIO_SETS[set]; if (!q) throw new Error('unknown set');
  return cached(`radio:${set}`, 60 * 60_000, async () => {
    let list: RBStation[] | null = null;
    for (const host of RB) {
      try {
        // a set may be several searches joined by "|", merged in order
        const parts = await Promise.all(q.split('|').map((one) => get(`${host}/json/stations/search?${one}&hidebroken=true&order=clickcount&reverse=true&limit=${q.includes('|') ? 25 : 60}`) as Promise<RBStation[]>));
        list = parts.flat(); break;
      } catch { /* next mirror */ }
    }
    if (!list) throw new Error('radio-browser down');
    // https only (the game is served over https), and skip duplicates by name
    const seen = new Set<string>();
    if (set === 'vnmusic') list = list.filter((s) => !/news|talk|tin t|thời sự|thoi su|giao thông|giao thong|religio|phật|công giáo|kinh thánh/i.test(`${s.tags} ${s.name}`));
    return list.filter((s) => s.lastcheckok && /^https:\/\//.test(s.url_resolved) && !seen.has(s.name.trim().toLowerCase()) && seen.add(s.name.trim().toLowerCase()))
      .slice(0, 24)
      .map((s) => ({ id: s.stationuuid, name: s.name.trim().slice(0, 60), url: s.url_resolved, hls: !!s.hls || /\.m3u8(\?|$)/.test(s.url_resolved), tags: s.tags.split(',').slice(0, 3).join(', '), bitrate: s.bitrate }));
  });
}

// ---------- royalty-free music (Creative Commons tracks on Jamendo)
interface JTrack { id: string; name: string; artist_name: string; audio: string; duration: number; license_ccurl: string; shareurl: string; audiodownload_allowed?: boolean }
const MUSIC_TAGS = ['lofi', 'chillout', 'acoustic', 'jazz', 'piano', 'vietnamese'];
async function music(tag: string) {
  const id = process.env.JAMENDO_CLIENT_ID;
  if (!id) return { needsKey: true, tracks: [] };
  if (!MUSIC_TAGS.includes(tag)) throw new Error('unknown tag');
  return cached(`music:${tag}`, 60 * 60_000, async () => {
    // Vietnamese artists on Jamendo are few: search loosely by tag and text instead of an exact tag
    const q = tag === 'vietnamese' ? 'fuzzytags=vietnamese+vietnam+asian&search=vietnam' : `tags=${tag}`;
    const j = await get(`https://api.jamendo.com/v3.0/tracks/?client_id=${encodeURIComponent(id)}&format=json&limit=30&${q}&order=popularity_total&audioformat=mp32&include=licenses`) as { results: JTrack[] };
    return { needsKey: false, tracks: j.results.filter((t) => /^https:\/\//.test(t.audio)).map((t) => ({ id: t.id, name: t.name.slice(0, 80), artist: t.artist_name.slice(0, 60), url: t.audio, dur: t.duration, license: t.license_ccurl, page: t.shareurl })) };
  });
}

// ---------- football (ESPN public site API)
interface EStatus { type: { state: string; detail: string; shortDetail?: string } }
interface EEvent { id?: string; date: string; name: string; status?: EStatus; competitions: { status?: EStatus; competitors: { homeAway: string; score?: string | { displayValue?: string; value?: number }; team: { displayName: string; shortDisplayName?: string; logo?: string; logos?: { href: string }[] } }[]; venue?: { fullName?: string } }[]; league?: { name?: string }; season?: { displayName?: string } }
export function toMatch(e: EEvent, league: string) {
  const c = e.competitions?.[0];
  const side = (h: string) => c?.competitors.find((x) => x.homeAway === h);
  const score = (s: unknown): string => {
    if (s === null || s === undefined) return '';
    if (typeof s === 'object') { const o = s as { displayValue?: string; value?: number }; return o.displayValue ?? (typeof o.value === 'number' ? String(o.value) : ''); }
    return String(s);
  };
  // the scoreboard puts status on the event, a team's schedule puts it on the competition
  const st = e.status ?? c?.status;
  const home = side('home'), away = side('away');
  // crest for clubs, flag for national teams (ESPN serves both as the team logo)
  const logo = (t?: { logo?: string; logos?: { href: string }[] }) => { const u = t?.logo ?? t?.logos?.[0]?.href ?? ''; return /^https:\/\//.test(u) ? u : ''; };
  return {
    at: Date.parse(e.date), league,
    home: home?.team.shortDisplayName ?? home?.team.displayName ?? '?', away: away?.team.shortDisplayName ?? away?.team.displayName ?? '?',
    hs: score(home?.score), as: score(away?.score), hl: logo(home?.team), al: logo(away?.team),
    state: st?.type?.state ?? 'pre', // pre | in | post
    detail: st?.type?.shortDetail ?? st?.type?.detail ?? '',
    id: e.id ?? '',
  };
}
// Asian Cup 2027 group E, as published by AFC on 26/10/2026 (Vietnam time). Used only until ESPN lists them.
const vnTime = (s: string) => Date.parse(`${s}:00+07:00`);
const KNOWN_VN = [
  { at: vnTime('2027-01-11T20:30'), home: 'Vietnam', away: 'UAE' },
  { at: vnTime('2027-01-15T17:30'), home: 'Vietnam', away: 'Hàn Quốc' },
  { at: vnTime('2027-01-20T20:30'), home: 'Vietnam', away: 'Yemen' },
].map((m) => ({ ...m, league: 'Asian Cup 2027 · bảng E', hs: '', as: '', hl: '', al: '', state: 'pre', detail: '', id: '' }));
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');
const LEAGUES: Record<string, { code: string; name: string }> = {
  epl: { code: 'eng.1', name: 'Ngoại hạng Anh' },
  ucl: { code: 'uefa.champions', name: 'Cúp C1 châu Âu' },
  laliga: { code: 'esp.1', name: 'La Liga' },
};
async function football(which: string) {
  return cached(`fb:${which}`, 5 * 60_000, async () => {
    if (which === 'vn') {
      // Vietnam national team (ESPN team id 7349): recent results + upcoming fixtures
      const [past, next] = await Promise.all([
        get('https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/7349/schedule') as Promise<{ events?: EEvent[] }>,
        get('https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/7349/schedule?fixture=true') as Promise<{ events?: EEvent[] }>,
      ]);
      const name = (e: EEvent) => e.league?.name ?? e.season?.displayName ?? 'Đội tuyển';
      const all = [...(past.events ?? []), ...(next.events ?? [])].map((e) => toMatch(e, name(e)));
      const uniq = new Map(all.map((m) => [`${m.at}${m.home}`, m]));
      const sorted = [...uniq.values()].sort((a, b) => a.at - b.at);
      const now = Date.now();
      let upcoming = sorted.filter((m) => m.at >= now - 3 * 3600_000 && m.state !== 'post');
      // ESPN often lists a team's next tournament late; fall back to fixtures already announced by AFC
      if (!upcoming.length) upcoming = KNOWN_VN.filter((m) => m.at >= now - 3 * 3600_000);
      const recent = sorted.filter((m) => m.state === 'post' || m.at < now - 3 * 3600_000).slice(-3).reverse();
      // a finished match that came without a score: ask ESPN's match summary for it
      await Promise.all(recent.map(async (m) => {
        if (m.state === 'pre') m.state = 'post';
        if ((m.hs && m.as) || !m.id) return;
        try {
          const sum = await get(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=${m.id}`) as { header?: { competitions?: { competitors?: { homeAway: string; score?: string }[] }[] } };
          const cs = sum.header?.competitions?.[0]?.competitors ?? [];
          m.hs = String(cs.find((x) => x.homeAway === 'home')?.score ?? ''); m.as = String(cs.find((x) => x.homeAway === 'away')?.score ?? '');
        } catch { /* keep it blank */ }
      }));
      return { title: 'Đội tuyển Việt Nam', upcoming, recent, matches: [...upcoming, ...recent] };
    }
    const L = LEAGUES[which]; if (!L) throw new Error('unknown league');
    // ESPN's soccer scoreboard answers one day at a time (a date range is refused), so ask for each day
    const days = Array.from({ length: 11 }, (_, i) => ymd(new Date(Date.now() + (i - 2) * 86400_000)));
    const res = await Promise.allSettled(days.map((d) => get(`https://site.api.espn.com/apis/site/v2/sports/soccer/${L.code}/scoreboard?dates=${d}`) as Promise<{ events?: EEvent[] }>));
    const events = res.flatMap((r) => (r.status === 'fulfilled' ? r.value.events ?? [] : []));
    if (!events.length && res.every((r) => r.status === 'rejected')) throw new Error('espn down');
    const uniq = new Map(events.map((e) => [`${e.date}${e.name}`, e]));
    return { title: L.name, matches: [...uniq.values()].map((e) => toMatch(e, L.name)).sort((a, b) => a.at - b.at).slice(0, 40) };
  });
}

// ---------- xổ số kiến thiết: results by region from xskt.com.vn RSS; the weekly schedule is read off the recent draws
const LOTTO = [
  { id: 'mn', name: 'Miền Nam', time: '16:15', url: 'https://xskt.com.vn/rss-feed/mien-nam-xsmn.rss' },
  { id: 'mt', name: 'Miền Trung', time: '17:15', url: 'https://xskt.com.vn/rss-feed/mien-trung-xsmt.rss' },
  { id: 'mb', name: 'Miền Bắc', time: '18:15', url: 'https://xskt.com.vn/rss-feed/mien-bac-xsmb.rss' },
];
export function parseLotto(xml: string) {
  const draws: { date: string; weekday: string; provinces: { name: string; prizes: [string, string[]][] }[] }[] = [];
  const seen = new Set<string>();
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/g)) {
    const tag = (t: string) => { const x = m[0].match(new RegExp(`<${t}\\b[^>]*>([\\s\\S]*?)</${t}>`)); return x ? unxml(x[1]) : ''; };
    const title = tag('title'), desc = tag('description');
    const d = title.match(/(\d{1,2}\/\d{1,2})(?:\/\d{4})?\s*\(([^)]+)\)/);
    if (!d || seen.has(d[1])) continue;
    seen.add(d[1]);
    const blocks = desc.includes('[') ? [...desc.matchAll(/\[([^\]]+)\]([^[]*)/g)].map((b) => [b[1].trim(), b[2]] as const) : [['', desc] as const];
    const provinces = blocks.map(([name, body]) => {
      const prizes: [string, string[]][] = [];
      for (const p of body.matchAll(/(ĐB|\d)\s*:\s*([\d\s-]+?)(?=\s*(?:ĐB|\d)\s*:|$)/g)) prizes.push([p[1], p[2].split('-').map((x) => x.trim()).filter(Boolean)]);
      return { name, prizes };
    }).filter((p) => p.prizes.length);
    if (provinces.length) draws.push({ date: d[1], weekday: d[2].trim(), provinces });
    if (draws.length >= 8) break;
  }
  return draws;
}
async function lottery() {
  return cached('lotto', 15 * 60_000, async () => {
    const res = await Promise.allSettled(LOTTO.map(async (r) => ({ id: r.id, name: r.name, time: r.time, draws: parseLotto(await get(r.url, 'text') as string) })));
    const regions = res.flatMap((r) => (r.status === 'fulfilled' && r.value.draws.length ? [r.value] : []));
    if (!regions.length) throw new Error('no lottery data');
    return { regions };
  });
}

// GET /api/news, /api/radio?set=vn, /api/music?tag=lofi, /api/football?l=vn|epl|ucl|laliga
// public rooms for the map come from the game server itself
let listRooms: () => unknown[] = () => [];
export function setRoomLister(f: () => unknown[]) { listRooms = f; }

export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const u = new URL(req.url ?? '/', 'http://x');
  if (!u.pathname.startsWith('/api/')) return false;
  const send = (code: number, body: unknown) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=120' });
    res.end(JSON.stringify(body));
  };
  try {
    switch (u.pathname) {
      case '/api/rooms': res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify(listRooms())); return true;
      case '/api/news': send(200, await news()); break;
      case '/api/radio': send(200, await radio(u.searchParams.get('set') ?? 'vn')); break;
      case '/api/music': send(200, await music(u.searchParams.get('tag') ?? 'lofi')); break;
      case '/api/lottery': send(200, await lottery()); break;
      case '/api/strange': send(200, await strange()); break;
      case '/api/football': send(200, await football(u.searchParams.get('l') ?? 'vn')); break;
      default: send(404, { error: 'not found' });
    }
  } catch (e) {
    send(502, { error: 'source unavailable' });
    console.warn('api', u.pathname, (e as Error).message);
  }
  return true;
}
