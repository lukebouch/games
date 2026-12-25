// What the train is to a small animal that goes along with somebody: something to keep off the line for, and to ride in
// when its person does. The server and every browser run it, from the match's ticks.
import type { World } from '../../../engine/world.ts';
import { CARS, NOSE, TAIL, ahead, outOf, trainAt, type Frame } from '../railway/cars.ts';
import { beside, newOn, on } from '../railway/line.ts';
import { railsOf } from '../railway/step.ts';

/**
 * How far from the middle of the line it stays while the train is about, down beside it and up on a platform, and how
 * much nearer than that it can't be got to go, in metres.
 */
const KEEPS = 2.7;
const ON_DECK = 2.2;
export const LEAST = 0.5;
/**
 * How long before the train comes it knows of it, in seconds, and how much nearer than that it may be before it is too
 * late to jump.
 */
const WARY = 2.4;
const LATE = 0.8;
/**
 * The line close by one, with the train on it or as good as there: how far out from the middle it is, which way is
 * further, and how far out it stays.
 */
export type Line = {
  out: number;
  nx: number;
  nz: number;
  keeps: number;
  /** Metres until the train is there, below 0 if it is. */
  gap: number;
  v: number;
};
const line: Line = { out: 0, nx: 0, nz: 0, keeps: 0, gap: 0, v: 0 };
const at = { s: 0, off: 0, y: 0 };
const way = newOn();
/** That, or null if there is no train to mind. The same one is given every time. */
export function lineBy(w: World, x: number, y: number, z: number, tick: number): Line | null {
  const all = railsOf(w);
  const q = all && beside(x, z, at);
  if (!all || !q || y < q.y - 2 || y > q.y + 2) return null;
  const { now } = trainAt(all.plan, Math.floor(tick));
  const v = Math.abs(now.v);
  const gap = ahead(now, q.s);
  if (gap > v * WARY + 3 || gap < -NOSE - TAIL - 1) return null;
  const side = q.off < 0 ? -1 : 1;
  on(q.s, way);
  line.out = q.off * side;
  line.nx = -way.dz * side;
  line.nz = way.dx * side;
  line.keeps = y > q.y + 0.6 ? ON_DECK : KEEPS;
  line.gap = gap;
  line.v = v;
  return line;
}
/** Whether it is on the line with nowhere to jump to and the train upon it. */
export function caught(w: World, { x, y, z }: { x: number; y: number; z: number }, tick: number): boolean {
  const l = lineBy(w, x, y, z, tick);
  return !!l && l.keeps === KEEPS && l.out < 1.9 && l.gap < l.v * LATE + 0.5;
}

/**
 * Its places in each car, front to back, as cars.ts has those: to the right, up and behind, and how far it is turned
 * from the way the engine faces. By the driver, on top of the coal, on a seat at either window or in the aisle, at
 * either end of the wagon, at either door of the freight car, and out at the very back or on the caboose's floor.
 * The last of them is always on the floor, with room round it for ducklings.
 */
const PLACES: readonly (readonly (readonly [right: number, up: number, back: number, turn: number])[])[] = [
  [[-0.8, 1.25, 2.35, 0]],
  [[0, 2.1, -0.5, 0]],
  [
    [0.92, 1.52, -1.5, -Math.PI / 2],
    [-0.92, 1.52, -0.35, Math.PI / 2],
    [0, 1.1, 0.5, 0],
  ],
  [
    [0, 1.1, 2.95, Math.PI],
    [0, 1.1, -2.95, 0],
  ],
  [
    [0.9, 1.1, 0.2, -Math.PI / 2],
    [-0.9, 1.1, -0.2, Math.PI / 2],
  ],
  [
    [-0.35, 1.1, 2.7, Math.PI],
    [0, 1.1, -1.7, 0],
  ],
];
export const placesIn = (car: number) => PLACES[car]?.length ?? 0;
/**
 * What the train's cars are called in an act (told.ts RIDE), among the fleet's numbers, which begin at 0. It is its own
 * opposite.
 */
export const carNo = (car: number) => -1 - car;
const place = { x: 0, y: 0, z: 0, yaw: 0 };
/** Where that place is, in a car standing so. The same one is given every time. */
export function placeIn(f: Frame | undefined, car: number, n: number): typeof place | null {
  const s = PLACES[car]?.[n];
  if (!s || !f) return null;
  outOf(f, s[0], s[1], s[2], place);
  place.yaw = Math.atan2(-f.fx, -f.fz) + s[3];
  return place;
}
export const frameOf = (w: World, car: number, tick: number): Frame | undefined => {
  const all = railsOf(w);
  return all && car >= 0 && car < CARS.length ? trainAt(all.plan, Math.floor(tick)).cars[car] : undefined;
};
