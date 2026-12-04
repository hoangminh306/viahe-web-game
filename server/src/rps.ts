// Oẳn tù tì: everyone at one table throws; losers drop out, winners play again until one champion is left.
import { RPS_PICK_MS, type RpsPick } from '../../shared/protocol.ts';

const BEATS: Record<RpsPick, RpsPick> = { keo: 'bao', bua: 'keo', bao: 'bua' }; // kéo cắt bao, búa đập kéo, bao trùm búa
const PICKS: RpsPick[] = ['keo', 'bua', 'bao'];

export interface RpsGame {
  table: number;
  ids: string[];
  picks: Map<string, RpsPick>;
  round: number;
  timer: NodeJS.Timeout | null;
  open: boolean; // accepting picks
}

export interface RpsOutcome { picks: Record<string, RpsPick>; winners: string[]; champion: string | null; draw: boolean }

// Missing picks are filled at random so nobody can stall the table.
export function resolve(game: RpsGame): RpsOutcome {
  const picks: Record<string, RpsPick> = {};
  for (const id of game.ids) picks[id] = game.picks.get(id) ?? PICKS[Math.floor(Math.random() * 3)];
  const used = new Set(Object.values(picks));
  if (used.size !== 2) return { picks, winners: [], champion: null, draw: true }; // all same, or all three shapes
  const [a, b] = [...used];
  const winning = BEATS[a] === b ? a : b;
  const winners = game.ids.filter((id) => picks[id] === winning);
  return { picks, winners, champion: winners.length === 1 ? winners[0] : null, draw: false };
}

export const PICK_MS = RPS_PICK_MS;
export const isPick = (p: unknown): p is RpsPick => p === 'keo' || p === 'bua' || p === 'bao';
