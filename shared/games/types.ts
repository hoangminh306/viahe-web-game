// A table game is a plain state object plus rules that mutate it. The server runs it for real rooms;
// the client runs the same rules offline (preview) with NPC players.
export type GameKind = 'baucua' | 'caro' | 'noitu' | 'hockey' | 'dovui' | 'oanquan' | 'cotuong' | 'tienlen' | 'covua' | 'veve' | 'loto' | 'dacau';

export interface BaseState {
  kind: GameKind;
  players: string[];
  over: boolean;
  winner: string | null;
  v: number; // bumped on every change so hosts know when to broadcast
}

export interface Engine<S extends BaseState> {
  kind: GameKind;
  title: string;
  minPlayers: number;
  maxPlayers: number;
  init(players: string[], now: number): S;
  act(s: S, id: string, a: unknown, now: number): void;
  tick(s: S, now: number, dt: number): void;
  view?(s: S, id: string): S; // what one player may see, when hands are secret
  hz: number; // how often a running game should be broadcast even without actions (0 = only on change)
}

export const obj = (a: unknown): Record<string, unknown> => (a && typeof a === 'object' ? (a as Record<string, unknown>) : {});
