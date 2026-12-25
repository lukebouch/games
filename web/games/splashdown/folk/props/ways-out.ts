// What the island's people leave in: a cellar, a balloon, a fistful of smaller ones, and a boat.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { DOLLY, FINCHES, NORMAN, OTTOLINE } from '../people.ts';
import { CREAM, DEAL, INK, IRON } from '../things.ts';
import { type Setting } from './setting.ts';

const SAIL = '#efe3c8';

/** Two doors in the ground, `open` from 0 to 1, with steps down to somewhere warm. */
export function hatch(r: Rig, open: number, far: number, o: Setting) {
  const C = '#6b8a96';
  const a = open * 2.1;
  r.up(1.5, 0.16, 1.7, '#a9a39a').up(1.2, 0.175, 1.4, open > 0.02 ? '#241c1a' : tint(C, 0.7));
  if (open > 0.02) {
    o.glow(true);
    r.up(0.9, 0.18, 0.5, '#f0a94a', 0, 0, 0.35);
    o.glow(false);
    if (!far) {
      for (let i = 0; i < 3; i++) r.up(1, 0.185 + i * 0.002, 0.13, '#8d877e', 0, 0, -0.55 + i * 0.28);
    }
  }
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.62, 0.2, 0)
      .rz(-s * a)
      .box(0.61, 0.07, 1.42, C, -s * 0.305, 0, 0);
    if (!far)
      r.box(0.55, 0.03, 0.12, tint(C, 0.75), -s * 0.305, 0.045, -0.5)
        .box(0.55, 0.03, 0.12, tint(C, 0.75), -s * 0.305, 0.045, 0.5)
        .box(0.05, 0.06, 0.22, INK, -s * 0.52, 0.06, 0);
    r.pop();
  }
}

const SEWN: Record<number, readonly string[]> = {
  [DOLLY]: ['#e0637c', '#fff4de', '#f2a3b3', '#e0637c'],
  [FINCHES]: ['#4a6a8c', '#d9b45e', '#8fb7c4', '#7a9a62'],
  [OTTOLINE]: ['#e2513f', '#f1c23c', '#3f86d8', '#c46ad0'],
  [NORMAN]: ['#2fb0a8', '#f08a3a', '#fff4de', '#e2694f'],
};
/** How wide a balloon is at each height, in metres, from the mouth up. */
const ROUND = [0.9, 1.9, 2.9, 3.7, 4.1, 4.1, 3.6, 2.6, 1.3];
const TIER = 0.5;
const MOUTH = 2.5;
/**
 * Out of old curtains, mostly. `full` is how much air is in it, 0 to 1, and until there is any it lies folded in the
 * basket.
 */
export function balloon(r: Rig, who: number, full: number, o: Setting, two: boolean) {
  const cloth = SEWN[who] ?? ['#e2513f', '#f1c23c', '#3f86d8', '#fff4de'];
  const { far, t } = o;
  const w = two ? 2.1 : 1.35;
  const C = '#b98a4e';
  r.push().move(two ? 0.5 : 0, 0, 0);
  r.up(w, 0.1, 1.35, tint(C, 0.7));
  for (const s of [-1, 1]) {
    r.up(0.09, 0.85, 1.35, C, s * (w / 2 - 0.045), 0.05, 0)
      .up(w, 0.85, 0.09, C, 0, 0.05, s * 0.63)
      .up(0.13, 0.09, 1.42, '#8a4a34', s * (w / 2 - 0.045), 0.88, 0)
      .up(w + 0.06, 0.09, 0.13, '#8a4a34', 0, 0.88, s * 0.63);
    if (!far)
      r.up(0.095, 0.05, 1.37, tint(C, 0.82), s * (w / 2 - 0.045), 0.4, 0)
        .up(w + 0.02, 0.05, 0.095, tint(C, 0.82), 0, 0.4, s * 0.63)
        .up(0.2, 0.34, 0.2, '#e6d3a4', s * (w / 2 + 0.06), 0.42, s * 0.3);
  }
  if (full <= 0) {
    cloth.forEach((c, i) =>
      r
        .push()
        .move(((i % 2) - 0.5) * w * 0.4, 0.5 + (i > 1 ? 0.28 : 0), ((i % 3) - 1) * 0.24)
        .ry(i * 0.9)
        .up(w * 0.55, 0.36, 0.75, c)
        .pop(),
    );
    r.pop();
    return;
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1])
      r.limb(
        x * (w / 2 - 0.06),
        0.9,
        z * 0.62,
        x * 0.42 * (0.4 + full * 0.6),
        MOUTH * (0.45 + full * 0.55),
        z * 0.42 * (0.4 + full * 0.6),
        0.03,
        CREAM,
      );
  }
  // The burner, whenever it wants more.
  r.box(0.3, 0.14, 0.3, IRON, 0, 1.95 * (0.5 + full * 0.5), 0);
  if (full < 1 || Math.sin(t * 1.1) > 0.35) {
    o.glow(true);
    r.up(0.17, 0.42 + Math.sin(t * 31) * 0.08, 0.17, '#ffb03c', 0, 2.02 * (0.5 + full * 0.5), 0).up(
      0.09,
      0.3,
      0.09,
      '#fff3c0',
      0,
      2.04 * (0.5 + full * 0.5),
      0,
    );
    o.glow(false);
  }
  r.move(0, MOUTH * (0.45 + full * 0.55), 0).rz(Math.sin(t * 0.7) * 0.03 + (1 - full) * 0.5);
  ROUND.forEach((q, i) => {
    const d = q * (0.18 + 0.82 * full);
    const h = TIER * (0.25 + 0.75 * full);
    for (let k = 0; k < (far > 1 ? 1 : 2); k++)
      r.push()
        .ry((k * Math.PI) / 4)
        .up(d, h * 1.02, d * 0.72, cloth[(i + k) % 4], 0, i * h, 0)
        .up(d * 0.72, h, d, cloth[(i + k + 1) % 4], 0, i * h, 0)
        .pop();
  });
  r.pop();
}
/**
 * For anyone in a hurry to be higher up: a fistful of party balloons, blown up one after another. The rig is at their
 * feet.
 */
export function bunch(r: Rig, full: number, t: number, far: number) {
  const n = far > 1 ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, Math.max(0, full * n - i));
    const a = i * 2.4 + 0.4;
    const d = i ? 0.38 + (i % 3) * 0.14 : 0;
    const x = 0.36 + Math.cos(a) * d + Math.sin(t * 1.2 + i) * 0.05;
    const z = -0.1 + Math.sin(a) * d;
    const y = 3.1 + (i % 4) * 0.3;
    const s = 0.5 * u;
    const c = ['#e2513f', '#f1c23c', '#3f86d8', '#5fb257', '#c46ad0', '#f08a3a'][i % 6];
    if (u <= 0) continue;
    if (!far) r.limb(0.36, 2.1, -0.1, x, y - s * 0.6, z, 0.012, CREAM);
    r.push()
      .move(x, y, z)
      .ry(a)
      .box(s * 0.8, s * 1.12, s, c)
      .box(s, s * 0.98, s * 0.8, c);
    if (!far) r.box(0.07, 0.06, 0.07, tint(c, 0.8), 0, -s * 0.6, 0);
    r.pop();
  }
}
/**
 * Going forward to -z, with its water at the rig. `row` is how far on in a stroke it is, or null while the oars are in.
 */
export function boat(r: Rig, c: string, row: number | null, o: Setting) {
  const { far } = o;
  const dk = tint(c, 0.75);
  const TRIM = '#f4ecd6';
  r.up(0.95, 0.1, 2.2, '#8a5a34', 0, -0.12, 0.1);
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.52, 0.1, 0.15)
      .rz(-s * 0.16)
      .box(0.08, 0.5, 2.15, c)
      .box(0.12, 0.07, 2.2, TRIM, 0, 0.26, 0)
      .pop()
      .push()
      .move(s * 0.29, 0.14, -1.2)
      .ry(s * 0.72)
      .rz(-s * 0.1)
      .box(0.08, 0.54, 0.85, c)
      .box(0.12, 0.07, 0.9, TRIM, 0, 0.28, 0)
      .pop();
  r.box(1.05, 0.5, 0.08, dk, 0, 0.1, 1.22)
    .box(1.05, 0.07, 0.12, TRIM, 0, 0.36, 1.22)
    .box(0.12, 0.6, 0.12, TRIM, 0, 0.16, -1.5);
  if (far > 1) return;
  r.box(1, 0.06, 0.3, '#a9793f', 0, 0.2, 0.35).box(0.9, 0.06, 0.25, '#a9793f', 0, 0.2, -0.6);
  for (const s of [-1, 1]) {
    r.push().move(s * 0.56, 0.4, 0);
    if (row === null)
      r.move(-s * 0.34, -0.1, 0.1)
        .box(0.05, 0.05, 1.9, DEAL)
        .box(0.16, 0.03, 0.4, DEAL, 0, 0, -0.95);
    else
      r.ry(s * Math.cos(row) * 0.5)
        .rz(-s * (0.16 + Math.max(0, Math.sin(row)) * -0.34))
        .box(1.9, 0.05, 0.05, DEAL, s * 0.55, 0, 0)
        .box(0.42, 0.03, 0.17, DEAL, s * 1.6, 0, 0);
    r.pop();
  }
  if (!far) {
    r.up(0.05, 0.75, 0.05, INK, 0, 0.2, 1.3)
      .box(0.18, 0.05, 0.18, INK, 0, 0.92, 1.3)
      .box(0.18, 0.05, 0.18, INK, 0, 0.66, 1.3);
    if (o.dark) o.glow(true);
    r.box(0.13, 0.2, 0.13, o.dark ? '#ffd98a' : '#cfe3e6', 0, 0.79, 1.3);
    if (o.dark) o.glow(false);
    r.up(0.4, 0.14, 0.4, SAIL, 0, -0.02, 0.85);
  }
}
