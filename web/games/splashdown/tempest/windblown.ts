// What the twister takes up off the ground and lets fall again some way off. The server's.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { groundAt } from '../../../engine/world.ts';
import { fits } from '../fight/guns.ts';
import { GUN_OF, KINDS, type Kind } from '../gear.ts';
import type { Host, Spot } from '../parts.ts';
import { newFoot, type Foot, type Twister } from './wind.ts';

/** How many numbers there are for each in a view: see Told in twister.ts. */
export const ALOFT = 10;
/** How near its foot what lies about is taken up, in metres. */
const TAKES = 8;
/**
 * Seconds whatever it takes up stays up, at the least and the most, how far off it falls, in metres, and how much there
 * may be of it at once.
 */
const UP = [5, 9.5] as const;
const FALLS = [14, 58] as const;
const HOLDS = 40;
/** How many places are tried for each to come down at. */
const TRIES = 24;

type Aloft = { id: number; kind: Kind; n: number; at: number; from: Spot; to: number; land: Spot };

const tenths = (metres: number) => Math.round(metres * 10);

export class Windblown {
  /** As it is told, ALOFT numbers each. */
  told: number[] = [];
  private readonly host: Host;
  private readonly later = newFoot();
  private all: Aloft[] = [];
  private count = 0;
  constructor(host: Host) {
    this.host = host;
  }

  /** Takes up whatever lies round the foot of a twister that began at the tick `start`. */
  lift(twister: Twister, foot: Foot, start: number) {
    const { host } = this;
    if (this.all.length >= HOLDS) return;
    const r = TAKES * foot.wide;
    const got = host.sweep(
      (x, y, z) =>
        (x - foot.x) * (x - foot.x) + (z - foot.z) * (z - foot.z) < r * r && y > foot.y - 5 && y < foot.y + 9 && y > -1,
    );
    for (const g of got) {
      const from = { x: g.p[0], y: g.p[1], z: g.p[2] };
      const to = host.ticks + Math.round(this.between(UP) / TICK);
      const land = this.landing(twister.at(to - start, this.later), from);
      this.all.push({ id: ++this.count, kind: g.kind, n: g.n, at: host.ticks, from, to, land });
    }
    if (got.length) this.tell();
  }

  /** Lays down whatever is due to land by now. */
  land() {
    const { ticks } = this.host;
    if (!this.all.some(a => ticks >= a.to)) return;
    for (const a of this.all) {
      if (ticks >= a.to) this.drop(a);
    }
    this.all = this.all.filter(a => ticks < a.to);
    this.tell();
  }

  /** Lays down all of it now. */
  landAll() {
    for (const a of this.all) this.drop(a);
    this.all = [];
    this.told = [];
  }

  private drop({ kind, n, land }: Aloft) {
    this.host.lay(kind, [land.x, land.y, land.z], GUN_OF[kind] === undefined ? undefined : n);
  }

  /** Somewhere it can come down and be got to, some way off from where the foot will be by then, or where it was. */
  private landing(foot: Foot, from: Spot): Spot {
    const { host } = this;
    const w = host.world;
    for (let i = 0; i < TRIES; i++) {
      const a = host.rnd() * Math.PI * 2;
      const d = this.between(FALLS);
      const x = clamp(foot.x + Math.sin(a) * d, 6 - w.w / 2, w.w / 2 - 6);
      const z = clamp(foot.z + Math.cos(a) * d, 6 - w.d / 2, w.d / 2 - 6);
      const y = groundAt(w, x, z);
      if (y > 0.4 && host.inside(x, z, 40) && fits(w, x, y + 0.02, z) && fits(w, x, y + 2.5, z)) return { x, y, z };
    }
    return from;
  }

  private between([least, most]: readonly [number, number]) {
    return least + this.host.rnd() * (most - least);
  }

  private tell() {
    this.told = this.all.flatMap(({ id, kind, at, from, to, land }) => [
      id,
      KINDS.indexOf(kind),
      at,
      tenths(from.x),
      tenths(from.y),
      tenths(from.z),
      to,
      tenths(land.x),
      tenths(land.y),
      tenths(land.z),
    ]);
  }
}
