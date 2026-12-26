// The server's side of the sea: who is in it, who has run out of breath, and robots, who only ever want to get out of
// it.
import * as K from '../fight/messages.ts';
import { fits } from '../../../engine/body.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import { clamp } from '../../../kit/math.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { BELOW, ashoreIn, covered, stranded, towards } from './ashore.ts';
import { seaAt } from './surface.ts';
import { FIN_ON, LAST, TANK_ON, breathe } from './swim.ts';

export type Told = {
  /** Who is swimming, two numbers each: their id, and 1 if they are under water. */
  swimmers: number[];
  /** Who wears something to dive with, two numbers each: their id, and TANK_ON and FIN_ON added up. */
  divers: number[];
};
/** A robot on its way out: what it makes for, and where it was a while ago, to tell when it gets nowhere. */
type Way = {
  yaw: number;
  x: number;
  z: number;
  since: number;
  /** Ticks of trying another way, and which. */ veer: number;
  by: number;
  /** The breath it had a tick ago. */ breath: number;
};
/**
 * Ticks between looks at whether a robot is getting anywhere, how far it should have got, and for how long it then
 * tries another way.
 */
const CHECK = 90;
const GOT = 0.8;
const VEER = 50;
/** Ticks of breath it gets back before it goes down again, if it ran short of it. */
const FILL = 600;
/** How fast it turns, in radians a tick. */
const TURN = 0.09;

export function diving(host: Host): Part {
  const w = host.world;
  const ways = new Map<number, Way>();
  function steps(p: Player): Step[] | null {
    const b = jumper(p);
    const had = ways.get(p.id);
    // On a ladder or over an edge it carries on until it stands somewhere.
    const wading = b.ground && b.wade && !b.swim;
    const sea = b.swim || had || wading ? ashoreIn(w, host.guide) : null;
    if (!b.swim && !(had && !b.ground) && !(wading && sea && stranded(w, sea, b.x, b.z))) {
      if (had) ways.delete(p.id);
      return null;
    }
    const y = had ?? { yaw: p.yaw, x: b.x, z: b.z, since: host.ticks, veer: 0, by: 0, breath: Infinity };
    // Under a dock it keeps down until it is out from under the edge, however much room there is to stand up where it
    // is.
    const low = (b.crouch && !fits(w, b.x, b.y, b.z)) || (!!b.swim && !!sea && covered(w, sea, b.x, b.z));
    const to = sea && towards(w, sea, b.x, b.z, low);
    // Short of breath, with its head in what air there is beneath the boards or on the way up to it, it fills its lungs
    // first.
    const breath = b.breath ?? Infinity;
    const fill = breath < FILL && breath >= y.breath;
    const down = low && !fill && b.y > (seaAt(w, b.x, b.z, b.tide)?.y ?? Infinity) - BELOW;
    y.breath = breath;
    // Out from under it they come up before they go on, or the way round a corner of it leads them back beneath.
    const up = !low && !!b.swim?.under && !!to;
    ways.set(p.id, y);
    if (host.ticks - y.since > CHECK) {
      if (Math.hypot(b.x - y.x, b.z - y.z) < GOT) {
        y.veer = VEER;
        y.by = (host.rnd() < 0.5 ? -1 : 1) * (0.8 + host.rnd());
      }
      y.x = b.x;
      y.z = b.z;
      y.since = host.ticks;
    }
    if (to) y.yaw = Math.atan2(b.x - to.x, b.z - to.z);
    const go = y.yaw + (y.veer > 0 ? (y.veer--, y.by) : 0);
    const off = Math.atan2(Math.sin(go - p.yaw), Math.cos(go - p.yaw));
    const yaw = p.yaw + clamp(off, -TURN, TURN);
    const a = go - yaw;
    // Now and then a hop, for whatever only hangs over the water.
    const hop = !low && to?.there && host.ticks % 60 < 6 && !b.climb && Math.hypot(b.x - to.x, b.z - to.z) < 2.5;
    return [
      {
        seq: 1,
        k: K.tidy({
          ...K.IDLE,
          yaw,
          fwd: Math.cos(a),
          side: -Math.sin(a),
          b: K.holding(p.weapon.gun) | (down ? K.CROUCH : up || hop ? K.JUMP : 0),
        }),
      },
    ];
  }
  return {
    steps,
    // Whoever is driven or carried somewhere gets their breath back too, which only the way they move now would do.
    moved(p) {
      const b = jumper(p);
      if (b.breath !== undefined && !b.swim && (b.drive || b.seat || b.rail)) breathe(b, false);
    },
    tick() {
      for (const p of host.players) {
        if (p.alive && (jumper(p).breath ?? 0) <= -LAST) host.drown(p);
      }
    },
    out(p) {
      ways.delete(p.id);
    },
    view() {
      const swimmers: number[] = [];
      const divers: number[] = [];
      for (const p of host.players) {
        if (p.alive) {
          const { swim, drive, seat, rail, scuba, fins } = jumper(p);
          if (scuba || fins) divers.push(p.id, (scuba ? TANK_ON : 0) + (fins ? FIN_ON : 0));
          if (swim && !drive && !seat && !rail) swimmers.push(p.id, swim.under ? 1 : 0);
        }
      }
      return { swimmers, divers };
    },
  };
}
