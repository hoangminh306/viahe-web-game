// Real weather from Open-Meteo (free, no key). Falls back to a simulated sky when offline.
import type { WeatherKind, RoomWeather } from '../../shared/protocol';
import { CITIES } from './config';

export interface Place { name: string; lat: number; lon: number }

// WMO weather codes -> the three skies the game draws.
export function kindFromCode(code: number): WeatherKind {
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return 'rain';
  if (code <= 1) return 'sun';
  return 'cloud';
}

export async function fetchWeather(p: Place): Promise<RoomWeather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,weather_code,precipitation,cloud_cover&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`open-meteo ${res.status}`);
  const data = await res.json();
  let code = Number(data.current.weather_code);
  const mm = Number(data.current.precipitation ?? 0), cloud = Number(data.current.cloud_cover ?? 50);
  // The forecast model often says "drizzle / light rain" over the tropics while nothing is falling.
  // Only show rain when rain is actually measured right now; otherwise go by the cloud cover.
  if (kindFromCode(code) === 'rain' && mm < 0.1) code = cloud < 25 ? 1 : cloud < 70 ? 2 : 3;
  return { kind: kindFromCode(code), tempC: Math.round(Number(data.current.temperature_2m)), city: p.name, code };
}

// Browser location, named after the nearest known city.
export function locate(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('no geolocation'));
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      let best = CITIES[0], bd = Infinity;
      for (const c of CITIES) { const d = Math.hypot(c.lat - lat, c.lon - lon); if (d < bd) { bd = d; best = c; } }
      resolve({ name: bd < 0.6 ? best.name : 'Vị trí của bạn', lat, lon });
    }, reject, { timeout: 8000, maximumAge: 30 * 60 * 1000 });
  });
}

// Deterministic fake weather per hour, used when the API cannot be reached.
export function simulated(city = 'giả lập'): RoomWeather {
  const d = new Date();
  let h = 7; for (const ch of d.toDateString() + d.getHours()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = h % 100;
  const kind: WeatherKind = r < 22 ? 'rain' : r < 50 ? 'cloud' : 'sun';
  const hour = d.getHours() + d.getMinutes() / 60;
  let t = 27 + 5 * Math.max(0, Math.sin(((hour - 8) / 12) * Math.PI));
  if (kind === 'rain') t -= 3;
  return { kind, tempC: Math.round(t), city };
}

// 0 at day, up to 0.55 at night, eased at dusk and dawn (viewer's local clock).
export function darkness(date = new Date()): number {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 19 || h < 5) return 0.55;
  if (h >= 17.5) return ((h - 17.5) / 1.5) * 0.55;
  if (h < 6.5) return ((6.5 - h) / 1.5) * 0.55;
  return 0;
}
