// What there is to take from the freight car and off the platforms, dealt at the start of each match.
import { fixed } from '../../../shared/delta.ts';
import { pick } from '../../../kit/math.ts';
import { KINDS, type Kind } from '../gear.ts';
import type { Host, Part } from '../parts.ts';
import type { Day } from '../twists/days.ts';
import { STOWED, outOf, type Frame } from './cars.ts';
import { GOODS, PLATFORM } from './told.ts';

type Lying = ReturnType<NonNullable<Part['lies']>> extends Iterable<infer T> ? T : never;
/** What it carries that is worth catching a train for, and what waits on the platforms. */
const FREIGHT: readonly Kind[] = [
  'goldRifle',
  'goldSniper',
  'goldMachine',
  'goldPistol',
  'rpg',
  'smock',
  'smock',
  'sentry',
  'climbers',
  'boots',
  'radar',
  'jets',
  'jets',
  'hook',
  'hook',
  'blunderbuss',
  'bouncer',
  'bubbles',
  'bush',
  'sprinkler',
];
const PARCELS: readonly Kind[] = [
  'rifle',
  'machine',
  'sniper',
  'paint',
  'paint',
  'smock',
  'grenades',
  'smoke',
  'duck',
  'pad',
  'tent',
  'boots',
  'hook',
  'scuba',
  'slingshot',
];
/** The furthest anything in the freight car is from the middle of it along either axis, and some to spare, in metres. */
const WITHIN = 15;
const isNear = (dx: number, dz: number, r: number) => Math.abs(dx) <= r && Math.abs(dz) <= r;
const NOTHING: readonly Lying[] = [];

export class Goods {
  /** As Told.goods has them. */
  told: number[];
  private readonly left: number[];
  constructor(host: Host, day: Day) {
    this.left = Array.from({ length: GOODS }, (_, i) => {
      const kind = pick(i < STOWED.length ? FREIGHT : PARCELS, host.rnd);
      return 1 + KINDS.indexOf(day.swap ? day.swap(kind, host.rnd) : kind);
    });
    this.told = fixed([...this.left]);
  }
  /** What is still there within `r` metres of x, z along either axis, or anywhere. */
  lies(freight: Frame, x = 0, z = 0, r = Infinity): readonly Lying[] {
    let found: Lying[] | null = null;
    if (isNear(freight.x - x, freight.z - z, r + WITHIN)) {
      for (let i = 0; i < STOWED.length; i++) {
        if (!this.left[i]) continue;
        const { x: atX, y: atY, z: atZ } = outOf(freight, ...STOWED[i], { x: 0, y: 0, z: 0 });
        if (!isNear(atX - x, atZ - z, r)) continue;
        const one = this.one(i, [atX, atY, atZ]);
        if (freight.v !== 0) one.far = true;
        (found ??= []).push(one);
      }
    }
    for (let i = STOWED.length; i < GOODS; i++) {
      const p = PLATFORM[i - STOWED.length];
      if (this.left[i] && isNear(p[0] - x, p[2] - z, r)) (found ??= []).push(this.one(i, p));
    }
    return found ?? NOTHING;
  }
  private one(i: number, p: readonly [x: number, y: number, z: number]): Lying {
    const take = () => {
      this.left[i] = 0;
      this.told = fixed([...this.left]);
    };
    return { kind: KINDS[this.left[i] - 1], p, take };
  }
}
