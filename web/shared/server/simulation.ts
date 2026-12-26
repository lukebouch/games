import { TICK } from '../protocol.ts';
import type { Connections } from './connections.ts';
import type { Monitor } from './monitor.ts';
import { fullest } from './quick.ts';
import type { Room } from './room.ts';

/** How often it looks whether a tick is due. */
const LOOK_MS = 4;
/** The most time it makes up for after a stall, in seconds. */
const MOST_OWED = 0.1;

/** Moves every room on by TICK, as often as it is due. Gives back what stops it. */
export function simulate(connections: Connections, monitor?: Monitor) {
  const { rooms, traffic } = connections;
  let last = performance.now();
  let owed = 0;

  function step() {
    const started = monitor ? performance.now() : 0;
    for (const room of rooms.values()) {
      const before = monitor ? performance.now() : 0;
      try {
        letIdleGo(room, connections);
        if (room.playlist) regroup(room, connections);
        room.tick();
      } catch (e) {
        connections.shut(room, e);
        continue;
      }
      monitor?.roomStep(room, performance.now() - before);
      rooms.closeIfEmpty(room);
    }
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

function letIdleGo(room: Room, connections: Connections) {
  for (const p of room.players) {
    if (p.connected && room.idle(p)) connections.dismiss(room, p);
  }
}

/** Only move a whole group between matches. Never split one up or interrupt play. */
function regroup(room: Room, { rooms, transfers }: Connections) {
  if (!room.rotating || !room.population || room.population !== room.players.length) return;
  const target = fullest(rooms.values(), room.game!.info.id, room);
  if (!target) return;
  for (const p of room.players) transfers.get(p)?.(target);
}
