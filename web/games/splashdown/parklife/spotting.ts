// Whoever has been spotted from afar, through a viewfinder or from up under a kite. Their whole side is told.
import { eyeOf } from '../fight/guns.ts';
import { ticks } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { sees } from '../../../engine/world.ts';
import { jumper, type Host } from '../parts.ts';
import { DOWNWIND } from '../skies/today.ts';
import { FAR, KITE, MARKED, SPOTTED } from './stand.ts';

export const isFoe = (host: Host, p: Player, o: Player) => o !== p && o.alive && !(host.teams && o.team === p.team);

export class Spotting {
  /** Whoever each side has spotted, and until when. */
  private readonly sides = new Map<number, Map<number, number>>();
  private readonly host: Host;
  constructor(host: Host) {
    this.host = host;
  }
  /** A side is a team, or whoever is on their own. */
  private sideOf(p: Player) {
    return this.host.teams ? p.team : 1000 + p.id;
  }
  private mark(p: Player, o: Player) {
    const side = this.sideOf(p);
    const spotted = this.sides.get(side) ?? new Map<number, number>();
    spotted.set(o.id, this.host.ticks + ticks(MARKED));
    this.sides.set(side, spotted);
  }
  /** Whoever of the other side is near the middle of what they look at. */
  look(p: Player) {
    const { host } = this;
    const b = p.body;
    const eye = eyeOf(b);
    const flat = Math.cos(p.pitch);
    const dx = -Math.sin(p.yaw) * flat;
    const dy = Math.sin(p.pitch);
    const dz = -Math.cos(p.yaw) * flat;
    for (const o of host.players) {
      if (!isFoe(host, p, o) || jumper(o).aboard) continue;
      const x = o.body.x - b.x;
      const y = o.body.y + 1.1 - eye;
      const z = o.body.z - b.z;
      const far = Math.hypot(x, y, z);
      if (
        far > 4 &&
        far < FAR * host.sight &&
        (x * dx + y * dy + z * dz) / far > Math.cos(SPOTTED) &&
        sees(host.world, b.x, eye, b.z, o.body.x, o.body.y + 1.1, o.body.z) &&
        !host.hid(p, { x: b.x, y: eye, z: b.z }, o)
      )
        this.mark(p, o);
    }
  }
  /** Whoever is about under a kite, and can be seen from it. */
  watch(p: Player) {
    const { host } = this;
    const b = p.body;
    const x = b.x + DOWNWIND[0] * KITE.back;
    const y = b.y + KITE.up;
    const z = b.z + DOWNWIND[1] * KITE.back;
    for (const o of host.players) {
      if (
        isFoe(host, p, o) &&
        !jumper(o).aboard &&
        Math.hypot(o.body.x - b.x, o.body.z - b.z) < KITE.sees &&
        sees(host.world, x, y, z, o.body.x, o.body.y + 1.6, o.body.z) &&
        !host.hid(p, { x, y, z }, o)
      )
        this.mark(p, o);
    }
  }
  tick() {
    for (const spotted of this.sides.values()) {
      for (const [id, till] of spotted) {
        if (this.host.ticks >= till || !this.host.find(id)?.alive) spotted.delete(id);
      }
    }
  }
  /** Whoever their side has spotted, or undefined if that is nobody. */
  by(p: Player): number[] | undefined {
    const spotted = this.sides.get(this.sideOf(p));
    return spotted?.size ? [...spotted.keys()] : undefined;
  }
}
