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
  cam?: boolean; // camera bubble on
  f?: string; // look code: skin, hair style, hair colour, eyes, nose, mouth, accessory (see FACE_RE)
}
// 7 characters, one per part; each is the option index as a base-36 digit
export const FACE_RE = /^[0-9a-z]{7}$/;

// client -> server
export type ClientMsg =
  | { t: 'join'; room: string; n: string; c: string; f?: string; tok?: string } // tok: random id kept in the browser, for kicks
  | { t: 'look'; f: string; c: string }
  | { t: 'rtc'; to: string; data: unknown } // WebRTC signalling for camera bubbles, relayed to one person
  | { t: 'cam'; on: boolean }
  | { t: 'room_pub'; on: boolean; name: string; city: string; lat: number; lon: number } // host: show the room on the map
  | { t: 'knock'; id: string } // ask to join a public room (by its public id)
  | { t: 'knock_ans'; kid: string; ok: boolean } // host: let them in or not
  | { t: 'kick'; id: string } // host: ask someone to leave
  | { t: 'note_add'; text: string; color: string }
  | { t: 'note_del'; id: string }
  | { t: 'book'; table: number; at: number; note: string }
  | { t: 'book_del'; id: string }
  | { t: 'cat'; act: 'feed' | 'pet' | 'play' }
  | { t: 'treat'; to: string; dr: number } // buy someone a drink
  | { t: 'merge'; a: number; b: number | null } // push table b next to table a (null: split a off)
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
  | { t: 'game_act'; a: unknown }
  | { t: 'yt'; op: 'load' | 'play' | 'pause' | 'seek' | 'stop' | 'ended'; id?: string; pos?: number; title?: string } // watch a YouTube video together
  | { t: 'ytq'; op: 'add' | 'vote' | 'remove'; id: string } // the song request queue on the shared screen
  | { t: 'roll'; seed: number; pool: number[] } // open the food box: everyone sees the same reel (seeded)
  | { t: 'poll'; op: 'new'; q: string; opts: string[] } | { t: 'poll'; op: 'vote'; i: number } | { t: 'poll'; op: 'close' };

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
  | { t: 'yt'; v: YtState | null; now: number; by?: string; op?: string }
  | { t: 'roll'; by: string; seed: number; pool: number[] }
  | { t: 'ytq'; list: YtReq[] }
  | { t: 'poll'; poll: Poll | null }
  | { t: 'error'; code: 'full' | 'bad_room' | 'bad_name' | 'rate' | 'seat_taken' | 'rps_alone' | 'rps_busy' | 'rps_not_seated' | 'photo_busy' | 'photo_not_seated' | 'game_busy' | 'game_need_more' | 'game_not_seated' | 'voice_bad' | 'banned' | 'knock_gone' | 'knock_wait' | 'knock_here' | 'book_taken' }
  | { t: 'voice_ok'; n: number }
  | { t: 'rtc'; from: string; data: unknown }
  | { t: 'knock'; kid: string; n: string } // to the host
  | { t: 'knock_res'; ok: boolean; room?: string; name: string } // to the visitor
  | { t: 'kicked' }
  | { t: 'notes'; list: Note[] }
  | { t: 'bookings'; list: Booking[] }
  | { t: 'cat'; cat: CatState; by?: string; act?: string; res?: string }
  | { t: 'treat'; from: string; to: string; dr: number }
  | { t: 'tables'; merges: [number, number][] }
  | { t: 'room_info'; pub: { id: string; on: boolean; name: string; city: string } | null };
// the room's shared screen: video id, where it was (pos, seconds) at server time `at`, playing or paused
export interface YtState { id: string; title: string; by: string; pos: number; playing: boolean; at: number }
// a quick room poll; votes by player id (one each, can change)
export interface Poll { id: string; q: string; opts: string[]; votes: Record<string, number>; names: Record<string, string>; by: string; byId: string; open: boolean; at: number }
export interface YtReq { id: string; title: string; by: string; byId: string; votes: string[]; at: number }
export const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
export interface Note { id: string; n: string; text: string; color: string; at: number; by: string } // by = browser token, to let the writer remove it
export interface Booking { id: string; table: number; at: number; n: string; note: string; by: string }
export interface CatState { hunger: number; love: number; energy: number; fav: string; favN: number; fedAt: number }
export const NOTE_COLORS = ['#FFE27A', '#FFC4D6', '#BDE7C5', '#BFD7F5', '#F7C9A0'];
export interface PublicRoom { id: string; name: string; city: string; lat: number; lon: number; n: number } // how many others the clip went to

export interface PhotoPart { id: string; n: string; c: string; seat: number | null; dr: number | null; img: string | null }
export interface Photo { id: string; table: number; at: number; parts: PhotoPart[] }
export const PHOTO_IMG_MAX = 150000; // chars of a data: URL (one cut-out selfie)
export const PHOTO_COUNTDOWN_MS = 3000;

export const SEATS_PER_TABLE = 4;
export const RPS_PICK_MS = 3000;

export const ROOM_RE = /^[a-z0-9][a-z0-9-]{2,29}$/;
export const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
