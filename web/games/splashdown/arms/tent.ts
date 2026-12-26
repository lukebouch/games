// How a tent looks, out of boxes: pitched, and rolled up in its bag.
import { C, STEEL, tint } from '../../../engine/look.ts';
import { roll } from '../../../engine/splat.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TENT } from './rules.ts';
import { GLEAM, WATER } from './soakers.ts';

const { ink, cream, yellow } = C;
const HIDE = '#7a4526';
const WOOD = '#b0764a';
const Q = Math.PI / 4;
const { w: WIDE, d: DEEP, door: DOOR, high: HIGH } = TENT;
/** How thick its cloth is, how many stripes it has along, and how many steps there are to a gable. */
const THICK = 0.06;
const STRIPES = 5;
const STEPS = 7;

/** How it stands: how high its walls and its ridge are, how steep its roof is, and how long down each side. */
type Pitch = { c: string; up: number; wall: number; top: number; steep: number; slope: number };

/**
 * A tent of striped cloth with a flag on it, its doorway toward +z. `up` is how much of its height it stands to, `lean`
 * how far it hangs over, and `hits` how much water has hit it.
 */
export function tent(r: Rig, c: string, up = 1, lean = 0, hits = 0, t = 0) {
  const wall = TENT.wall * up;
  const top = TENT.top * up;
  const steep = Math.atan2(top - wall, WIDE / 2);
  const p: Pitch = { c, up, wall, top, steep, slope: Math.hypot(top - wall, WIDE / 2) + 0.12 };
  r.push().rz(lean);
  r.up(WIDE - 0.1, 0.03, DEEP - 0.1, tint(c, 0.6), 0, 0.01, 0);
  stripes(r, p);
  gable(r, p, -DEEP / 2 + THICK / 2, false);
  gable(r, p, DEEP / 2 - THICK / 2, true);
  pine(r, up);
  trimmings(r, p, t);
  for (let i = 0; i < hits; i++) splash(r, p, i);
  r.pop();
}
/** Its walls and its roof. */
function stripes(r: Rig, { c, wall, top, steep, slope }: Pitch) {
  const s = DEEP / STRIPES;
  const cloth = (i: number) => (i & 1 ? cream : c);
  for (let i = 0; i < STRIPES; i++) {
    const z = (i + 0.5) * s - DEEP / 2;
    for (const e of [-1, 1]) {
      r.up(THICK, wall, s, cloth(i), e * (WIDE / 2 - THICK / 2), 0, z);
      r.push()
        .move(0, top, z)
        .rz(-e * steep)
        .box(slope, THICK, s, cloth(i), (e * slope) / 2, -THICK / 2, 0)
        .box(0.03, 0.13, s * 0.86, cloth(i + 1), e * (slope - 0.02), -0.09, 0)
        .pop();
    }
  }
}
/** An end of it, in steps that keep inside the roof: all of it, or round the doorway if it is `open`. */
function gable(r: Rig, { c, up, wall, top, steep, slope }: Pitch, z: number, open: boolean) {
  const back = tint(c, 0.86);
  if (!open) {
    r.up(WIDE - 0.08, wall, THICK, back, 0, 0, z);
  } else {
    for (const e of [-1, 1]) r.up((WIDE - DOOR) / 2, wall, THICK, cream, (e * (DOOR + (WIDE - DOOR) / 2)) / 2, 0, z);
  }
  for (let i = 0; i < STEPS - 1; i++) {
    const h = (top - wall) / STEPS;
    const y0 = wall + h * i;
    const wide = WIDE * (1 - (i + 1) / STEPS) - 0.02;
    if (!open || y0 + h > HIGH * up) r.up(wide, h + 0.01, THICK, open ? cream : back, 0, y0, z);
    else if (wide > DOOR) {
      for (const e of [-1, 1])
        r.up((wide - DOOR) / 2, h + 0.01, THICK, cream, (e * (DOOR + (wide - DOOR) / 2)) / 2, y0, z);
    }
  }
  // A deep hem along the edge of the roof covers the steps.
  for (const e of [-1, 1])
    r.push()
      .move(0, top, z)
      .rz(-e * steep)
      .box(slope, 0.24, 0.09, open ? c : cream, (e * slope) / 2, -0.1, 0)
      .pop();
}
/** A pine tree on the back, which is what most people see of it. */
function pine(r: Rig, up: number) {
  const z = DEEP / 2 + 0.012;
  r.up(0.12, 0.2 * up, 0.02, cream, 0, 0.28 * up, -z);
  for (const [wide, y] of [
    [0.86, 0.46],
    [0.62, 0.72],
    [0.36, 0.98],
  ])
    r.up(wide, 0.2 * up, 0.02, cream, 0, y * up, -z).up(
      wide * 0.62,
      0.1 * up,
      0.02,
      cream,
      0,
      (y + 0.18) * up,
      -z - 0.002,
    );
}
/** Its flaps, tied back, the ridge pole, a flag and its guys, or as much of that as there is while it lies flat. */
function trimmings(r: Rig, { c, up, wall, top }: Pitch, t: number) {
  const stands = up > 0.5;
  if (stands) {
    for (const e of [-1, 1])
      r.push()
        .move((e * DOOR) / 2, 0, DEEP / 2 + 0.05)
        .ry(e * 0.5)
        .up(0.12, wall * 1.1, 0.16, c, 0, 0.02, 0)
        .box(0.16, 0.06, 0.2, yellow, 0, wall * 0.62, 0)
        .pop();
  }
  r.box(0.07, 0.07, DEEP + 0.4, WOOD, 0, top + 0.02, 0)
    .box(0.09, 0.09, 0.09, yellow, 0, top + 0.02, -DEEP / 2 - 0.2)
    .box(0.09, 0.09, 0.09, yellow, 0, top + 0.02, DEEP / 2 + 0.2);
  if (!stands) return;
  r.up(0.03, 0.42, 0.03, STEEL, 0, top, DEEP / 2 + 0.12)
    .push()
    .move(0, top + 0.33, DEEP / 2 + 0.12)
    .ry(Math.sin(t * 3) * 0.2 + 0.4)
    .box(0.26, 0.17, 0.02, c, 0.14, 0, 0)
    .pop();
  for (const e of [-1, 1]) {
    for (const f of [-1, 1]) {
      const x = e * (WIDE / 2 + 0.55);
      const z = f * (DEEP / 2 + 0.35);
      r.limb((e * WIDE) / 2, wall, f * (DEEP / 2 - 0.1), x, 0.03, z, 0.022, cream).up(0.06, 0.12, 0.06, ink, x, 0, z);
    }
  }
}
/** The `i`th thing that has hit it, mostly on the back. */
function splash(r: Rig, { top, steep, slope }: Pitch, i: number) {
  const c = [tint(WATER, 0.7), WATER, GLEAM][i % 3];
  const q = 0.2 + 0.16 * roll(i, 2);
  const u = roll(i, 7) - 0.5;
  const v = roll(i, 9);
  if (i % 4) {
    r.box(q, q, 0.02, c, u * (WIDE - 0.7), 0.2 + v * (top * 0.62), -DEEP / 2 - 0.032 - i * 0.002).box(
      q * 0.4,
      q * 1.5,
      0.016,
      c,
      u * (WIDE - 0.7) + q * 0.2,
      0.1 + v * (top * 0.62),
      -DEEP / 2 - 0.031 - i * 0.002,
    );
    return;
  }
  const e = i % 2 ? 1 : -1;
  r.push()
    .move(0, top, u * (DEEP - 0.4))
    .rz(-e * steep)
    .box(q * 1.2, 0.02, q * 1.2, c, e * (0.35 + v * (slope - 0.7)), 0.012, 0)
    .pop();
}
/** The same rolled up in its bag, about its middle. */
export function bag(r: Rig, c: string) {
  for (let i = 0; i < 2; i++)
    r.push()
      .rx(i * Q)
      .box(0.78, 0.25, 0.25, c)
      .box(0.8, 0.19, 0.19, cream)
      .pop();
  for (const x of [-0.2, 0.2]) {
    for (let i = 0; i < 2; i++)
      r.push()
        .rx(i * Q)
        .box(0.06, 0.27, 0.27, HIDE, x, 0, 0)
        .pop();
  }
  r.limb(-0.2, 0.13, 0, 0.2, 0.13, 0, 0.03, HIDE)
    .box(0.24, 0.05, 0.05, HIDE, 0, 0.2, 0)
    .limb(-0.2, 0.13, 0, -0.1, 0.2, 0, 0.03, HIDE)
    .limb(0.2, 0.13, 0, 0.1, 0.2, 0, 0.03, HIDE);
  for (const [y, z] of [
    [0.04, 0.05],
    [-0.04, 0.02],
    [0.02, -0.05],
  ])
    r.box(0.98, 0.035, 0.035, STEEL, 0, y, z);
}
