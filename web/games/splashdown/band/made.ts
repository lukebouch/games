// What there is this match to sit on that the island hasn't got: a throne in the Sea Fort, a couple of seesaws and some
// rocking chairs out on porches.
import { angle, shuffle } from '../../../kit/math.ts';
import { finish } from '../../../kit/steps.ts';
import { spin } from '../../../engine/kit.ts';
import { cast, type World } from '../../../engine/world.ts';
import { taken } from '../folk/ground.ts';
import { level as flat } from '../parklife/ground.ts';
import { MAKES, PLANK, POSES } from './company.ts';
import { QUARTER, floor, lies, named, spare, type Place } from './ground.ts';
import type { Sit } from './seats.ts';
import { sceneryInSteps } from '../scenery.ts';

type Made = readonly [make: number, x: number, y: number, z: number, yaw: number];
/** The most seesaws there are, and rocking chairs. */
const SEESAWS = 2;
const CHAIRS = 4;
/** Where a seesaw may be, more or less. */
const PLAYGROUNDS = [
  [-66, -52],
  [18, -72],
  [150, 160],
  [8, -21],
  [170, -128],
  [96, 100],
  [-45, 66],
] as const;

class Carpenter {
  readonly made: Made[] = [];
  readonly sits: Sit[] = [];
  private readonly w: World;
  private readonly rnd: () => number;
  constructor(w: World, rnd: () => number) {
    this.w = w;
    this.rnd = rnd;
  }
  /** Puts one there, and says which of `made` it is. */
  private add(make: (typeof MAKES)[number], { x, y, z }: Place, yaw: number) {
    return this.made.push([MAKES.indexOf(make), x, y, z, yaw]) - 1;
  }
  thrones() {
    const { w } = this;
    for (const p of named(w, 'sea-fort')) {
      const [dx, dz] = spin(0, -12.2, p.turn ?? 0);
      const x = p.x + dx;
      const z = p.z + dz;
      const y = floor(w, x, lies(w, p) + 7, z, 2.5);
      const yaw = angle(Math.PI - (p.turn ?? 0) * QUARTER);
      if (y === null || !flat(w, { x, y, z }, 0.8)) continue;
      this.sits.push({
        pose: POSES.indexOf('throne'),
        x,
        y: y + 0.62,
        z,
        yaw,
        fx: x - Math.sin(yaw) * 0.55,
        fy: y,
        fz: z - Math.cos(yaw) * 0.55,
        of: this.add('throne', { x, y, z }, yaw),
      });
    }
  }
  seesaws() {
    const { w, rnd } = this;
    let n = 0;
    for (const [x, z] of shuffle(PLAYGROUNDS, rnd)) {
      if (n === SEESAWS) break;
      const at = spare(w, x, z, { near: 3, far: 26, room: 2, not: [] }, rnd);
      const yaw = rnd() * Math.PI * 2;
      if (!at) continue;
      n++;
      const of = this.add('seesaw', at, yaw);
      for (const end of [-1, 1]) {
        const ex = at.x + Math.sin(yaw) * PLANK.out * end;
        const ez = at.z + Math.cos(yaw) * PLANK.out * end;
        this.sits.push({
          pose: POSES.indexOf('seesaw'),
          x: ex,
          y: at.y + PLANK.up,
          z: ez,
          yaw: angle(yaw + (end > 0 ? 0 : Math.PI)),
          fx: ex,
          fy: at.y,
          fz: ez,
          of,
        });
      }
    }
  }
  rockers() {
    const { w, rnd } = this;
    let n = 0;
    for (const p of shuffle(named(w, 'park-house'), rnd)) {
      const set = p.set as { porch?: string; w?: number; d?: number; balcony?: boolean } | undefined;
      const porch = set?.porch === 's' || set?.porch === 'both';
      if (n === CHAIRS || !porch || set.balcony) continue;
      const t = p.turn ?? 0;
      const side = rnd() < 0.5 ? -1 : 1;
      const [dx, dz] = spin(side * ((set.w ?? 8) / 2 - 1.1), (set.d ?? 6) / 2 + 0.95, t);
      const x = p.x + dx;
      const z = p.z + dz;
      const y = floor(w, x, lies(w, p) + 1.6, z, 2.4);
      const yaw = angle(Math.PI - t * QUARTER);
      if (y === null || !flat(w, { x, y, z }, 0.42) || taken(w, x, y, z)) continue;
      const roofed = cast(w, x, y + 1.9, z, 0, 1, 0, 3);
      if (!roofed) continue;
      n++;
      const of = this.add('rocker', { x, y, z }, yaw);
      this.sits.push({ pose: POSES.indexOf('rocker'), x, y: y + 0.46, z, yaw, fx: x, fy: y, fz: z, of });
    }
  }
}
export const make = (w: World, rnd: () => number) => finish(makeInSteps(w, rnd));
/** The same, a little at a time. */
export function* makeInSteps(w: World, rnd: () => number): Generator<void, { made: Made[]; sits: Sit[] }> {
  const by = new Carpenter(w, rnd);
  yield* sceneryInSteps(w.under ?? w);
  by.thrones();
  yield;
  by.seesaws();
  yield;
  by.rockers();
  return { made: by.made, sits: by.sits };
}
