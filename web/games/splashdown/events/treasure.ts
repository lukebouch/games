// Brass catches the light through the last of the ebb. On dry sand, a gold cross marks the dig.
import type { Rig } from '../../../kit/three/rig.ts';
import { groundAt } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { clink, heap } from '../hunt/sounds.ts';
import { ease } from '../exact.ts';
import { CLOSING, LASTS } from './islands.ts';
import { exposed, MOUTHS, TREASURE } from './keys.ts';

const GOLD = '#ffca37';
const SUN = '#ffef88';
const INK = '#4a2831';
const TURQUOISE = '#4cf9da';
const RED = '#f65041';
const SAND = '#efc57c';
const BOTH = [-1, 1] as const;

/** A half-buried chest with two brass straps and a red cross on the lid. */
function buried(r: Rig, t: number, near: boolean) {
  r.up(1.42, 0.36, 0.84, INK)
    .up(1.34, 0.26, 0.88, '#ad502f', 0, 0.07, 0)
    .up(1.46, 0.15, 0.94, GOLD, 0, 0.34, 0)
    .up(1.36, 0.12, 0.79, '#8f3926', 0, 0.49, 0)
    .up(1.28, 0.08, 0.57, '#c46132', 0, 0.61, 0);
  for (const d of BOTH) {
    r.up(0.12, 0.59, 0.92, GOLD, d * 0.51, 0.05, 0).up(0.13, 0.1, 0.66, SUN, d * 0.51, 0.6, 0);
    r.box(0.26, 0.28, 0.12, GOLD, 0, 0.32, d * 0.48).box(0.08, 0.13, 0.13, INK, 0, 0.32, d * 0.49);
    r.push()
      .move(0, 0.72, 0)
      .ry(d * 0.64)
      .box(0.76, 0.04, 0.14, RED)
      .pop();
    if (near) {
      for (let i = 0; i < 5; i++)
        r.push()
          .move((i - 2) * 0.39, 0, 0.5 * d)
          .ry(i * 4.7)
          .box(0.48, 0.18 + (i % 3) * 0.09, 0.42, i % 2 ? SAND : '#e3b567')
          .pop();
    }
  }
  // The star turns slowly enough to read even when you're running up the beach.
  const rise = 1.67 + 0.12 * Math.sin(t * 2.4);
  r.push()
    .move(0, rise, 0)
    .ry(t * 1.6);
  for (const d of BOTH)
    r.push()
      .rz(d * 0.785)
      .box(0.18, 1, 0.18, GOLD)
      .pop();
  r.box(0.22, 0.22, 0.22, SUN).pop();
  if (!near) return;
  for (let i = 0; i < 10; i++) {
    const f = (t * 0.48 + i * 0.37) % 1;
    const a = i * 2.4;
    const size = 0.09 * Math.sin(f * Math.PI);
    r.push()
      .move(Math.cos(a) * 0.73, 0.6 + f * 1.7, Math.sin(a) * 0.6)
      .rz(0.785)
      .box(size, size, size, i % 2 ? SUN : '#fff8ef')
      .pop();
  }
}

/** A pair of marker buoys settles on either side of the walk into each grotto. */
function marker(r: Rig, t: number) {
  r.up(0.6, 0.23, 0.6, INK)
    .up(0.44, 0.4, 0.44, TURQUOISE, 0, 0.23, 0)
    .up(0.13, 2.1, 0.13, INK, 0, 0.63, 0)
    .up(0.28, 0.18, 0.28, GOLD, 0, 2.64, 0)
    .up(0.18, 0.18, 0.18, SUN, 0, 2.8, 0);
  r.push()
    .move(0, 2.3, 0)
    .ry(0.14 * Math.sin(t * 2))
    .box(0.8, 0.56, 0.09, '#077d84', 0.45, 0, 0)
    .box(0.72, 0.14, 0.1, TURQUOISE, 0.42, -0.21, 0)
    .move(0.48, 0.03, 0)
    .rz(0.785)
    .box(0.24, 0.24, 0.13, GOLD)
    .pop();
}

export function drawKeys(s: Stage, age: number, dug: number) {
  const { field } = s;
  const w = s.world();
  if (!w || age <= 0) return;
  const { things } = field;
  const r = things.rig;
  const t = s.now();
  const share = ease(Math.min(age, LASTS - age) / CLOSING);
  things.light = [0.45, 0.42, 0.24, 1];
  for (const q of MOUTHS) {
    if (!field.inView(q.x, 0, q.z, 5)) continue;
    for (const d of BOTH) {
      const x = q.x + d * 2;
      marker(
        r
          .reset()
          .move(x, groundAt(w, x, q.z), q.z)
          .scale(share),
        t,
      );
    }
  }
  if (!exposed(age)) return;
  for (const [i, q] of TREASURE.entries()) {
    const { x, y, z } = q;
    if (!field.inView(x, y + 1, z, 2)) continue;
    const eye = field.cam.position;
    const d = (eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2;
    if (d > 150 ** 2) continue;
    r.reset()
      .move(x, y, z)
      .ry(0.48 * i - 0.3);
    if (dug & (1 << i)) {
      if (d < 45 ** 2) r.box(1.3, 0.04, 0.88, '#946441').box(1, 0.06, 0.61, '#704b35');
    } else buried(r, t + i, d < 47 ** 2);
  }
}

export function uncover(s: Stage, bits: number) {
  for (const [i, { x, y, z }] of TREASURE.entries()) {
    if (!(bits & (1 << i))) continue;
    s.sound(heap, x, y, z);
    s.sound(clink, x, y, z);
    if (!s.field.inView(x, y + 1, z, 4)) continue;
    s.burst([x, y + 0.36, z], [0, 1, 0], SAND, 14, 0.8);
    s.burst([x, y + 0.7, z], [0, 1, 0], GOLD, 15, 0.65);
  }
}
