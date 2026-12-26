import type { Room } from './room.ts';

/** Fill the busiest playable match first. A disconnected player keeps their place during the room's reconnect grace. */
export function fullest(rooms: Iterable<Room>, game: string, from?: Room) {
  const group = from?.population ?? 1;
  let best: Room | undefined;
  for (const r of rooms) {
    if (!r.playlist || r.game?.info.id !== game || !r.accepting || r.players.length + group > r.playlist.capacity)
      continue;
    if (from && (r.population < group || !r.follows(from))) continue;
    if (!best || r.population > best.population) best = r;
  }
  return best;
}
