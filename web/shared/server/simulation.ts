import { spare, startTick } from '../../kit/spare.ts';
import { TICK } from '../protocol.ts';
import type { RoomHost } from './host.ts';
import type { Room } from './room.ts';

/** How often it looks whether a tick is due. */
const LOOK_MS = 4;
/** The most time it makes up for after a stall, in seconds. */
const MOST_OWED = 0.1;

/** Moves every room of this thread on by TICK, as often as it is due. Gives back what stops it. */
export function simulate(host: RoomHost) {
  const { rooms, traffic, monitor } = host;
  let last = performance.now();
  let owed = 0;

  function step() {
    const endTick = startTick();
    const started = performance.now();
    for (const room of inTurn(rooms.values())) {
      const before = monitor ? performance.now() - spare.used : 0;
      try {
        letIdleGo(room, host);
        if (room.playlist && !host.regroup(room)) continue;
        room.tick(performance.now() - started);
        host.quickChanged(room);
      } catch (e) {
        host.shut(room, e);
        continue;
      }
      // Slow work may have been for another room, so it only counts for the thread.
      monitor?.roomStep(room, performance.now() - spare.used - before);
      rooms.closeIfEmpty(room);
    }
    endTick();
    monitor?.step(performance.now() - started);
  }

  const timer = setInterval(() => {
    const now = performance.now();
    owed = Math.min(MOST_OWED, owed + (now - last) / 1000);
    last = now;
    for (; owed >= TICK; owed -= TICK, traffic?.nextTick()) step();
  }, LOOK_MS);
  return () => clearInterval(timer);
}

/**
 * Matches first, so that everyone in them has been told what is new before a room that waits does any work for its next
 * match.
 */
export function inTurn(rooms: Iterable<Room>): Room[] {
  const all = [...rooms];
  return [...all.filter(r => r.phase === 'match'), ...all.filter(r => r.phase !== 'match')];
}

function letIdleGo(room: Room, { playing }: RoomHost) {
  for (const p of room.players) {
    if (p.connected && room.idle(p)) playing.get(p)?.dismiss();
  }
}
