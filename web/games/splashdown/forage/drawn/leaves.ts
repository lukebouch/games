// What a plant is drawn from (../models.ts), and the leaves most of them have.
import type { Rig } from '../../../../kit/three/rig.ts';
import { TAU } from '../../toys/craft.ts';

export const GREEN = 0;
export const RIPE = 1;
export const PICKED = 2;
export type State = typeof GREEN | typeof RIPE | typeof PICKED;
/**
 * How one is to be drawn. `n` is a number of its own to grow by, `far` leaves out what can't be seen from there, `when`
 * is the season, 0 for spring, and `shine` is called with what lights the boxes after it: itself, or the day.
 */
export type Look = {
  n: number;
  state: State;
  far: boolean;
  when: number;
  /** Snow lies on it. */ white: boolean;
  shine(on: boolean): void;
};
/** Draws one kind, `f` being the numbers that make each plant of it its own. */
export type Draw = (r: Rig, f: () => number, l: Look) => void;

export const some = (f: () => number, from: number, to: number) => from + f() * (to - from);
export const of = <T>(f: () => number, l: readonly T[]) => l[Math.floor(f() * l.length) % l.length];
/**
 * A leaf that goes out from where the frame is and bends over, `l` long and `w` wide, along z. `up` is how steeply it
 * sets off, and `bend` how far it falls over.
 */
export function leaf(r: Rig, l: number, w: number, c: string, tip: string, up: number, bend: number) {
  r.push()
    .rx(-up)
    .box(w, 0.025, l * 0.5, c, 0, 0, l * 0.25)
    .move(0, 0, l * 0.47)
    .rx(bend)
    .box(w * 0.78, 0.024, l * 0.34, c, 0, 0, l * 0.16)
    .move(0, 0, l * 0.31)
    .rx(bend)
    .box(w * 0.44, 0.023, l * 0.24, tip, 0, 0, l * 0.1)
    .pop();
}
type Rosette = {
  n: number;
  long: number;
  wide: number;
  /** The colours they are, one of them each. */ cs: readonly string[];
  tip: string;
  up: number;
  bend: number;
  /** How high off the ground they start. */ y?: number;
};
/** Leaves all round, from one height, `up` and `bend` as for one. */
export function rosette(r: Rig, f: () => number, { n, long, wide, cs, tip, up, bend, y = 0.03 }: Rosette) {
  const turn = f() * TAU;
  for (let i = 0; i < n; i++) {
    r.push()
      .move(0, y, 0)
      .ry(turn + (i * TAU) / n + some(f, -0.2, 0.2))
      .move(0, 0, 0.03);
    leaf(r, long * some(f, 0.8, 1.15), wide, of(f, cs), tip, up + some(f, -0.15, 0.15), bend);
    r.pop();
  }
}
/** A little snow lying at a place. */
export const cap = (r: Rig, l: Look, w: number, x: number, y: number, z: number) => {
  if (l.white) r.box(w, w * 0.28, w * 0.9, '#fbfdff', x, y, z);
};
