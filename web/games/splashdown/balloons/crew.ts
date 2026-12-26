// Who is in which balloon: getting in, getting out, and being where it is.
import { isRobot } from '../../../kit/robots.ts';
import { cast } from '../../../engine/world.ts';
import { limit } from '../exact.ts';
import type { Player } from '../fight/players.ts';
import { waterAt } from '../fleet/solid.ts';
import { jumper, type Host } from '../parts.ts';
import type { Balloon } from './fly.ts';
import type { One } from './one.ts';
import { BASKET, NEAR, SEATS } from './shape.ts';
import { besideOf, free, levelWith, over, stand, type Aboard } from './step.ts';

/** How high up a balloon is that somebody jumps out of rather than steps out of, in metres. */
const HIGH = 2.4;
/** As far down as it matters how high one is, in metres. */
const DEEP = 90;

/** The great wave, while there is one: everyone still in is told the same of it. */
export function tideOf(host: Host) {
  for (const p of host.players) {
    const tide = p.alive && jumper(p).tide;
    if (tide) return tide;
  }
  return undefined;
}

export class Crew {
  private readonly host: Host;
  private readonly all: readonly One[];
  constructor(host: Host, all: readonly One[]) {
    this.host = host;
    this.all = all;
  }
  /** The one they are in. */
  of(p: Player): One | undefined {
    return this.all.find(c => c.in.includes(p.id));
  }
  /** Puts how one goes back where it is kept, which is with everyone in it. */
  put(c: One, q: Balloon) {
    c.at = q;
    this.seatAll(c);
  }
  /** Puts everyone in it where it has got to. */
  seatAll(c: One) {
    c.in.forEach((id, i) => {
      const p = this.host.find(id);
      if (p) this.seat(p, c, i === 0);
    });
  }
  private seat(p: Player, c: One, pilot: boolean) {
    const b = jumper(p);
    const { does, ...rest } = b.rail as Aboard;
    b.rail = pilot && isRobot(p.id) ? { ...rest, pilot, does: does ?? 0, q: c.at } : { ...rest, pilot, q: c.at };
    stand(b, b.rail);
  }
  /** It carries as many as are in it now. */
  load(c: One) {
    this.put(c, { ...c.at, load: c.in.length });
  }
  /** How far it is down from its basket to land or water. */
  height(q: Balloon) {
    const w = this.host.world;
    const water = waterAt(w, q.x, q.z, tideOf(this.host), true)?.y ?? -Infinity;
    return Math.min(cast(w, q.x, q.y + 0.05, q.z, 0, -1, 0, DEEP)?.dist ?? DEEP, q.y - water);
  }

  board(p: Player, c: One) {
    const b = jumper(p);
    const q = c.at;
    const dx = b.x - q.x;
    const dz = b.z - q.z;
    delete b.swim;
    delete b.breath;
    delete b.line;
    delete b.glide;
    delete b.near;
    delete b.jet;
    const first = this.host.find(c.in[0]);
    // A robot gives up the burner to a person.
    if (!isRobot(p.id) && first && isRobot(first.id)) c.in.unshift(p.id);
    else c.in.push(p.id);
    b.rail = {
      on: 'balloon',
      n: q.id,
      t: 0,
      r: limit(dx * q.c - dz * q.s, -BASKET.room, BASKET.room),
      d: limit(dx * q.s + dz * q.c, -BASKET.room, BASKET.room),
      vr: 0,
      vd: 0,
      pilot: false,
      q,
    };
    c.course = null;
    this.load(c);
  }
  /** Leaves nobody's place empty, and says which one they were in. */
  gone(id: number): One | undefined {
    const c = this.all.find(c => c.in.includes(id));
    if (c) {
      c.in = c.in.filter(i => i !== id);
      this.load(c);
    }
    return c;
  }
  /** Whoever has just taken over from a robot is put in its place, and whoever has gone is let go of. */
  tidy(c: One) {
    for (const id of [...c.in]) {
      const p = this.host.find(id);
      if (!p?.alive || jumper(p).rail?.on !== 'balloon') this.gone(id);
    }
  }
  takeOver(p: Player) {
    const b = jumper(p);
    if (b.rail?.on !== 'balloon' || this.of(p)) return;
    const c = this.all[b.rail.n];
    const empty = c.in.findIndex(id => !this.host.find(id));
    if (p.alive && empty >= 0) {
      c.in[empty] = p.id;
      this.load(c);
    } else {
      delete b.rail;
    }
  }
  getOut(p: Player) {
    const c = this.of(p);
    if (!c) return;
    const high = this.height(c.at) > HIGH;
    c.in = c.in.filter(i => i !== p.id);
    over(this.host.world, jumper(p), p.yaw, high);
    this.load(c);
  }
  /** Lets them in, and a robot out for them if there is no room. */
  letIn(p: Player, c: One) {
    if (c.in.length >= SEATS) this.getOut(this.host.find(c.in.findLast(isRobot)!)!);
    this.board(p, c);
  }
  /** The nearest they could get into from there. */
  handy(p: Player): One | null {
    const b = jumper(p);
    if (!free(b)) return null;
    let best: One | null = null;
    let near = NEAR;
    for (const c of this.all) {
      if (c.flat || !levelWith(c.at, b.y)) continue;
      const d = besideOf(c.at, b.x, b.z);
      if (d < near && this.hasRoom(c, p)) {
        near = d;
        best = c;
      }
    }
    return best;
  }
  private hasRoom(c: One, p: Player) {
    if (c.in.length < SEATS) return true;
    return !isRobot(p.id) && c.in.some(isRobot) && this.height(c.at) < HIGH;
  }
}
