// What else than guns a fighter carries, and what shines on them, out of boxes.
import { C, STEEL } from '../../engine/look.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { SLOSH } from './rules.ts';

const { ink, cream, yellow, lens } = C;
const HOT = '#8c2f39';
const GLINT = '#e58a8a';
const EIGHTH = Math.PI / 4;

/** Eight sides out of two boxes, lying along z. */
function tube(r: Rig, t: number, l: number, c: string, x = 0, y = 0, z = 0) {
  r.box(t, t, l, c, x, y, z)
    .push()
    .move(x, y, z)
    .rz(EIGHTH)
    .box(t * 0.82, t * 0.82, l, c)
    .pop();
  return r;
}
/** Where a light goes under the barrel. */
export const UNDER = [0, -0.13, -0.36] as const;

/** A ball of paint with a fuse, about its middle. */
export function grenade(r: Rig, c: string) {
  r.box(0.23, 0.14, 0.14, c).box(0.14, 0.23, 0.14, c).box(0.14, 0.14, 0.23, c).box(0.18, 0.18, 0.18, c);
  r.box(0.235, 0.04, 0.145, ink).box(0.145, 0.04, 0.235, ink).box(0.185, 0.04, 0.185, ink);
  r.box(0.08, 0.06, 0.08, STEEL, 0, 0.14, 0)
    .limb(0, 0.17, 0, 0.05, 0.25, 0.02, 0.022, cream)
    .box(0.045, 0.045, 0.045, yellow, 0.06, 0.27, 0.025);
}
/** Thermal ones, a block with a big eye and a little one, about their middle, looking along -z. */
export function binoculars(r: Rig, c: string) {
  r.box(0.03, 0.03, 0.01, GLINT, -0.1, 0.025, -0.197).box(0.11, 0.11, 0.02, HOT, -0.08, 0, -0.185);
  tube(r, 0.15, 0.08, STEEL, -0.08, 0, -0.14);
  r.box(0.05, 0.05, 0.02, lens, 0.11, 0.02, -0.16)
    .box(0.08, 0.08, 0.05, STEEL, 0.11, 0.02, -0.13)
    .box(0.03, 0.03, 0.02, yellow, 0.11, -0.05, -0.115);
  r.box(0.36, 0.16, 0.22, ink).box(0.365, 0.05, 0.225, c, 0, -0.06, 0);
  for (const s of [-1, 1]) r.box(0.03, 0.12, 0.16, c, s * 0.19, 0.01, 0);
  r.box(0.2, 0.03, 0.14, STEEL, -0.04, 0.09, 0)
    .box(0.04, 0.02, 0.04, yellow, 0.12, 0.09, 0.03)
    .box(0.04, 0.02, 0.04, c, 0.12, 0.09, -0.04)
    .box(0.025, 0.14, 0.025, ink, 0.16, 0.13, 0.08);
  r.box(0.3, 0.1, 0.02, STEEL, 0, 0.01, 0.115);
  for (const s of [-1, 1]) r.box(0.11, 0.11, 0.05, ink, s * 0.085, 0.01, 0.14);
}
/** Half of how wide the bucket is at the bottom and at its rim, and how tall it is. */
const PAIL = { foot: 0.13, rim: 0.17, tall: 0.32 };
/** A steel bucket on its foot, open at the top, with `c` inside: up to near the rim, or once it is `thrown`, a last bit. */
export function bucket(r: Rig, c: string, thrown: boolean) {
  const { foot, rim, tall } = PAIL;
  const wide = (y: number) => foot + ((rim - foot) * y) / tall;
  r.up(foot * 2, 0.03, foot * 2, STEEL);
  for (const s of [-1, 1]) {
    const x = (foot + rim) / 2;
    r.up(0.025, tall, x * 2, STEEL, s * x, 0, 0).up(x * 2, tall, 0.025, STEEL, 0, 0, s * x);
    r.up(0.05, 0.035, rim * 2 + 0.05, ink, s * rim, tall - 0.02, 0);
    r.up(rim * 2 + 0.05, 0.035, 0.05, ink, 0, tall - 0.02, s * rim);
    // A band of their colour, and what ran down the outside.
    r.up(0.03, 0.08, wide(0.16) * 2 + 0.03, c, s * wide(0.16), 0.1, 0);
    r.up(wide(0.16) * 2 + 0.03, 0.08, 0.03, c, 0, 0.1, s * wide(0.16));
  }
  const full = thrown ? 0.05 : tall - 0.07;
  r.up(wide(full) * 2 - 0.02, 0.02, wide(full) * 2 - 0.02, c, 0, full, 0);
}
/** When the paint leaves it, of the way through a swing. */
const OUT = SLOSH.wind / SLOSH.busy;
const smooth = (x: number) => {
  const f = Math.min(1, Math.max(0, x));
  return f * f * (3 - 2 * f);
};
/**
 * How the bucket is held `u` of the way through a swing: how far it is tipped, back above 0 and out below, how far it is
 * reached out, how far it is still down out of sight, from 0 to 1, and whether the paint has left it.
 */
export function swung(u: number) {
  const back = smooth(u / (OUT * 0.7));
  const out = smooth((u - OUT * 0.7) / 0.22);
  const down = Math.max(1 - smooth(u / (OUT * 0.6)), smooth((u - 0.65) / 0.35));
  return { tip: back * 0.45 - out * 2.1, reach: out - back * 0.3, down, thrown: u >= OUT };
}
/** A flashlight, or the light under a gun. Its lens is drawn apart, as it glows. */
export function torch(r: Rig): Rig {
  return r.box(0.07, 0.07, 0.22, ink).box(0.1, 0.1, 0.06, STEEL, 0, 0, -0.12);
}

/** The light on a high rank's stalk, drawn as glowing by whoever draws it. */
export function beacon(r: Rig) {
  r.box(0.12, 0.12, 0.12, yellow).push().ry(EIGHTH).box(0.09, 0.16, 0.09, yellow).pop();
}
