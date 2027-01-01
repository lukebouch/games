import type { Settings } from '../protocol.ts';
import type { Room } from './room.ts';

/** What is known of a Quick Play room beyond its own thread, to choose who goes where. */
export type QuickState = {
  game: string;
  capacity: number;
  /** Everyone with a place, and how many of them are connected. */
  players: number;
  population: number;
  accepting: boolean;
  /** What it is playing, if a match is on. */
  playing?: Settings;
  /** Who can come back to their place. */
  tokens: string[];
};

export const quickState = (r: Room): QuickState => ({
  game: r.game!.info.id,
  capacity: r.playlist!.capacity,
  players: r.players.length,
  population: r.population,
  accepting: r.accepting,
  ...(r.phase === 'match' && { playing: r.settings }),
  tokens: r.players.filter(p => p.gone !== Infinity).map(p => p.token),
});

/** People who would move together, and the match they were promised next. */
export type Group = { population: number; next: Settings };

/** A move between matches must honor the playlist shown on the results screen. */
const follows = ({ playing }: QuickState, { next }: Group) =>
  !!playing && Object.entries(next).every(([key, value]) => playing[key] === value);

/** Fill the busiest playable match first. A disconnected player keeps their place during the room's reconnect grace. */
export function fullest<T extends { quick: QuickState }>(rooms: Iterable<T>, game: string, from?: Group) {
  const group = from?.population ?? 1;
  let best: T | undefined;
  for (const r of rooms) {
    const { quick } = r;
    if (quick.game !== game || !quick.accepting || quick.players + group > quick.capacity) continue;
    if (from && (quick.population < group || !follows(quick, from))) continue;
    if (!best || quick.population > best.quick.population) best = r;
  }
  return best;
}
