// What the server says of the railway, and where what it has to find lies. Where the train is follows from the first of
// these alone.
import { STATIONS } from './route.ts';
import { STOWED } from './cars.ts';
import { newOn, on } from './line.ts';

/** How many numbers each has in Told.riding: their id, which car they are in, and where they are in it, x, y and z. */
export const EACH = 5;
export type Told = {
  /** The tick play began at, how many it lasts and the number the train was dealt, and then from which tick to which it stands still out on the line, each time, for plan.ts Plan. */ rails: readonly [
    since: number,
    whole: number,
    seed: number,
    ...halts: number[],
  ];
  /** Who is on it, EACH numbers each. */ riding: number[];
  /** What lies in the freight car, by cars.ts STOWED, and then on the platforms, by PLATFORM: 0 for nothing, or one more than its place in gear.ts KINDS. */ goods: number[];
  /** How often the bell, the whistle and what is on the wagon have been hit. */ knocks: readonly [
    bell: number,
    whistle: number,
    load: number,
  ];
};
/** How high a platform is over the bed, and how far from the middle of the line its edge and its back are. */
export const DECK = 1;
export const BRINK = 1.65;
export const BACK = 5.65;
/**
 * Along each as it was built, from its middle, and out from the line, where things lie on it: before the shelter's
 * bench, and by the clock.
 */
const LEFT = [
  [-1.6, 4],
  [6.2, 2.6],
] as const;
export const PLATFORM: readonly (readonly [x: number, y: number, z: number])[] = STATIONS.flatMap(q =>
  LEFT.map(([a, o]) => {
    const p = on(q.at - q.side * a, newOn());
    const at = on(q.at, newOn());
    return [p.x - at.dz * o * q.side, at.y + DECK, p.z + at.dx * o * q.side] as const;
  }),
);
export const GOODS = STOWED.length + PLATFORM.length;
