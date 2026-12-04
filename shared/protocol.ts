// Shared message protocol between client and server.
// Keep this file free of imports so both sides can use it directly.

export const MAX_PLAYERS_PER_ROOM = 12;
export const SEAT_COUNT = 16;
export const MENU_COUNT = 11;

export type WeatherKind = 'sun' | 'cloud' | 'rain';

export interface RoomWeather {
  kind: WeatherKind;
  tempC: number;
  city: string;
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
  | { t: 'rps_pick'; pick: RpsPick };

export type RpsPick = 'keo' | 'bua' | 'bao';

export type EmoteKind = 'wave' | 'cheers' | 'laugh';

// server -> client
export type ServerMsg =
  | { t: 'welcome'; id: string; room: string; host: boolean }
  | { t: 'snap'; players: PlayerState[]; weather: RoomWeather | null }
  | { t: 'say'; id: string; text: string }
  | { t: 'emo'; id: string; k: EmoteKind }
  | { t: 'rps_round'; table: number; ids: string[]; ms: number; round: number }
  | { t: 'rps_result'; table: number; picks: Record<string, RpsPick>; losers: string[]; payer: string | null; draw: boolean }
  | { t: 'error'; code: 'full' | 'bad_room' | 'bad_name' | 'rate' | 'seat_taken' | 'rps_alone' | 'rps_busy' | 'rps_not_seated' };

export const SEATS_PER_TABLE = 4;
export const RPS_PICK_MS = 5000;

export const ROOM_RE = /^[a-z0-9][a-z0-9-]{2,29}$/;
export const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
