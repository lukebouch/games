// What the looks of all craft are made of: their colours, wheels, steering wheels and flags.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C, STEEL } from '../../../../engine/look.ts';

export const { ink, cream, yellow } = C;
export { STEEL };
export const RED = '#f0503c';
export const BLUE = '#2f7de0';
export const TEAL = '#12b5b0';
export const ORANGE = '#ff8a1f';
export const PINK = '#ff7fb2';
export const WHITE = '#fbf7ea';
export const GREY = '#c9ced8';
export const DARK = '#39414f';
export const LAMP = '#fff3b8';
export const GLASS = '#9fd9ee';
export const BRASS = '#d9a441';
export const WOOD = '#b9834a';
const TYRE = '#2b2f38';
/** Back lamps, braking and not. */
export const STOP = '#ff4a3a';
export const TAIL = '#b8342a';
/** An eighth of a turn. */
export const EIGHTH = Math.PI / 4;
export const SIDES = [-1, 1] as const;
/** How one looks now. `t` is seconds, which stand still for less motion. */
export type Look = {
  steer: number;
  gas: number;
  speed: number;
  on: number;
  t: number;
  /** How far its wheels, paddles or propeller have turned. */
  spin: number;
  /** How far each wheel is from where it rests, front left, front right, back left, back right. */
  drop: readonly number[];
  /** Which of its colours it wears. */
  n: number;
  /** 0 near to, 1 further off, 2 far away. */
  far: 0 | 1 | 2;
  /** Whether anyone is at the wheel. */
  manned: boolean;
};

/** A kind of wheel: how far it is from its middle to the ground, how wide it is and the colour of its hub. */
export type Wheel = { big: number; wide: number; hub: string };
/** A wheel at the rig, turned by `steer` and rolled by `spin`, both in radians. Two boxes make it round enough. */
export function wheel(r: Rig, { big, wide, hub }: Wheel, steer: number, spin: number, far: number) {
  const d = big * 1.56;
  r.push().ry(-steer).rx(-spin).box(wide, d, d, TYRE);
  if (far < 2) {
    r.rx(EIGHTH)
      .box(wide * 0.98, d, d, TYRE)
      .box(wide + 0.03, big * 0.92, big * 0.92, hub)
      .rx(EIGHTH)
      .box(wide + 0.05, big * 0.8, big * 0.8, hub);
  }
  if (!far) {
    r.box(wide + 0.08, big * 0.3, big * 0.3, STEEL);
    for (let i = 0; i < 2; i++) r.rx(EIGHTH * 2).box(wide + 0.065, big * 0.16, big * 1.1, ink);
  }
  r.pop();
}
/** A steering wheel, its middle at the rig, turned by `turn` and tipped back by `tip`. */
export function helm(r: Rig, turn: number, tip: number, big: number) {
  r.push()
    .rx(tip)
    .rz(-turn * 1.9)
    .box(big * 1.4, 0.035, 0.035, ink, 0, big, 0)
    .box(big * 1.4, 0.035, 0.035, ink, 0, -big, 0)
    .box(0.035, big * 1.4, 0.035, ink, big, 0, 0)
    .box(0.035, big * 1.4, 0.035, ink, -big, 0, 0)
    .box(big * 2, 0.03, 0.025, GREY)
    .box(0.07, 0.07, 0.05, RED)
    .pop();
}
/** A cloth on a stick at the rig, blown back by how fast it goes. */
export function flag(r: Rig, tall: number, c: string, speed: number, t: number, c2 = WHITE) {
  const bend = Math.min(0.5, speed * 0.025);
  r.push()
    .rx(bend * 0.5)
    .up(0.03, tall, 0.03, GREY)
    .move(0, tall - 0.14, 0);
  for (let i = 0; i < 3; i++) {
    r.move(0, -0.01, 0.06)
      .ry(Math.sin(t * 9 - i * 1.3) * (0.25 + bend * 0.3))
      .box(0.02, 0.24 - i * 0.03, 0.13, i & 1 ? c2 : c, 0, 0, 0.05)
      .move(0, 0, 0.06);
  }
  r.pop();
}
