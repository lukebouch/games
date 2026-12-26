// The server's side of treasure: chests to open, and what lies where only a swimmer or a climber gets to.
import { isRobot } from '../../../kit/robots.ts';
import { fixed } from '../../../shared/delta.ts';
import { ticks } from '../../../engine/numbers.ts';
import { mm } from '../../../engine/control.ts';
import type { Mark, World } from '../../../engine/world.ts';
import { GUN_OF, KINDS } from '../gear.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { hoard, isAt, isGilded, isUnder, marksOf, sink, spotsFor } from './hoard.ts';
import type { Player } from '../fight/players.ts';
import type { Kind } from '../gear.ts';
import type { Day } from '../twists/days.ts';
import type { Spot } from '../parts.ts';

export type Told = {
  /** For each of the world's `chest` marks, in order: 1 once it is open. */
  chests: number[];
  /**
   * What is on its way out of chests just opened, hoard.ts HOP numbers each: the chest, one more than its place in
   * KINDS, and where it will lie.
   */
  hops: number[];
  /** For each of the world's `loot` marks, in order, as in View.loot. */
  sunk: number[];
};
/**
 * Seconds from a chest opening until what was in it has come to rest, when it can be picked up. The browser fits the
 * lid and the leap into it.
 */
export const EMPTIED = 1.7;
/**
 * How near its sides someone comes to open it by walking into it, how near for G, and how near for robots, who only
 * pass by. In metres.
 */
const TOUCH = 0.35;
const GRASP = 1.3;
const PASSING = 1.6;
type Hop = { at: number; chest: number; things: { kind: Kind; to: Spot }[] };

/** How wide the squares are that sunken things are found by, in metres. */
const SQUARE = 16;
/** What lies in one of the places for it, as match.ts is to take it for. */
type Lying = { kind: Kind; p: readonly [x: number, y: number, z: number]; far?: true; take(): void };
const NONE: readonly Lying[] = [];

/** What lies where only a swimmer or a climber gets to, found by the squares of the island it is in. */
class Sunk {
  /** For each place, 0 or one more than what lies there is in KINDS. */
  private readonly kinds: number[];
  private readonly at: (readonly [x: number, y: number, z: number])[];
  private readonly hw: number;
  private readonly hd: number;
  private readonly nx: number;
  private readonly nz: number;
  /** Which places are in each square, in rows. */
  private readonly squares: (number[] | undefined)[];
  told: number[];
  constructor(world: World, kinds: number[]) {
    this.kinds = kinds;
    this.told = fixed([...kinds]);
    this.at = marksOf(world, 'loot').map(m => [m.x, m.y, m.z] as const);
    this.hw = world.w / 2;
    this.hd = world.d / 2;
    this.nx = Math.max(1, Math.ceil(world.w / SQUARE));
    this.nz = Math.max(1, Math.ceil(world.d / SQUARE));
    this.squares = new Array(this.nx * this.nz);
    this.at.forEach(([x, , z], i) => {
      const c = this.row(z) * this.nx + this.column(x);
      (this.squares[c] ??= []).push(i);
    });
  }
  private column(x: number) {
    return Math.max(0, Math.min(this.nx - 1, Math.floor((x + this.hw) / SQUARE)));
  }
  private row(z: number) {
    return Math.max(0, Math.min(this.nz - 1, Math.floor((z + this.hd) / SQUARE)));
  }
  /** All there is, or what is within `r` metres of a place along each axis. */
  lies(x = 0, z = 0, r = Infinity): readonly Lying[] {
    if (r <= SQUARE) return this.near(x, z, r);
    let out: Lying[] | null = null;
    for (let i = 0; i < this.kinds.length; i++) {
      if (this.kinds[i] && isNear(this.at[i], x, z, r)) (out ??= []).push(this.one(i));
    }
    return out ?? NONE;
  }
  private near(x: number, z: number, r: number): readonly Lying[] {
    let out: Lying[] | null = null;
    const x1 = this.column(x + r);
    const z1 = this.row(z + r);
    for (let cz = this.row(z - r); cz <= z1; cz++) {
      for (let cx = this.column(x - r); cx <= x1; cx++) {
        const square = this.squares[cz * this.nx + cx];
        if (!square) continue;
        for (const i of square) if (this.kinds[i] && isNear(this.at[i], x, z, r)) (out ??= []).push(this.one(i));
      }
    }
    return out ?? NONE;
  }
  private one(i: number): Lying {
    return {
      kind: KINDS[this.kinds[i] - 1],
      p: this.at[i],
      far: true,
      take: () => {
        this.kinds[i] = 0;
        this.told = fixed([...this.kinds]);
      },
    };
  }
}
const isNear = (p: readonly [number, number, number], x: number, z: number, r: number) =>
  Math.abs(p[0] - x) <= r && Math.abs(p[2] - z) <= r;

class Chests implements Part {
  readonly is = 'chest';
  private readonly host: Host;
  private readonly day: Day;
  private readonly all: readonly Mark[];
  private readonly open: number[];
  private openView: number[];
  private readonly sunk: Sunk;
  private hops: Hop[] = [];
  constructor(host: Host, day: Day) {
    const { world, rnd } = host;
    this.host = host;
    this.day = day;
    this.all = marksOf(world, 'chest');
    this.open = this.all.map(() => 0);
    this.openView = fixed([...this.open]);
    this.sunk = new Sunk(
      world,
      sink(world, rnd).map(n => 1 + KINDS.indexOf(this.today(KINDS[n - 1]))),
    );
  }
  /** On a day that is particular about guns, so is all of this. */
  private today(k: Kind) {
    const { day, host } = this;
    return day.swap && GUN_OF[k] !== undefined ? day.swap(k, host.rnd) : k;
  }
  /** Opens it, if it isn't open and, for a gilded one, they have a key, which it keeps. */
  private lift(i: number, p: Player) {
    const { host } = this;
    const { world, rnd } = host;
    const c = this.all[i];
    const b = jumper(p);
    if (this.open[i] || (isGilded(c) && !b.key)) return false;
    if (isGilded(c)) delete b.key;
    this.open[i] = 1;
    this.openView = fixed([...this.open]);
    host.did(p, 'chest', i);
    const kinds = hoard(isGilded(c), isUnder(world, c), rnd).map(k => this.today(k));
    const to = spotsFor(world, c, kinds.length, { x: b.x, y: b.y, z: b.z });
    this.hops = [
      ...this.hops,
      { at: host.ticks + ticks(EMPTIED), chest: i, things: kinds.map((kind, n) => ({ kind, to: to[n] })) },
    ];
    return true;
  }
  press(p: Player) {
    const { world } = this.host;
    return !busy(p) && this.all.some((c, i) => !this.open[i] && isAt(world, c, p.body, GRASP) && this.lift(i, p));
  }
  reach(p: Player) {
    if (busy(p)) return null;
    const { world } = this.host;
    const free = (c: Mark, i: number) => !this.open[i] && (!isGilded(c) || !!jumper(p).key);
    return this.all.find((c, i) => free(c, i) && isAt(world, c, p.body, GRASP)) ?? null;
  }
  tick() {
    const { host } = this;
    this.empty();
    if (host.ticks % 3) return;
    for (const p of host.players) {
      if (busy(p)) continue;
      const near = isRobot(p.id) ? PASSING : TOUCH;
      for (let i = 0; i < this.all.length; i++) {
        if (!this.open[i] && isAt(host.world, this.all[i], p.body, near)) this.lift(i, p);
      }
    }
  }
  /** What has come to rest lies there from now on as anything else does. */
  private empty() {
    const { host } = this;
    if (!this.hops.some(h => host.ticks >= h.at)) return;
    for (const h of this.hops) {
      if (host.ticks < h.at) continue;
      for (const { kind, to } of h.things) host.lay(kind, [to.x, to.y, to.z]);
    }
    this.hops = this.hops.filter(h => host.ticks < h.at);
  }
  lies(x?: number, _y?: number, z?: number, r?: number) {
    return this.sunk.lies(x, z, r);
  }
  view() {
    return {
      chests: this.openView,
      hops: this.hops.flatMap(h =>
        h.things.flatMap(({ kind, to }) => [h.chest, 1 + KINDS.indexOf(kind), mm(to.x), mm(to.y), mm(to.z)]),
      ),
      sunk: this.sunk.told,
    };
  }
}
/** Whether something has them that they can't let go of to open one. */
function busy(p: Player) {
  const b = jumper(p);
  return !p.alive || !!(b.aboard || b.air || b.drive || b.seat || b.rail);
}
export const chests = (host: Host, day: Day): Part => new Chests(host, day);
