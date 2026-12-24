// The outside of the plane everyone jumps from, as round as an old flying boat. The hold itself is models.ts's own, as people walk about in it.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../paintball/look.ts';
import { HOLD_H, HOLD_L, HOLD_W, RAMP } from '../flight.ts';
import { disc } from './body-clothes.ts';

const { ink, yellow } = C;
/** Neither side's colour: it brings everyone. */
export const BELLY = '#ff8a1f', LINE = '#12b5b0';
const SHELL = '#f4ecd6', GLASS = '#2b4a6b', X = HOLD_W / 2, Z = HOLD_L / 2, TOP = HOLD_H, W = HOLD_W + 0.5, up = Math.PI / 2;

/** Over the roof and under the floor, along the hold. */
export function back(r: Rig) { r.soft(W - 0.1, 1.15, HOLD_L + 0.6, SHELL, 0, TOP + 0.55, 0, 1).soft(W, 1.1, HOLD_L + 0.4, BELLY, 0, -0.72, 0, 1); }
export function nose(r: Rig) {
  const from = -Z - 0.15; r.box(W, TOP + 1.2, 0.9, SHELL, 0, TOP / 2 + 0.2, from - 0.45).box(W, 0.7, 0.9, BELLY, 0, -0.62, from - 0.44); r.soft(W, 0.9, 2.2, BELLY, 0, -0.62, from - 1.1, 1).soft(W, TOP + 1.9, 2.2, SHELL, 0, TOP / 2 + 0.22, from - 1.1, 0.75).soft(W + 0.05, 0.5, 2.1, LINE, 0, 1.1, from - 1.12, 0.5);
  r.push().move(0, TOP / 2 - 0.1, from - 1.4).rx(-up).dome(W - 0.1, 5.4, TOP + 1.7, SHELL).pop();
  // The windows of the cockpit wrap round it, with pillars between them.
  r.push().move(0, TOP - 0.55, from - 3.6).rx(0.42).ball(4.9, 1.35, 3.9, GLASS).pop(); for (const x of [-1.25, 0, 1.25]) r.bone(x, TOP + 0.1, from - 3.7 + Math.abs(x) * 0.35, x * 1.08, TOP - 0.95, from - 5.35 + Math.abs(x) * 0.4, 0.16, 0.16, SHELL);
  r.ball(1.7, 1.6, 1.4, ink, 0, TOP / 2 - 0.1, from - 6.4);
}
/** Its back end over the ramp, coming to a point. The sides beside the ramp are drawn with that. */
export function tail(r: Rig) {
  const end = Z + RAMP; r.soft(W, 1.15, RAMP + 1, SHELL, 0, TOP + 0.55, Z + RAMP / 2, 1).push().move(0, TOP + 0.55, end + 0.1).rx(up).dome(W - 0.1, 9.6, 1.12, SHELL).pop();
  // The fin leans back, with the badge on it, over the little wing.
  r.push().move(0, TOP + 0.4, end + 4.3).rx(0.3).soft(0.5, 7.6, 5.4, LINE, 0, 3.6, 0, 1, 0.5).soft(0.42, 1.6, 2.95, BELLY, 0, 7.1, 0, 1, 0.9).pop();
  r.push().move(0, TOP + 4.1, end + 5.5).ry(up); for (const s of [-1, 1]) { disc(r, 1.9, 0.1, yellow, 0, 0, s * 0.21); disc(r, 1.0, 0.12, BELLY, 0, 0, s * 0.22); } r.pop();
  for (const s of [-1, 1]) r.bone(s * 0.2, TOP + 1.05, end + 6.2, s * 7.9, TOP + 1.25, end + 6.7, 3.2, 1.9, SHELL, 0.11).bone(s * 7.6, TOP + 1.24, end + 6.68, s * 8.3, TOP + 1.26, end + 6.72, 1.95, 1.8, BELLY, 0.13);
}
export function wing(r: Rig, t: number, engines: readonly number[], along: number, high: number) {
  r.soft(HOLD_W - 0.2, 0.9, 5.8, SHELL, 0, TOP + 1.05, along, 1);
  for (const s of [-1, 1]) r.bone(s * 1.6, high, along, s * 18.6, high + 0.45, along + 0.1, 5.4, 2.9, SHELL, 0.13).bone(s * 18.2, high + 0.44, along + 0.1, s * 19.9, high + 0.48, along + 0.12, 3.05, 2.4, BELLY, 0.145).ball(0.4, 0.35, 0.7, s < 0 ? '#ff5a48' : '#6cf08a', s * 21, high + 0.5, along - 0.3);
  for (const [i, x] of engines.entries()) {
    const y = high - 0.55; r.fill(1.5, 1.5, 6, SHELL, x, y, along - 2.3, 1).push().move(x, y, along - 4.35).rx(-up).can(1.54, 0.7, 1.54, LINE, 0, 0, 0, 0.92, 0.3).can(1.05, 0.3, 1.05, ink, 0, 0.45, 0).can(0.55, 1, 0.55, yellow, 0, 1, 0, 0.2, 1).pop();
    r.push().move(x, y, along - 5.25).rz((i & 1 ? -1 : 1) * t * 23 + i); for (let k = 0; k < 2; k++) r.push().rz(k * up).ball(0.4, 4.4, 0.1, ink).ball(0.32, 0.5, 0.12, yellow, 0, 1.92, 0).ball(0.32, 0.5, 0.12, yellow, 0, -1.92, 0).pop(); r.pop();
  }
  for (const s of [-1, 1]) r.fill(1.1, 1.5, 7.6, BELLY, s * (X + 0.45), -0.45, 1, 1);
}
