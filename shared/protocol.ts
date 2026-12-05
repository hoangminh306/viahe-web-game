// Shared message protocol between client and server.
// Only type imports from ./games so both sides can use it directly.
import type { GameKind, BaseState } from './games/types.ts';
export type { GameKind, BaseState };

export const MAX_PLAYERS_PER_ROOM = 12;
export const SEAT_COUNT = 16;
export const MENU_COUNT = 13;

export type WeatherKind = 'sun' | 'cloud' | 'rain';

export interface RoomWeather {
  kind: WeatherKind;
  tempC: number;
  city: string;
  code?: number; // WMO weather code, for a finer label
}

// Short Vietnamese sky label; at night "sun" becomes a clear sky.
export function skyLabel(w: RoomWeather, night: boolean): string {
  const c = w.code;
  if (c === undefined) return w.kind === 'rain' ? 'Mưa' : w.kind === 'cloud' ? 'Nhiều mây' : night ? 'Trời quang' : 'Nắng';
  if (c === 0) return night ? 'Trời quang' : 'Nắng';
  if (c === 1) return night ? 'Ít mây' : 'Nắng nhẹ';
  if (c === 2) return 'Có mây';
  if (c === 3) return 'Âm u';
  if (c === 45 || c === 48) return 'Sương mù';
  if (c >= 51 && c <= 57) return 'Mưa phùn';
  if (c >= 80 && c <= 82) return 'Mưa rào';
  if (c >= 95) return 'Dông';
  if (c >= 61 && c <= 67) return 'Mưa';
  return w.kind === 'rain' ? 'Mưa' : 'Nhiều mây';
}

export interface PlayerState {
  id: string;
  n: string; // name
  c: string; // shirt colour #rrggbb
  x: number;
  y: number;
  tx: number;
  ty: number;
  seat: number | null;
  dr: number | null; // drink index in MENU
}

// client -> server
export type ClientMsg =
  | { t: 'join'; room: string; n: string; c: string }
  | { t: 'move'; x: number; y: number; tx: number; ty: number; seat: number | null }
  | { t: 'drink'; dr: number | null }
  | { t: 'say'; text: string }
  | { t: 'emo'; k: EmoteKind }
  | { t: 'weather'; w: RoomWeather }
  | { t: 'rps_start' }
  | { t: 'rps_pick'; pick: RpsPick }
  | { t: 'photo_start' }
  | { t: 'photo_part'; session: string; img: string | null }
  | { t: 'voice'; audio: string; text: string; ms: number }
  | { t: 'radio'; url: string; title: string; credit?: string } // url '' turns the café speaker off
  | { t: 'game_start'; kind: GameKind }
  | { t: 'game_act'; a: unknown };

export type RpsPick = 'keo' | 'bua' | 'bao';

export const EMOJIS = ['heart', 'haha', 'wow', 'sad', 'angry', 'like', 'party', 'fire', 'coffee', 'clap'] as const;
export type EmojiKey = (typeof EMOJIS)[number];
export const ARRIVALS = ['arr_xeom', 'arr_xemay', 'arr_dibo'] as const; // how someone got to the café
export type ArrivalKind = (typeof ARRIVALS)[number];
export type EmoteKind = 'wave' | 'cheers' | 'laugh' | EmojiKey | ArrivalKind;
export const isEmote = (k: unknown): k is EmoteKind => k === 'wave' || k === 'cheers' || k === 'laugh' || (EMOJIS as readonly unknown[]).includes(k) || (ARRIVALS as readonly unknown[]).includes(k);

export const VOICE_MAX_MS = 15000;
export const VOICE_AUDIO_MAX = 180000; // chars of the audio data: URL
export const AUDIO_RE = /^data:audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|wav);base64,[A-Za-z0-9+/=]+$/;
// Browsers write the codec differently ("; codecs=opus", 'codecs="mp4a.40.2"'…); keep only the container.
export const normAudio = (d: string) => d.replace(/^data:audio\/([a-z0-9-]+)[^,]*?;base64,/i, (_, t: string) => `data:audio/${t.toLowerCase()};base64,`);

// server -> client
export type ServerMsg =
  | { t: 'welcome'; id: string; room: string; host: boolean }
  | { t: 'snap'; players: PlayerState[]; weather: RoomWeather | null }
  | { t: 'say'; id: string; text: string }
  | { t: 'emo'; id: string; k: EmoteKind }
  | { t: 'rps_round'; table: number; ids: string[]; ms: number; round: number }
  | { t: 'rps_result'; table: number; picks: Record<string, RpsPick>; winners: string[]; champion: string | null; draw: boolean }
  | { t: 'photo_call'; session: string; table: number; ids: string[]; ms: number }
  | { t: 'photo'; photo: Photo }
  | { t: 'photos'; list: Photo[] }
  | { t: 'voice'; id: string; audio: string; text: string; ms: number }
  | { t: 'radio'; by: string; url: string; title: string; credit: string }
  | { t: 'game'; table: number; state: BaseState | null; now: number }
  | { t: 'error'; code: 'full' | 'bad_room' | 'bad_name' | 'rate' | 'seat_taken' | 'rps_alone' | 'rps_busy' | 'rps_not_seated' | 'photo_busy' | 'photo_not_seated' | 'game_busy' | 'game_need_more' | 'game_not_seated' | 'voice_bad' }
  | { t: 'voice_ok'; n: number }; // how many others the clip went to

export interface PhotoPart { id: string; n: string; c: string; seat: number | null; dr: number | null; img: string | null }
export interface Photo { id: string; table: number; at: number; parts: PhotoPart[] }
export const PHOTO_IMG_MAX = 150000; // chars of a data: URL (one cut-out selfie)
export const PHOTO_COUNTDOWN_MS = 3000;

export const SEATS_PER_TABLE = 4;
export const RPS_PICK_MS = 3000;

export const ROOM_RE = /^[a-z0-9][a-z0-9-]{2,29}$/;
export const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
