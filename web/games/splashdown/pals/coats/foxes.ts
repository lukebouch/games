// What foxes are made of, in each of their coats. The last is the one hardly anybody ever sees.
import { INK, SIDES, type Block } from '../../wildlife/bones.ts';
import { sideOf, type Build } from '../body.ts';
import { eyes, mouth, pricked, wags } from '../face.ts';
import { CREAM, SNOW } from './trimmings.ts';

type Fox = {
  c: string;
  under: string;
  leg: string;
  ear: string;
  tip: string;
  big?: number;
  inner?: string;
  tails?: 2;
  eye?: string;
  mark?: string;
  back?: string;
};
/** With an end that flies out behind as it goes. */
const scarf: Build['collar'] = (r, long, m, q) => {
  if (q.far > 1) return;
  r.push()
    .move(0, 0, -long * 0.25)
    .box(0.2, 0.2, 0.09, q.trim);
  if (!q.far) r.box(0.205, 0.205, 0.025, CREAM);
  r.move(sideOf(q) * 0.1, 0.03, 0.02)
    .rx(-0.9 + 0.9 * m.go + 0.2 * Math.sin(q.t * 3))
    .ry(0.12 * Math.sin(q.t * (2 + 9 * m.go)))
    .box(0.035, 0.075, 0.2, q.trim, 0, 0, 0.1);
  if (!q.far) r.box(0.037, 0.077, 0.03, CREAM, 0, 0, 0.16).box(0.037, 0.077, 0.02, CREAM, 0, 0, 0.2);
  r.pop();
};
function headOf(f: Fox): Build['head'] {
  const eye = { w: 0.24, y: 0.066, z: -0.124, size: 0.05, c: f.eye ?? '#d98a2b' };
  const jaw = { w: 0.09, long: 0.13, y: -0.045, z: -0.15, c: f.under };
  const big = f.big ?? 1;
  const ears = {
    x: 0.078 + (big - 1) * 0.02,
    y: 0.12,
    z: -0.01,
    w: 0.1 * big,
    h: 0.17 * big,
    d: 0.045,
    c: f.c,
    inner: f.inner ?? CREAM,
    tip: f.ear,
    out: 0.14 + (big - 1) * 0.35,
  };
  return (r, m, q) => {
    r.box(0.24, 0.185, 0.19, f.c, 0, 0.04, -0.045).box(0.105, 0.085, 0.11, f.c, 0, 0.012, -0.185);
    if (q.far > 1) return;
    r.box(0.11, 0.045, 0.12, f.under, 0, -0.03, -0.185)
      .box(0.07, 0.055, 0.09, f.c, 0, 0, -0.27)
      .box(0.05, 0.042, 0.035, INK, 0, 0.018, -0.32);
    // Tufts on its cheeks.
    for (const s of SIDES) {
      r.push()
        .move(s * 0.115, -0.015, -0.05)
        .rz(s * 0.35)
        .box(0.06, 0.12, 0.13, f.under)
        .pop();
      if (!q.far) r.box(0.05, 0.05, 0.02, f.under, s * 0.07, 0.01, -0.142);
    }
    if (f.mark && !q.far)
      r.box(0.035, 0.09, 0.02, f.mark, 0, 0.09, -0.142)
        .box(0.03, 0.03, 0.02, f.mark, -0.05, 0.105, -0.142)
        .box(0.03, 0.03, 0.02, f.mark, 0.05, 0.105, -0.142);
    eyes(r, m, q, eye);
    mouth(r, m, q, jaw);
    pricked(r, m, q, ears);
  };
}
/** Nearly as long as the rest of it, and it goes to sleep under that. Wet, there is hardly anything to it. */
const tailOf =
  (f: Fox): Build['tail'] =>
  (r, m, q) => {
    const side = sideOf(q);
    const few = q.far > 1;
    const w = 1 - 0.5 * q.damp;
    for (let i = 0; i < (f.tails ?? 1); i++) {
      const lean = f.tails ? (i ? 0.42 : -0.42) : 0;
      r.push()
        .rx(-0.55 + 0.75 * m.tail + 0.25 * m.go - 0.2 * m.lie)
        .ry(wags(m, 0) * 0.6 + lean + side * m.curl * 0.9 + 0.12 * Math.sin(q.t * 1.7 + q.n + i))
        .box(0.09, 0.09, 0.14, f.c, 0, 0, 0.05)
        .move(0, 0, 0.11)
        .ry(wags(m, 0.4) * 0.5 + lean * 0.3 + side * m.curl * 0.8)
        .rx(0.05 + 0.12 * Math.sin(q.t * 2.1 + i))
        .box(0.15 * w, 0.15 * w, 0.18, f.c, 0, 0, 0.07);
      if (few) {
        r.box(0.14, 0.14, 0.24, f.c, 0, 0, 0.24).pop();
        continue;
      }
      r.move(0, 0, 0.15)
        .ry(wags(m, 0.8) * 0.5 + side * m.curl * 0.8)
        .rx(0.1)
        .box(0.18 * w, 0.18 * w, 0.2, f.c, 0, 0, 0.07)
        .move(0, 0, 0.16)
        .ry(side * m.curl * 0.7)
        .rx(0.12)
        .box(0.15 * w, 0.15 * w, 0.14, f.tip, 0, 0, 0.05)
        .box(0.09, 0.09, 0.08, f.tip, 0, 0, 0.14)
        .pop();
    }
  };
const foxOf = (f: Fox): Build => ({
  hip: 0.31,
  out: 0.08,
  thick: 0.08,
  thin: 0.06,
  paw: [0.045, 0.115],
  fore: [f.c, f.leg, f.leg],
  hind: [f.c, f.leg, f.leg],
  chest: [[0.21, 0.23, 0.27, f.c, 0, 0.035, -0.02]],
  rump: [[0.21, 0.21, 0.25, f.c, 0, 0.03, 0.02]],
  belly: [0.185, 0.18, 0.04, f.c, f.under],
  marks: {
    chest: [
      [0.16, 0.17, 0.05, f.under, 0, -0.005, -0.15],
      ...(f.back ? [[0.215, 0.05, 0.27, f.back, 0, 0.13, 0.01] as Block] : []),
    ],
    rump: f.back ? [[0.215, 0.05, 0.24, f.back, 0, 0.115, 0]] : [],
  },
  neck: { y: 0.11, z: -0.08, long: 0.14, up: 0.85, w: 0.155, h: 0.155, c: f.c },
  collar: scarf,
  tailAt: [0.08, 0.13],
  head: headOf(f),
  tail: tailOf(f),
});
export const FOXES = [
  foxOf({ c: '#e8743a', under: CREAM, leg: '#3a2a33', ear: '#3a2a33', tip: CREAM }),
  foxOf({
    c: '#f4f7fb',
    under: '#ffffff',
    leg: '#e1e8f0',
    ear: '#d3dce6',
    tip: '#ffffff',
    eye: '#2f3c52',
    inner: '#e6c3c0',
  }),
  foxOf({ c: '#474a5a', under: '#8b90a3', leg: '#2b2c38', ear: '#2b2c38', tip: SNOW, back: '#8b90a3', eye: '#ffb52e' }),
  foxOf({ c: '#b9824e', under: '#efe0c4', leg: '#43343a', ear: '#43343a', tip: SNOW, back: '#5a4146' }),
  foxOf({
    c: '#eec88d',
    under: '#fff4dc',
    leg: '#e2b472',
    ear: '#e2b472',
    tip: '#7a5236',
    big: 1.65,
    inner: '#f6b9a4',
  }),
  foxOf({
    c: '#fbf6ec',
    under: '#ffffff',
    leg: '#e2473f',
    ear: '#e2473f',
    tip: '#e2473f',
    tails: 2,
    mark: '#e2473f',
    eye: '#ffb52e',
    inner: '#f3a7a0',
  }),
];
