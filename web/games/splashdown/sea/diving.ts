// The server's side of the sea: who is in it, who has run out of breath, and robots, who only ever want to get out of it.
import * as K from '../../paintball/protocol.ts';
import { guideOf } from '../../paintball/nav.ts';
import { fits } from '../../paintball/physics.ts';
import type { Step } from '../../paintball/inbox.ts';
import type { Player } from '../../paintball/match.ts';
import { clamp } from '../../../kit/math.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { ashoreOf, towards } from './ashore.ts';
import { FIN_ON, LAST, TANK_ON, breathe } from './swim.ts';

export type Told = {
  /** Who is swimming, two numbers each: their id, and 1 if they are under water. */
  swimmers: number[];
  /** Who wears something to dive with, two numbers each: their id, and TANK_ON and FIN_ON added up. */
  divers: number[];
};
/** A robot on its way out: what it makes for, and where it was a while ago, to tell when it gets nowhere. */
type Way = { yaw: number; x: number; z: number; since: number; /** Ticks of trying another way, and which. */ veer: number; by: number };
/** Ticks between looks at whether a robot is getting anywhere, how far it should have got, and for how long it then tries another way. */
const CHECK = 90, GOT = 0.8, VEER = 50;
/** How fast it turns, in radians a tick. */
const TURN = 0.09;

export function diving(host: Host): Part {
  const w = host.world, ways = new Map<number, Way>();
  function steps(p: Player): Step[] | null {
    const b = jumper(p), had = ways.get(p.id);
    // On a ladder or over an edge it carries on until it stands somewhere.
    if (!b.swim && !(had && !b.ground)) { if (had) ways.delete(p.id); return null; }
    // Under a dock it keeps down until it is out from under the edge.
    const low = b.crouch && !fits(w, b.x, b.y, b.z);
    const guide = guideOf(w, 0), to = guide && towards(w, ashoreOf(w, guide), b.x, b.z, low), y = had ?? { yaw: p.yaw, x: b.x, z: b.z, since: host.ticks, veer: 0, by: 0 };
    ways.set(p.id, y);
    if (host.ticks - y.since > CHECK) {
      if (Math.hypot(b.x - y.x, b.z - y.z) < GOT) { y.veer = VEER; y.by = (host.rnd() < 0.5 ? -1 : 1) * (0.8 + host.rnd()); }
      y.x = b.x; y.z = b.z; y.since = host.ticks;
    }
    if (to) y.yaw = Math.atan2(b.x - to.x, b.z - to.z);
    const go = y.yaw + (y.veer > 0 ? (y.veer--, y.by) : 0), off = Math.atan2(Math.sin(go - p.yaw), Math.cos(go - p.yaw)), yaw = p.yaw + clamp(off, -TURN, TURN), a = go - yaw;
    // Now and then a hop, for whatever only hangs over the water.
    const hop = to?.there && host.ticks % 60 < 6 && !b.climb && Math.hypot(b.x - to.x, b.z - to.z) < 2.5;
    return [{ seq: 1, k: K.tidy({ ...K.IDLE, yaw, fwd: Math.cos(a), side: -Math.sin(a), b: K.holding(p.weapon.gun) | (low ? K.CROUCH : hop ? K.JUMP : 0) }) }];
  }
  return {
    steps,
    // Whoever is driven or carried somewhere gets their breath back too, which only the way they move now would do.
    moved(p) { const b = jumper(p); if (b.breath !== undefined && !b.swim && (b.drive || b.seat || b.rail)) breathe(b, false); },
    tick() { for (const p of host.players) if (p.alive && (jumper(p).breath ?? 0) <= -LAST) host.drown(p); },
    out(p) { ways.delete(p.id); },
    view() {
      const swimmers: number[] = [], divers: number[] = [];
      for (const p of host.players) if (p.alive) { const { swim, drive, seat, rail, scuba, fins } = jumper(p); if (scuba || fins) divers.push(p.id, (scuba ? TANK_ON : 0) + (fins ? FIN_ON : 0)); if (swim && !drive && !seat && !rail) swimmers.push(p.id, swim.under ? 1 : 0); }
      return { swimmers, divers };
    },
  };
}
