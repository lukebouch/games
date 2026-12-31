// One call to the rest of your side, out of the plane as well as on the ground.
import { PING, type Control, type MapMark } from '../../engine/control.ts';
import { Pings } from '../../engine/match/pings.ts';
import { jumper, type Host, type Part } from './parts.ts';
import type { Player } from './fight/players.ts';

export function teamCalls(host: Host) {
  const pings = new Pings();
  // From a parachute or the plane, keep looking all the way down to a landing spot.
  const across = Math.hypot(host.world.w, host.world.d, 400);
  const part = {
    moved(p: Player, k: Control) {
      if (!(k.b & PING) || !host.teams) return;
      const b = jumper(p);
      pings.mark(host.world, p, host.ticks, b.air || b.aboard ? across : undefined);
    },
    // Also called before a soaked player switches sides.
    out(p: Player) {
      pings.forget(p);
    },
    view: () => ({}),
    own(id: number) {
      if (!host.teams || host.over) return {};
      const p = host.find(id);
      const ping = p && pings.for(p, host.ticks);
      return ping ? { ping } : {};
    },
  } satisfies Part;
  return {
    ...part,
    onMap(p: Player, mark: MapMark) {
      if (host.teams) pings.mark(host.world, p, host.ticks, mark);
    },
  };
}
