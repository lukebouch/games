// Everywhere on the island that people can sit, worked out from the pieces it is built of.
import { angle } from '../../../kit/math.ts';
import { finish } from '../../../kit/steps.ts';
import { fits } from '../../../engine/body.ts';
import { spin } from '../../../engine/kit.ts';
import type { Placed } from '../../../engine/level.ts';
import { cast, overlaps, waterAt, type World } from '../../../engine/world.ts';
import { POSES, type PoseName } from './company.ts';
import { BOXES } from '../scenery.ts';
import { QUARTER, floor, lies, named } from './ground.ts';

/**
 * Somewhere to sit: the middle of what they sit on, its top, and the way they face, or null for whichever way they were
 * looking. `fx`, `fy` and `fz` are where their feet are kept, which may be out before it, clear of its back, or down on
 * the ground, where it isn't really there.
 */
export type Sit = {
  pose: number;
  x: number;
  y: number;
  z: number;
  yaw: number | null;
  fx: number;
  fy: number;
  fz: number;
  /** Which of `made` it is part of, or 1 or -1 for which way its swing goes. */ of: number;
};
const EDGE = POSES.indexOf('edge');
/** Facing the front of a piece. */
const FRONT = Math.PI;

/**
 * On part of a piece: `x` and `z` from its middle, the way they face there, and how high it should be over the ground,
 * at the least and the most. `out` is how far before it their feet are kept.
 */
type Spot = {
  pose: PoseName;
  x: number;
  z: number;
  yaw: number | null;
  low?: number;
  high?: number;
  out?: number;
};
const num = (p: Placed, key: string, or: number) => Number((p.set as Record<string, unknown> | undefined)?.[key] ?? or);
/** By piece, in the order they are asked. */
const SPOTS: Record<string, (p: Placed) => Spot[]> = {
  bench: () => [-0.5, 0.5].map(x => ({ pose: 'bench', x, z: 0.06, yaw: FRONT, out: 0.12 })),
  'picnic-table': () =>
    [-1, 1].flatMap(side =>
      [-0.6, 0.6].map((x): Spot => ({ pose: 'table', x, z: side * 1.05, yaw: side < 0 ? FRONT : 0, out: -0.04 })),
    ),
  'beach-umbrella': () => [-1.72, 1.72].map(x => ({ pose: 'lounge', x, z: 1.35, yaw: FRONT })),
  dugout: () => [-2.6, 0, 2.6].map(x => ({ pose: 'bench', x, z: -0.9, yaw: FRONT, out: 0.06 })),
  chapel: () =>
    [-1, 1].flatMap(side =>
      [0, 1, 2, 3].flatMap(row =>
        [1.9, 3.2].map((x): Spot => ({ pose: 'pew', x: side * x, z: 3.4 - row * 1.8, yaw: 0, out: 0.06 })),
      ),
    ),
  'fallen-log': p => {
    const l = num(p, 'l', 8);
    const all: Spot[] = [];
    for (let x = -l / 2 + 0.8; x <= l / 2 - 0.7; x += 1.1)
      all.push({ pose: 'log', x, z: 0, yaw: null, low: 0.6, high: 0.95 });
    return all;
  },
  stump: p => (num(p, 'k', 1) <= 1.4 ? [{ pose: 'log', x: 0, z: 0, yaw: null, low: 0.6, high: 1.1 }] : []),
  // Off the end of whatever stands out over the water.
  jetty: p => {
    const h = num(p, 'h', 1.3);
    const across = num(p, 'w', 3) / 2 > 2 ? [-2.2, -1.1, 1.1, 2.2] : [-0.72, 0.72];
    return across.map(x => ({ pose: 'edge', x, z: num(p, 'l', 12) - 0.3, yaw: FRONT, low: h - 3, high: h + 3 }));
  },
  'boat-dock': p =>
    [-0.75, 0.75].map(x => ({ pose: 'edge', x, z: num(p, 'l', 16) / 2 - 0.3, yaw: FRONT, low: -3, high: 3 })),
};
/** That spot as it is on the island, or null if nobody could sit there. */
function on(w: World, p: Placed, { pose, x, z, yaw, low = 0.4, high = 0.6, out = 0 }: Spot): Sit | null {
  const t = p.turn ?? 0;
  const [dx, dz] = spin(x, z, t);
  const px = p.x + dx;
  const pz = p.z + dz;
  const face = yaw === null ? null : angle(yaw - t * QUARTER);
  const g = lies(w, p);
  const top = floor(w, px, g + high + 0.15, pz, high - low + 0.3);
  if (top === null || top < g + low - 0.1) return null;
  const fx = px - (face === null ? 0 : Math.sin(face) * out);
  const fz = pz - (face === null ? 0 : Math.cos(face) * out);
  if (!fits(w, fx, top + 0.03, fz) || waterAt(w, fx, top + 0.05, fz) !== undefined) return null;
  return { pose: POSES.indexOf(pose), x: px, y: top, z: pz, yaw: face, fx, fy: top, fz, of: 0 };
}

const found = new WeakMap<object, Sit[]>();
/**
 * Everywhere on the island to sit, but for what is built over this match. Its own parts are all there is to go by, so
 * the rest is the same for every match.
 */
export const sits = (w: World): Sit[] => finish(sitsInSteps(w));
/** The same, a little at a time. */
export function* sitsInSteps(w: World): Generator<void, Sit[]> {
  const own = w.under ?? w;
  let all = found.get(own.terrain);
  if (!all) found.set(own.terrain, (all = yield* seats(own)));
  if (own === w) return all;
  const left: Sit[] = [];
  for (const [i, s] of all.entries()) {
    if (i % 64 === 0) yield;
    if (stays(w, own, s)) left.push(s);
  }
  return left;
}
/** Whether they can still sit there, with whatever has been put up on the island since. */
function stays(w: World, own: World, s: Sit): boolean {
  const { x, y, z, fx, fy, fz } = s;
  const full = (v: World) => overlaps(v, x - 0.3, y + 0.05, z - 0.3, x + 0.3, y + 1.3, z + 0.3);
  return (
    fits(w, fx, fy + 0.03, fz) &&
    waterAt(w, fx, fy + 0.05, fz) === undefined &&
    (!full(w) || full(own)) &&
    (s.pose !== EDGE || hangs(w, s))
  );
}
/** Nobody hangs their feet over dry land. */
const hangs = (w: World, s: Sit) =>
  cast(w, s.x - Math.sin(s.yaw!) * 0.75, s.y + 0.4, s.z - Math.cos(s.yaw!) * 0.75, 0, -1, 0, 1.2) === null;
function* seats(w: World): Generator<void, Sit[]> {
  const all: Sit[] = [];
  for (const [piece, spots] of Object.entries(SPOTS)) {
    yield;
    for (const [i, p] of named(w, piece).entries()) {
      if (i % 32 === 31) yield;
      for (const spot of spots(p)) {
        const s = on(w, p, spot);
        if (s) all.push(s);
      }
    }
  }
  for (const [i, { axle }] of w.boxes.entries()) {
    if (i % BOXES === 0) yield;
    if (axle?.kind !== 'rock' || all.some(s => s.x === axle.x && s.z === axle.z)) continue;
    const s = rocking(w, axle);
    if (s) all.push(s);
  }
  const good: Sit[] = [];
  for (const [i, s] of all.entries()) {
    if (i % 64 === 0) yield;
    if (s.pose !== EDGE || hangs(w, s)) good.push(s);
  }
  return good;
}
/**
 * What swings and rocks says itself where it hangs from. There is nothing of it for the world to know of, so their feet
 * are kept on the ground under it.
 */
function rocking(w: World, axle: NonNullable<World['boxes'][number]['axle']>): Sit | null {
  if (axle.kind !== 'rock') return null;
  const { x, z } = axle;
  const swing = axle.swing === 0.22 && axle.rate === 1.5;
  const rocker = axle.swing === 0.12 && axle.rate === 1.6;
  if (!swing && !rocker) return null;
  const y = floor(w, x, axle.y - (swing ? 3.1 : -0.6), z, 2.6);
  if (y === null || !fits(w, x, y + 0.03, z)) return null;
  return {
    pose: POSES.indexOf(swing ? 'swing' : 'rocker'),
    x,
    y: swing ? axle.y - 4.1 : y + 0.46,
    z,
    yaw: angle(swing ? FRONT + axle.yaw : FRONT + axle.yaw - QUARTER),
    fx: x,
    fy: y,
    fz: z,
    of: -1,
  };
}
