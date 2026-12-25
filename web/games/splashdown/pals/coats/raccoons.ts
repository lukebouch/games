// What raccoons are made of, in each of their coats. The last is the one hardly anybody ever sees.
import { INK, SIDES } from '../../wildlife/bones.ts';
import type { Build } from '../body.ts';
import { eyes, mouth, pricked, wags } from '../face.ts';
import { kerchief } from './trimmings.ts';

type Raccoon = { c: string; dark: string; pale: string; belly: string; ring: string; legs?: string; panda?: true };
/** How thick each ring of a tail is, from its root. */
const RINGS = [0.14, 0.16, 0.16, 0.16, 0.11];
function raccoonOf(k: Raccoon): Build {
  const eye = { w: 0.29, y: 0.07, z: -0.15, size: 0.054, c: k.panda ? INK : '#f4efe2' };
  const jaw = { w: 0.12, long: 0.1, y: -0.04, z: -0.14, c: k.pale };
  const ears = {
    x: 0.108,
    y: 0.14,
    z: -0.02,
    w: 0.1,
    h: 0.1,
    d: 0.045,
    c: k.panda ? k.pale : k.c,
    inner: k.panda ? k.dark : k.pale,
    tip: k.pale,
    out: 0.28,
  };
  return {
    hip: 0.25,
    out: 0.105,
    thick: 0.1,
    thin: 0.075,
    paw: [0.045, 0.13],
    fore: [k.legs ?? k.c, k.dark, k.dark],
    hind: [k.legs ?? k.c, k.dark, k.dark],
    chest: [[0.27, 0.25, 0.28, k.c, 0, 0.055, -0.01]],
    rump: [[0.32, 0.31, 0.32, k.c, 0, 0.08, 0.03]],
    belly: [0.29, 0.26, 0.07, k.c, k.belly],
    marks: { rump: [[0.2, 0.04, 0.3, k.panda ? k.c : k.belly, 0, 0.235, 0]] },
    neck: { y: 0.12, z: -0.1, long: 0.09, up: 0.6, w: 0.19, h: 0.19, c: k.c },
    collar: kerchief(0.225, 0.225),
    tailAt: [0.1, 0.16],
    head(r, m, q) {
      r.box(0.29, 0.22, 0.19, k.c, 0, 0.05, -0.055);
      if (q.far > 1) return;
      if (k.panda) {
        r.box(0.13, 0.085, 0.1, k.pale, 0, 0.005, -0.19);
        for (const s of SIDES)
          r.box(0.1, 0.09, 0.03, k.pale, s * 0.09, 0.12, -0.14)
            .box(0.07, 0.09, 0.14, k.pale, s * 0.125, 0, -0.08)
            .box(0.03, 0.1, 0.02, k.dark, s * 0.075, 0.0, -0.156);
      } else {
        r.box(0.296, 0.085, 0.15, k.dark, 0, 0.065, -0.09)
          .box(0.25, 0.045, 0.02, k.pale, 0, 0.13, -0.152)
          .box(0.05, 0.12, 0.022, k.dark, 0, 0.1, -0.154)
          .box(0.13, 0.085, 0.12, k.pale, 0, 0, -0.2);
        for (const s of SIDES) {
          if (!q.far) r.box(0.075, 0.08, 0.06, k.pale, s * 0.115, -0.015, -0.13);
        }
      }
      r.box(0.06, 0.045, 0.035, INK, 0, 0.035, -0.265);
      eyes(r, m, q, eye);
      mouth(r, m, q, jaw);
      pricked(r, m, q, ears);
    },
    tail(r, m, q) {
      r.rx(-0.45 + 0.7 * m.tail + m.go * 0.2).ry(
        0.25 * Math.sin(q.t * 1.5 + q.n) + wags(m, 0) * 0.5 + (q.n & 1 ? 1 : -1) * m.curl,
      );
      if (q.far > 1) {
        r.box(0.15, 0.15, 0.42, k.ring, 0, 0, 0.22);
        return;
      }
      for (let i = 0; i < 5; i++)
        r.move(0, 0, i ? 0.092 : 0.03)
          .rx(0.09 * m.tail)
          .ry((q.n & 1 ? 0.35 : -0.35) * m.curl + wags(m, i * 0.2) * 0.14)
          .box(RINGS[i], RINGS[i], 0.105, i & 1 ? k.dark : k.ring, 0, 0, 0.04);
    },
  };
}
export const RACCOONS = [
  raccoonOf({ c: '#8b8791', dark: '#3a3742', pale: '#f3eff3', belly: '#6d6974', ring: '#b2aeb8' }),
  raccoonOf({ c: '#9b7a5c', dark: '#43302a', pale: '#fbe9cf', belly: '#7b5d44', ring: '#c9a883' }),
  raccoonOf({ c: '#c9c2b6', dark: '#6d6458', pale: '#fffaf0', belly: '#aaa295', ring: '#e6e0d4' }),
  raccoonOf({ c: '#5b5a6b', dark: '#23222d', pale: '#d9d8e6', belly: '#454453', ring: '#8c8a9e' }),
  raccoonOf({
    c: '#cf5b2c',
    dark: '#5a2a24',
    pale: '#fff1dc',
    belly: '#4a2320',
    ring: '#eb9a56',
    legs: '#5a2a24',
    panda: true,
  }),
];
