// What dogs are made of, in each of their coats. The last is the one hardly anybody ever sees.
import type { Rig } from '../../../../kit/three/rig.ts';
import { INK, SIDES, type Block } from '../../wildlife/bones.ts';
import type { Build, Look } from '../body.ts';
import { eyes, floppy, mouth, pricked, wags } from '../face.ts';
import { sometimes, type Moves } from '../moves.ts';
import { COAL, ROSE, SNOW, band, dots, tag } from './trimmings.ts';

type Ears = 'flop' | 'long' | 'half' | 'prick';
type Dog = {
  c: string;
  under: string;
  face: string;
  snout: string;
  leg: string;
  paw: string;
  hind?: string;
  ears: Ears;
  ear: string;
  lobe?: string;
  tail: 'plume' | 'curl' | 'whip' | 'stub';
  tip: string;
  hip?: number;
  w?: number;
  rump?: string;
  ruff?: string;
  blaze?: string;
  eye?: string;
  white?: string;
  brow?: string;
  beard?: string;
  saddle?: string;
  marks?: Build['marks'];
  jumper?: readonly [string, string];
};
function dogOf(d: Dog): Build {
  const w = d.w ?? 1;
  const rump = d.rump ?? d.c;
  return {
    hip: d.hip ?? 0.4,
    out: 0.1 * w,
    thick: 0.105,
    thin: 0.082,
    paw: [0.055, 0.15],
    fore: [d.c, d.leg, d.paw],
    hind: [rump, d.hind ?? d.leg, d.paw],
    chest: [[0.29 * w, 0.32, 0.33, d.jumper?.[0] ?? d.c, 0, 0.05, -0.02]],
    rump: [[0.27 * w, 0.28, 0.3, rump, 0, 0.05, 0.02]],
    belly: [0.25 * w, 0.24, 0.055, d.jumper?.[1] ?? d.saddle ?? d.c, d.under],
    marks: marksOf(d, w),
    neck: { y: 0.16, z: -0.09, long: 0.17, up: 0.95, w: 0.2 * w, h: 0.2, c: d.ruff ?? d.c },
    collar: band(0.235 * w, 0.235, 0.42, tag),
    tailAt: [0.15, 0.15],
    head: headOf(d),
    tail: tailOf(d),
    tack: d.jumper && stripesOf(d.jumper[0], w),
  };
}
/** Its bib, its ruff, its saddle, the bands of its jumper, and whatever else is only its own. */
function marksOf(d: Dog, w: number): Build['marks'] {
  const chest: Block[] = [[0.21 * w, 0.2, 0.05, d.ruff ?? d.under, 0, 0.02, -0.185]];
  const rump: Block[] = [];
  if (d.ruff) chest.push([0.33 * w, 0.24, 0.12, d.ruff, 0, 0.09, -0.12]);
  if (d.saddle) {
    chest.push([0.3 * w, 0.12, 0.3, d.saddle, 0, 0.165, 0.02]);
    rump.push([0.28 * w, 0.1, 0.24, d.saddle, 0, 0.15, -0.03]);
  }
  if (d.jumper)
    chest.push([0.3 * w, 0.33, 0.06, d.jumper[1], 0, 0.05, 0.02], [0.3 * w, 0.33, 0.05, d.jumper[1], 0, 0.05, -0.12]);
  return { chest: [...chest, ...(d.marks?.chest ?? [])], rump: [...rump, ...(d.marks?.rump ?? [])] };
}
/** The stripes of its jumper, round its middle. */
const stripesOf =
  (c: string, w: number): Build['tack'] =>
  (r, _, q) => {
    if (q.far) return;
    for (let i = 0; i < 3; i++) r.box(0.262 * w, 0.25, 0.055, c, 0, 0, -0.16 + i * 0.13);
  };
function headOf(d: Dog): Build['head'] {
  const eye = { w: 0.27, y: 0.095, z: -0.149, size: 0.062, c: d.eye };
  const jaw = { w: 0.15, long: 0.16, y: -0.045, z: -0.15, c: d.face };
  const ears = earsOf(d);
  return (r, m, q) => {
    r.box(0.27, 0.24, 0.23, d.c, 0, 0.055, -0.05).box(0.16, 0.115, 0.17, d.snout, 0, 0.015, -0.235);
    if (q.far > 1) return;
    r.box(0.275, 0.1, 0.13, d.face, 0, -0.025, -0.075).box(0.085, 0.06, 0.05, INK, 0, 0.065, -0.315);
    if (d.blaze) r.box(0.075, 0.19, 0.03, d.blaze, 0, 0.09, -0.16).box(0.07, 0.03, 0.15, d.blaze, 0, 0.07, -0.23);
    if (d.white) {
      for (const s of SIDES) r.box(0.1, 0.12, 0.02, d.white, s * 0.082, 0.05, -0.164);
    }
    if (d.beard) r.box(0.17, 0.09, 0.1, d.beard, 0, -0.06, -0.26).box(0.12, 0.07, 0.06, d.beard, 0, -0.1, -0.24);
    eyes(r, m, q, eye);
    if (!q.far) brows(r, m, q, d.brow ?? d.face);
    mouth(r, m, q, jaw);
    ears(r, m, q);
  };
}
/** They go up when it wants something. */
function brows(r: Rig, m: Moves, q: Look, c: string) {
  for (const s of SIDES)
    r.push()
      .move(s * 0.078, 0.158 + 0.014 * sometimes(q, 5.3, 1.2, s) + m.cock * s * 0.03, -0.167)
      .rz(-s * (0.12 + 0.35 * m.sad))
      .box(0.07, 0.024, 0.02, c)
      .pop();
}
function earsOf({ ears, ear, lobe }: Dog): Build['head'] {
  if (ears === 'flop' || ears === 'long') {
    const [y, z, h, deep] = ears === 'flop' ? [0.165, -0.02, 0.2, 0.13] : [0.14, -0.015, 0.29, 0.14];
    const hung = { x: 0.135, y, z, w: 0.055, h, d: deep, c: ear, end: lobe };
    return (r, m, q) => floppy(r, m, q, hung);
  }
  if (ears === 'prick') {
    const up = { x: 0.09, y: 0.165, z: -0.01, w: 0.105, h: 0.17, d: 0.05, c: ear, inner: ROSE };
    return (r, m, q) => pricked(r, m, q, up);
  }
  // Half of each stands up, and the rest of it folds over.
  return (r, m) => {
    for (const s of SIDES)
      r.push()
        .move(s * 0.1, 0.17, -0.01)
        .rz(-s * 0.2)
        .up(0.1, 0.1, 0.06, ear)
        .move(0, 0.1, -0.01)
        .rx(-1.1 - m.flap * 0.4 + 0.5 * Math.max(0, m.prick))
        .box(0.095, 0.08, 0.04, lobe ?? ear, 0, 0.02, 0)
        .pop();
  };
}
function tailOf(d: Dog): Build['tail'] {
  switch (d.tail) {
    case 'stub':
      return (r, m) => {
        r.rx(0.9).ry(wags(m, 0.6)).box(0.08, 0.08, 0.13, d.tip, 0, 0, 0.05);
      };
    case 'curl':
      return (r, m, q) => {
        const up = m.tail;
        r.rx(-0.1 + 0.95 * up)
          .ry(wags(m, 0.2))
          .box(0.12, 0.13, 0.16, d.c, 0, 0, 0.06)
          .move(0, 0, 0.13)
          .rx(1.15 * up);
        if (q.far > 1) return;
        r.box(0.13, 0.14, 0.16, d.c, 0, 0, 0.05)
          .move(0, 0, 0.12)
          .rx(1.2 * up)
          .box(0.12, 0.12, 0.15, d.tip, 0, 0, 0.05);
      };
    default:
      return longTail(d.rump ?? d.c, d.tip, d.tail === 'plume' ? 1 : 0.6);
  }
}
const longTail =
  (c: string, tip: string, thick: number): Build['tail'] =>
  (r, m, q) => {
    const up = m.tail;
    r.rx(-0.75 + 1.25 * up)
      .ry(wags(m, 0))
      .box(0.075 * thick + 0.02, 0.08 * thick + 0.02, 0.18, c, 0, 0, 0.08)
      .move(0, 0, 0.16)
      .rx(0.18 * up)
      .ry(wags(m, 0.5))
      .box(0.085 * thick + 0.012, 0.11 * thick + 0.01, 0.18, c, 0, -0.012 * thick, 0.07);
    if (q.far > 1) return;
    r.move(0, 0, 0.15)
      .rx(0.25 * up)
      .ry(wags(m, 1))
      .box(0.07 * thick + 0.008, 0.1 * thick, 0.16, tip, 0, -0.01 * thick, 0.06);
  };
export const DOGS = [
  dogOf({
    c: '#e8a951',
    under: '#f7d79c',
    face: '#f4cd88',
    snout: '#f7d79c',
    leg: '#efbb6b',
    paw: '#f7d79c',
    ears: 'flop',
    ear: '#c9842f',
    tail: 'plume',
    tip: '#f7d79c',
  }),
  dogOf({
    c: COAL,
    under: SNOW,
    face: SNOW,
    snout: SNOW,
    leg: SNOW,
    hind: COAL,
    paw: SNOW,
    ears: 'half',
    ear: COAL,
    tail: 'plume',
    tip: SNOW,
    ruff: SNOW,
    blaze: SNOW,
    brow: COAL,
    rump: COAL,
  }),
  dogOf({
    c: '#b9652f',
    under: SNOW,
    face: SNOW,
    snout: SNOW,
    leg: SNOW,
    paw: SNOW,
    ears: 'long',
    ear: '#93481f',
    tail: 'whip',
    tip: SNOW,
    blaze: SNOW,
    saddle: '#3c2f33',
    rump: '#b9652f',
    brow: '#e09a5c',
  }),
  dogOf({
    c: '#6f7d92',
    under: SNOW,
    face: SNOW,
    snout: SNOW,
    leg: SNOW,
    paw: SNOW,
    ears: 'prick',
    ear: '#56627a',
    tail: 'curl',
    tip: SNOW,
    ruff: '#eef1f6',
    eye: '#6cc7ff',
    white: SNOW,
    saddle: '#56627a',
    brow: SNOW,
  }),
  dogOf({
    c: SNOW,
    under: SNOW,
    face: SNOW,
    snout: SNOW,
    leg: SNOW,
    paw: SNOW,
    ears: 'flop',
    ear: COAL,
    tail: 'whip',
    tip: COAL,
    brow: '#b9b4ba',
    marks: {
      chest: dots(COAL, 0.142, 0.207, [
        [-1, 0.12, -0.08, 0.07],
        [-1, 0, 0.05, 0.06],
        [-1, -0.05, -0.12, 0.045],
        [1, 0.1, 0.06, 0.075],
        [1, 0.02, -0.1, 0.06],
        [1, -0.06, 0.02, 0.04],
        [0, 0, -0.08, 0.07],
        [0, 0, 0.09, 0.055],
      ]),
      rump: dots(COAL, 0.132, 0.187, [
        [-1, 0.1, 0.02, 0.08],
        [-1, 0.02, -0.08, 0.05],
        [1, 0.08, -0.05, 0.06],
        [1, 0, 0.07, 0.075],
        [0, 0, 0.05, 0.07],
        [0, 0, -0.1, 0.05],
      ]),
    },
  }),
  dogOf({
    c: '#b6a893',
    under: '#d8cdb9',
    face: '#e6ddcb',
    snout: '#cbbda6',
    leg: '#a4957f',
    paw: '#8d7f6c',
    ears: 'half',
    ear: '#7d7061',
    tail: 'stub',
    tip: '#a4957f',
    beard: '#ece4d4',
    brow: '#ece4d4',
    hip: 0.32,
    w: 0.95,
    saddle: '#968873',
  }),
  dogOf({
    c: '#ef9b4a',
    under: SNOW,
    face: SNOW,
    snout: SNOW,
    leg: SNOW,
    paw: SNOW,
    ears: 'prick',
    ear: '#ef9b4a',
    tail: 'stub',
    tip: SNOW,
    blaze: SNOW,
    ruff: SNOW,
    hip: 0.22,
    w: 1.05,
    marks: { rump: [[0.2, 0.2, 0.03, SNOW, 0, 0, 0.17]] },
  }),
  dogOf({
    c: '#8e4a2b',
    under: '#c98650',
    face: '#c98650',
    snout: '#a55a34',
    leg: '#a55a34',
    paw: '#c98650',
    ears: 'long',
    ear: '#6a3420',
    tail: 'whip',
    tip: '#6a3420',
    hip: 0.19,
    w: 0.92,
    jumper: ['#e6483c', '#fff4e0'],
  }),
];
