// The server's side of the sea: who is in it, who has run out of breath, and robots, who only ever want to get out of
// it.
import { CROUCH, IDLE, JUMP, holding, tidy, type Control } from '../fight/messages.ts';
import { fits } from '../../../engine/body.ts';
import type { Step } from '../../../engine/inbox.ts';
import type { Player } from '../fight/players.ts';
import { clamp } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { ashoreIn, covered, stranded, towards } from './ashore.ts';
import { BELOW, type Ashore } from './shoreline.ts';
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
  /** Where it was headed to clear the dock, kept until its head reaches the surface. */
  escape?: { x: number; z: number };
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

/** How near what only hangs over the water it hops for it, in metres, for how many ticks of how many. */
const HOPS = 2.5;
const HOP = 6;
const HOP_EVERY = 60;

export const diving = (host: Host): Part => new Diving(host);

class Diving implements Part {
  private readonly host: Host;
  /** The way out of each robot that is in the sea, by its id. */
  private readonly ways = new Map<number, Way>();

  constructor(host: Host) {
    this.host = host;
  }

  steps(p: Player): Step[] | null {
    const { host, ways } = this;
    const w = host.world;
    const b = jumper(p);
    const sea = b.swim || ways.has(p.id) || isWading(b) ? ashoreIn(w, host.guide) : null;
    if (!this.isAtSea(p, b, sea)) {
      ways.delete(p.id);
      return null;
    }
    const way = this.wayOf(p, b);
    const low = isBeneath(w, b, sea);
    const to = sea && towards(w, sea, b.x, b.z, low);
    const down = low && !fills(b, way) && b.y > (seaAt(w, b.x, b.z, b.tide)?.y ?? Infinity) - BELOW;
    way.breath = b.breath ?? Infinity;
    this.check(way, b);
    // The way ashore may turn straight back onto the boards. Finish rising in the opening first.
    if (low) way.escape = to ?? undefined;
    else if (!b.swim?.under) way.escape = undefined;
    const goal = way.escape ?? to;
    if (goal) way.yaw = Math.atan2(b.x - goal.x, b.z - goal.z);
    const go = way.yaw + (way.veer > 0 ? way.by : 0);
    if (way.veer > 0) way.veer--;
    // Out from under it they come up before they go on, or the way round a corner of it leads them back beneath.
    const up = !low && !!to && (!!b.swim?.under || this.hops(b, to));
    const rest = up ? JUMP : 0;
    return [{ seq: 1, k: steered(p, go, down ? CROUCH : rest) }];
  }
  /** Whether it has to get out. On a ladder or over an edge it carries on until it stands somewhere. */
  private isAtSea(p: Player, b: Jumper, sea: Ashore | null): boolean {
    if (b.swim || (this.ways.has(p.id) && !b.ground)) return true;
    return isWading(b) && !!sea && stranded(this.host.world, sea, b.x, b.z);
  }
  private wayOf(p: Player, b: Jumper): Way {
    let way = this.ways.get(p.id);
    if (!way) {
      way = { yaw: p.yaw, x: b.x, z: b.z, since: this.host.ticks, veer: 0, by: 0, breath: Infinity };
      this.ways.set(p.id, way);
    }
    return way;
  }
  /** Now and then a hop, for whatever only hangs over the water. */
  private hops(b: Jumper, to: { x: number; z: number; there: boolean }): boolean {
    if (!to.there || b.climb || this.host.ticks % HOP_EVERY >= HOP) return false;
    return Math.hypot(b.x - to.x, b.z - to.z) < HOPS;
  }
  /** Now and then sees whether it has got anywhere, and has it try another way for a while if not. */
  private check(way: Way, b: Jumper) {
    const { host } = this;
    if (host.ticks - way.since <= CHECK) return;
    if (Math.hypot(b.x - way.x, b.z - way.z) < GOT) {
      way.veer = VEER;
      way.by = (host.rnd() < 0.5 ? -1 : 1) * (0.8 + host.rnd());
    }
    way.x = b.x;
    way.z = b.z;
    way.since = host.ticks;
  }

  /** Whoever is driven or carried somewhere gets their breath back too, which only the way they move now would do. */
  moved(p: Player) {
    const b = jumper(p);
    if (b.breath !== undefined && !b.swim && (b.drive || b.seat || b.rail)) breathe(b, false);
  }

  tick() {
    for (const p of this.host.players) {
      if (p.alive && (jumper(p).breath ?? 0) <= -LAST) this.host.drown(p);
    }
  }

  out(p: Player) {
    this.ways.delete(p.id);
  }

  view(): Told {
    const swimmers: number[] = [];
    const divers: number[] = [];
    for (const p of this.host.players) {
      if (!p.alive) continue;
      const { swim, drive, seat, rail, scuba, fins } = jumper(p);
      if (scuba || fins) divers.push(p.id, (scuba ? TANK_ON : 0) + (fins ? FIN_ON : 0));
      if (swim && !drive && !seat && !rail) swimmers.push(p.id, swim.under ? 1 : 0);
    }
    return { swimmers, divers };
  }
}
const isWading = (b: Jumper): boolean => !!b.ground && !!b.wade && !b.swim;
/** Its keys to turn toward `go` and swim that way, with `press` held as well. */
function steered(p: Player, go: number, press: number): Control {
  const off = Math.atan2(Math.sin(go - p.yaw), Math.cos(go - p.yaw));
  const yaw = p.yaw + clamp(off, -TURN, TURN);
  const a = go - yaw;
  return tidy({ ...IDLE, yaw, fwd: Math.cos(a), side: -Math.sin(a), b: holding(p.weapon.gun) | press });
}
/**
 * Whether there is a dock over it. It keeps down until it is out from under the edge, however much room there is to
 * stand up where it is.
 */
const isBeneath = (w: World, b: Jumper, sea: Ashore | null): boolean =>
  (!!b.crouch && !fits(w, b.x, b.y, b.z)) || (!!b.swim && !!sea && covered(w, sea, b.x, b.z));
/**
 * Whether it is short of breath, with its head in what air there is beneath the boards or on the way up to it. It fills
 * its lungs first.
 */
const fills = ({ breath = Infinity }: Jumper, way: Way): boolean => breath < FILL && breath >= way.breath;
