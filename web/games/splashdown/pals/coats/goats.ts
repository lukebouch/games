// What little goats are made of, in each of their coats. The last is the one hardly anybody ever sees.
import { INK, SIDES, type Block } from '../../wildlife/bones.ts';
import type { Build } from '../body.ts';
import { eyes, mouth, wags } from '../face.ts';
import { sometimes } from '../moves.ts';
import { CREAM, GOLD, ROSE, SNOW, band, dots } from './trimmings.ts';

type Goat = {
  c: string;
  under: string;
  leg: string;
  hoof: string;
  head: string;
  ear: string;
  blaze?: string;
  horn?: string;
  rump?: string;
  back?: string;
  marks?: Build['marks'];
  daisies?: true;
};
/** A chain of daisies round its neck. */
const DAISIES = [
  [-0.07, 0.05],
  [0.07, 0.05],
  [-0.075, -0.04],
  [0.075, -0.04],
  [-0.03, 0.085],
  [0.03, 0.085],
  [-0.03, -0.085],
  [0.03, -0.085],
] as const;
const daisies: Build['collar'] = (r, long, _, q) => {
  if (q.far > 1) return;
  r.push()
    .move(0, 0, -long * 0.35)
    .box(0.15, 0.165, 0.03, '#4fa24a');
  if (!q.far) {
    for (const [x, y] of DAISIES) r.box(0.05, 0.05, 0.036, '#ffffff', x, y, 0).box(0.02, 0.02, 0.044, GOLD, x, y, 0);
  }
  r.pop();
};
const bell = band(0.145, 0.16, 0.4, (r, q, m) => {
  r.rx(-0.9 + 0.5 * Math.sin(q.t * 11) * Math.max(m.go, m.air))
    .box(0.03, 0.03, 0.03, INK, 0, -0.01, 0)
    .box(0.075, 0.075, 0.075, GOLD, 0, -0.055, 0)
    .box(0.03, 0.025, 0.03, '#8a6420', 0, -0.1, 0);
});
const EYE = { w: 0.18, y: 0.06, z: -0.108, size: 0.05, c: '#f2c14a' };
function goatOf(k: Goat): Build {
  const jaw = { w: 0.11, long: 0.1, y: -0.04, z: -0.13, c: k.under };
  return {
    hip: 0.36,
    out: 0.08,
    thick: 0.08,
    thin: 0.058,
    paw: [0.05, 0.075],
    fore: [k.c, k.leg, k.hoof],
    hind: [k.rump ?? k.c, k.leg, k.hoof],
    chest: [[0.21, 0.23, 0.24, k.c, 0, 0.03, 0]],
    rump: [[0.21, 0.22, 0.24, k.rump ?? k.c, 0, 0.035, 0.01]],
    belly: [0.205, 0.2, 0.03, k.rump ?? k.c, k.under],
    marks: {
      chest: [
        [0.13, 0.12, 0.03, k.under, 0, -0.02, -0.12],
        ...(k.back ? [[0.06, 0.03, 0.24, k.back, 0, 0.145, 0] as Block] : []),
        ...(k.marks?.chest ?? []),
      ],
      rump: [...(k.back ? [[0.06, 0.03, 0.24, k.back, 0, 0.145, 0] as Block] : []), ...(k.marks?.rump ?? [])],
    },
    neck: { y: 0.12, z: -0.07, long: 0.17, up: 1.05, w: 0.115, h: 0.13, c: k.head },
    collar: k.daisies ? daisies : bell,
    tailAt: [0.12, 0.12],
    head(r, m, q) {
      r.box(0.17, 0.165, 0.17, k.head, 0, 0.03, -0.04).box(0.125, 0.11, 0.12, k.head, 0, 0.005, -0.165);
      if (q.far > 1) return;
      r.box(0.13, 0.06, 0.05, k.under, 0, -0.01, -0.21).box(0.06, 0.03, 0.02, '#e79a98', 0, 0.02, -0.235);
      if (k.blaze) r.box(0.06, 0.1, 0.19, k.blaze, 0, 0.07, -0.115);
      // Eyes with their middles on their sides.
      eyes(r, m, q, EYE);
      mouth(r, m, q, jaw);
      if (!q.far) r.box(0.04, 0.05, 0.035, k.under, 0, -0.08, -0.19);
      for (const s of SIDES) {
        r.push()
          .move(s * 0.055, 0.105, -0.01)
          .rz(-s * 0.16)
          .rx(0.35)
          .up(0.042, 0.06, 0.042, k.horn ?? '#8f8578')
          .up(0.03, 0.045, 0.03, k.horn ?? '#6f665c', 0, 0.06, 0)
          .pop();
        // Held out to the sides, and flapping.
        r.push()
          .move(s * 0.08, 0.075, 0)
          .rz(s * (0.25 * m.prick - 0.25 - m.flap * 0.5 - 0.4 * sometimes(q, 2.6 + s * 0.5, 0.35, s)))
          .ry(s * 0.35)
          .box(0.15, 0.03, 0.075, k.ear, s * 0.075, 0, 0);
        if (!q.far) r.box(0.1, 0.012, 0.045, ROSE, s * 0.075, -0.013, -0.015);
        r.pop();
      }
    },
    tail(r, m, q) {
      r.rx(0.95 + 0.3 * m.tail - 1.2 * m.sad)
        .ry(wags(m, 0.8) + 0.5 * sometimes(q, 2.3, 0.4) * Math.sin(q.t * 30))
        .box(0.07, 0.045, 0.12, k.rump ?? k.c, 0, 0, 0.05);
      if (q.far < 2) r.box(0.05, 0.02, 0.1, k.under, 0, -0.024, 0.05);
    },
  };
}
export const GOATS = [
  goatOf({ c: SNOW, under: '#ffffff', leg: '#efeae0', hoof: '#6b625c', head: SNOW, ear: '#f1e4d6' }),
  goatOf({
    c: '#3a343c',
    under: '#d08a4c',
    leg: '#d08a4c',
    hoof: '#2a252c',
    head: '#3a343c',
    ear: '#d08a4c',
    blaze: '#d08a4c',
  }),
  goatOf({ c: SNOW, under: '#ffffff', leg: SNOW, hoof: '#5d5048', head: '#a4552f', ear: '#8a4425', blaze: SNOW }),
  goatOf({
    c: '#c98f5a',
    under: '#f4dfc2',
    leg: '#e8c79c',
    hoof: '#54453d',
    head: '#c98f5a',
    ear: '#a87042',
    back: '#5c4033',
    marks: {
      chest: dots(CREAM, 0.103, 0.146, [
        [-1, 0.06, 0.02, 0.06],
        [1, 0.03, -0.04, 0.05],
        [1, 0.1, 0.06, 0.04],
      ]),
      rump: dots(CREAM, 0.103, 0.146, [
        [-1, 0.03, -0.03, 0.055],
        [-1, 0.1, 0.06, 0.05],
        [1, 0.05, 0.04, 0.065],
      ]),
    },
  }),
  goatOf({
    c: '#8f939f',
    under: '#d5d8e0',
    leg: '#4a4c58',
    hoof: '#2c2d36',
    head: '#7b7f8c',
    ear: '#5c5f6b',
    blaze: '#e7e9ee',
    back: '#4a4c58',
  }),
  goatOf({
    c: '#fff3d2',
    under: '#ffffff',
    leg: '#fbe6b4',
    hoof: '#e0a526',
    head: '#fff3d2',
    ear: '#fbe6b4',
    horn: '#ffc52e',
    daisies: true,
  }),
];
