// The server's list of the animals people ride: which are out in a match and where, who is on what, and which are near a
// place.
import { chartOf } from '../chart.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { waterAt } from '../fleet/solid.ts';
import { Hindrance } from '../fleet/stands.ts';
import { jumper, type Host } from '../parts.ts';
import { DESERT, GRASS, SAND, WOODS, can, cellAt, floorAt, landOf, type Land, type Needs } from '../wildlife/land.ts';
import { against } from './ground.ts';
import { KINDS, LIVES, RAIL, SPEC, type Home, type Name } from './kinds.ts';
import { standing, type Steed } from './move.ts';

/** How far a steed strays from where it grazes, in metres. */
export const STRAYS = 11;
/** How far from each other they stand as the match begins, at the least. */
const APART = 5;
/** What each needs of the ground when it finds its own way. */
export const NEEDS: Record<Name, Needs> = {
  horse: { wide: 1, tall: 24, step: 0.56, wade: 0.7 },
  bison: { wide: 1, tall: 24, step: 0.56, wade: 0.6 },
  ostrich: { wide: 1, tall: 27, step: 0.56, wade: 0.4 },
  tortoise: { wide: 1, tall: 20, step: 0.56, wade: 0.4 },
  moose: { wide: 1, tall: 28, step: 0.56, wade: 9 },
  dolphin: { wide: 1, tall: 12, step: 9, wade: 99, float: 0.1, least: 1.6 },
};
/** The same with somebody on its back, or when it only wants to be off the railway: over the line it goes. */
export const OVER = Object.fromEntries(KINDS.map(k => [k, { ...NEEDS[k], rails: true }])) as Record<Name, Needs>;
const LIKES: Record<Name, readonly number[]> = {
  horse: [GRASS, DESERT, SAND],
  bison: [GRASS],
  ostrich: [DESERT, SAND, GRASS],
  tortoise: [SAND, GRASS],
  moose: [GRASS, WOODS, SAND],
  dolphin: [],
};

export const seconds = (n: number) => Math.round(n * 60);

/** One of the steeds, and what it has in mind. Times are in ticks. */
export type Mount = {
  at: Steed;
  coat: number;
  /** The paint on it, as wildlife/bones.ts coat has it. */
  paint: number[];
  /** Who is on it, or 0. */
  rider: number;
  awake: boolean;
  /** Ticks it has been at rest. */
  still: number;
  /** Where it was the last few ticks, oldest first, while it moves. */
  trail: Steed[];
  /** Round where it grazes, and whether it is hitched to the rail and waits there. */
  home: Home;
  hitched: boolean;
  /** Corners of the way it is going, until when it tries, and until when it stays as it is. */
  way: number[];
  till: number;
  until: number;
  /** Until when it won't be ridden, and whom it won't have until when. */
  sulks: number;
  hates: number;
  grudge: number;
  /** Until when it shows somebody what it thinks of that. */
  balks: number;
  /** Keeps robots from walking where it stands. */
  hinders: Hindrance;
};

export class Stable {
  readonly all: Mount[] = [];
  /** The rail in Dry Gulch that horses are hitched to, if there is one, as if it were one of them. */
  hitch: Steed | null = null;
  private readonly host: Host;
  private ground: Land | null = null;
  private readonly about: number[] = [];

  constructor(host: Host) {
    this.host = host;
    this.deal();
  }
  get land(): Land {
    return (this.ground ??= landOf(this.host.world));
  }
  /** By chance, something from `a` to `b`. */
  span(a: number, b: number): number {
    return a + this.host.rnd() * (b - a);
  }

  // ---- Who is out today, and where
  private likes(kind: Name, x: number, z: number): boolean {
    const { land } = this;
    const c = cellAt(land, x, z);
    if (!can(land, NEEDS[kind], c)) return false;
    if (kind === 'dolphin') return land.head[c] > 60;
    return land.head[c] > 40 && !land.thick[c] && LIKES[kind].includes(land.of[c]);
  }
  /** Somewhere good in a home, with good ground about it, or null. */
  spot(kind: Name, [homeX, homeZ, reach]: Home, tries = 30): { x: number; z: number } | null {
    const { world, rnd } = this.host;
    let best: { x: number; z: number } | null = null;
    let most = 3;
    for (let i = 0; i < tries; i++) {
      const yaw = rnd() * Math.PI * 2;
      const far = Math.sqrt(rnd()) * reach;
      const x = homeX + Math.cos(yaw) * far;
      const z = homeZ + Math.sin(yaw) * far;
      if (!this.likes(kind, x, z)) continue;
      if (this.all.some(({ at }) => Math.hypot(at.x - x, at.z - z) < APART)) continue;
      if (against(world, kind, x, floorAt(this.land, x, z), z, yaw, undefined, undefined)) continue;
      let good = 0;
      for (let j = 0; j < 8; j++) {
        if (this.likes(kind, x + Math.cos(j * 0.785) * 4, z + Math.sin(j * 0.785) * 4)) good++;
      }
      if (good > most) {
        most = good;
        best = { x, z };
      }
    }
    return best;
  }
  private add(kind: Name, x: number, z: number, yaw: number, home: Home, hitched = false) {
    const { host } = this;
    const y = kind === 'dolphin' ? (waterAt(host.world, x, z)?.y ?? 0) - 0.12 : floorAt(this.land, x, z);
    this.all.push({
      at: standing(this.all.length, kind, x, y, z, yaw),
      coat: Math.floor(host.rnd() * SPEC[kind].coats),
      paint: [],
      rider: 0,
      awake: true,
      still: 0,
      trail: [],
      home,
      hitched,
      way: [],
      till: 0,
      until: host.ticks + seconds(this.span(2, 12)),
      sulks: 0,
      hates: 0,
      grudge: 0,
      balks: 0,
      hinders: new Hindrance(),
    });
  }
  /** Exactly these, facing north, instead of the ones there were. */
  only(these: readonly (readonly [kind: Name, x: number, z: number])[]) {
    this.all.length = 0;
    this.hitch = null;
    for (const [kind, x, z] of these) this.add(kind, x, z, 0, [x, z, STRAYS]);
  }
  private deal() {
    // Some at the rail in Dry Gulch, and the rest out to grass.
    const { rnd, world } = this.host;
    const chart = chartOf(world);
    if (chart.home) this.dealHitched();
    for (const kind of KINDS) {
      const { n, often } = LIVES[kind];
      const homes = chart.home
        ? LIVES[kind].homes
        : chart.places.filter(p => !!p.sea === (kind === 'dolphin')).map((p): Home => [p.x, p.z, p.r]);
      const [least, most] = n;
      const left = [...homes];
      if (rnd() * 10 >= often) continue;
      for (let i = least + Math.floor(rnd() * (most - least + 1)); i > 0 && left.length; i--) {
        // One of them is always at the farm, where anyone would look for a horse.
        const atFarm = chart.home && kind === 'horse' && left.length === homes.length;
        const [home] = left.splice(atFarm ? 0 : Math.floor(rnd() * left.length), 1);
        const at = this.spot(kind, home);
        if (at) this.add(kind, at.x, at.z, rnd() * Math.PI * 2, home);
        else if (!chart.home) i++; // Try another beach or village that might have room.
      }
    }
  }
  /** One or two horses at the rail, if there is room for them. */
  private dealHitched() {
    const { rnd } = this.host;
    const { x, z, yaw } = RAIL;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const back = SPEC.horse.long + 0.55;
    const stalls = [-0.95, 0.95].map(a => ({ x: x - fx * back + fz * a, z: z - fz * back - fx * a }));
    if (!stalls.every(s => this.likes('horse', s.x, s.z))) return;
    this.hitch = standing(0, 'horse', x, floorAt(this.land, x, z), z, yaw);
    for (const s of rnd() < 0.6 ? stalls : [stalls[rnd() < 0.5 ? 0 : 1]])
      this.add('horse', s.x, s.z, yaw, [s.x - fx * 6, s.z - fz * 6, STRAYS], true);
  }

  // ---- How each is now
  /** Has it go by itself again, if it was left alone. */
  wake(m: Mount) {
    m.awake = true;
    m.still = 0;
  }
  /** Puts how one goes back where it is kept, which is with its rider if it has one. */
  put(m: Mount, at: Steed) {
    m.at = at;
    const rider = this.riderOf(m);
    if (rider && jumper(rider).mount) jumper(rider).mount = at;
    this.wake(m);
  }
  riderOf(m: Mount): Player | undefined {
    return m.rider ? this.host.find(m.rider) : undefined;
  }
  /** The one somebody is on. */
  of(p: Player): Mount | null {
    const q = jumper(p).mount;
    const m = q && this.all[q.id];
    return m && m.rider === p.id ? m : null;
  }
  /**
   * Those within `far` metres of a place, all but `not`, as Jumper.herd has them, or undefined for none. The list is
   * used again for the next that asks.
   */
  near(x: number, y: number, z: number, far: number, not: Mount | null): number[] | undefined {
    const { about, hitch } = this;
    about.length = 0;
    for (const m of this.all) {
      const q = m.at;
      if (m === not || Math.abs(q.x - x) > far || Math.abs(q.z - z) > far || Math.abs(q.y - y) > 8) continue;
      const rider = this.riderOf(m);
      about.push(
        q.id,
        KINDS.indexOf(q.kind),
        K.mm(q.x),
        K.mm(q.y),
        K.mm(q.z),
        K.mm(q.yaw),
        K.mm(q.vx),
        K.mm(q.vz),
        !rider || isRobot(rider.id) ? 1 : 0,
      );
    }
    if (hitch && Math.abs(hitch.x - x) < far && Math.abs(hitch.z - z) < far)
      about.push(-1, KINDS.length, hitch.x, hitch.y, hitch.z, hitch.yaw, 0, 0, 0);
    return about.length ? about : undefined;
  }
}
