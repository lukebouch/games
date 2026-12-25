// What piglets are made of, in each of their coats. The last is the one hardly anybody ever sees.
import { SIDES } from '../../wildlife/bones.ts';
import type { Build } from '../body.ts';
import { eyes, mouth, wags } from '../face.ts';
import { sometimes } from '../moves.ts';
import { COAL, CREAM, ROSE, dots } from './trimmings.ts';

type Piglet = {
  c: string;
  pink: string;
  snout: string;
  rump?: string;
  belly?: string;
  ear?: string;
  marks?: Build['marks'];
  stripes?: string;
  wings?: true;
  leg?: string;
};
const EYE = { w: 0.27, y: 0.08, z: -0.156, size: 0.054 };
function pigletOf(k: Piglet): Build {
  const jaw = { w: 0.13, long: 0.09, y: -0.055, z: -0.15, c: k.pink };
  return {
    hip: 0.2,
    out: 0.1,
    thick: 0.095,
    thin: 0.082,
    paw: [0.05, 0.105],
    fore: [k.c, k.leg ?? k.pink, '#7a5a58'],
    hind: [k.rump ?? k.c, k.leg ?? k.rump ?? k.c, '#7a5a58'],
    chest: [[0.31, 0.29, 0.3, k.c, 0, 0.065, -0.01]],
    rump: [[0.33, 0.31, 0.3, k.rump ?? k.c, 0, 0.07, 0.02]],
    belly: [0.325, 0.3, 0.065, k.belly ?? k.c, k.pink],
    marks: { chest: k.marks?.chest, rump: k.marks?.rump },
    neck: { y: 0.1, z: -0.13, long: 0.05, up: 0.35, w: 0.24, h: 0.23, c: k.c },
    tailAt: [0.13, 0.17],
    // Four little rubber boots, for the mud.
    boot(r, q) {
      r.up(0.128, 0.105, 0.125, q.trim, 0, 0, -0.005).up(0.134, 0.022, 0.135, CREAM, 0, 0.09, -0.005);
    },
    head(r, m, q) {
      r.box(0.27, 0.23, 0.2, k.c, 0, 0.03, -0.07);
      if (q.far > 1) return;
      const sniffs = Math.sin(q.t * 13 + q.n) * 0.006 * (m.down + 0.4);
      r.box(0.15, 0.115, 0.09, k.snout, 0, 0.005 + sniffs, -0.2).box(
        0.165,
        0.125,
        0.03,
        k.pink,
        0,
        0.005 + sniffs,
        -0.245,
      );
      if (!q.far) {
        for (const s of SIDES)
          r.box(0.03, 0.05, 0.02, '#b0566a', s * 0.036, 0.008 + sniffs, -0.256).box(
            0.06,
            0.05,
            0.02,
            ROSE,
            s * 0.1,
            -0.03,
            -0.166,
          );
      }
      eyes(r, m, q, EYE);
      mouth(r, m, q, jaw);
      for (const s of SIDES) {
        r.push()
          .move(s * 0.095, 0.135, -0.03)
          .rz(-s * (0.35 + m.flap * 0.4 + 0.3 * sometimes(q, 2.9 + s * 0.6, 0.3, s)))
          .up(0.115, 0.09, 0.045, k.ear ?? k.c)
          .move(0, 0.09, -0.005)
          .rx(-0.95 - m.flap * 0.5 + 0.55 * Math.max(0, m.prick))
          .up(0.095, 0.085, 0.04, k.ear ?? k.c);
        if (!q.far) r.up(0.06, 0.07, 0.01, k.snout, 0, 0, 0.022);
        r.pop();
      }
    },
    tail(r, m, q) {
      if (q.far > 1) return;
      r.rz(wags(m, 0.5));
      const c = k.rump ?? k.c;
      r.box(0.035, 0.035, 0.07, c, 0, 0, 0.02)
        .box(0.035, 0.075, 0.035, c, 0.02, 0.03, 0.055)
        .box(0.065, 0.035, 0.035, c, -0.005, 0.062, 0.07)
        .box(0.035, 0.05, 0.035, c, -0.03, 0.04, 0.085)
        .box(0.04, 0.03, 0.04, k.snout, -0.012, 0.02, 0.1);
    },
    tack(r, m, q) {
      if (k.stripes && !q.far) {
        for (const s of [-0.09, 0, 0.09]) r.box(0.035, 0.31, 0.34, k.stripes, s, 0.004, 0);
        for (const s of SIDES) r.box(0.334, 0.03, 0.36, k.stripes, 0, 0.05 * s + 0.02, 0);
      }
      if (!k.wings || q.far > 1) return;
      // No use to it whatever, though it tries.
      const beats = Math.sin(q.t * 26) * (0.2 + 0.8 * Math.max(m.air, m.go * 0.5, m.wag * 0.6));
      for (const s of SIDES)
        r.push()
          .move(s * 0.13, 0.15, -0.05)
          .rz(s * (0.75 + beats * 0.5))
          .rx(0.25)
          .box(0.13, 0.03, 0.13, '#ffffff', s * 0.07, 0, 0)
          .box(0.11, 0.028, 0.09, '#e8f1fb', s * 0.17, 0, 0.03)
          .box(0.06, 0.026, 0.06, '#ffffff', s * 0.24, 0, 0.05)
          .pop();
    },
  };
}
const PINK = '#f7b3b0';
export const PIGLETS = [
  pigletOf({ c: PINK, pink: '#f59c9f', snout: '#ef8c93' }),
  pigletOf({
    c: '#38343f',
    pink: '#e79ba0',
    snout: '#c97a82',
    belly: PINK,
    leg: PINK,
    marks: { chest: [[0.315, 0.295, 0.13, PINK, 0, 0.065, 0.07]] },
  }),
  pigletOf({ c: '#d9793f', pink: '#eda271', snout: '#c06a3c', ear: '#b85f2d' }),
  pigletOf({
    c: '#f6cfc4',
    pink: '#f3a9a2',
    snout: '#ef9a98',
    marks: {
      chest: dots(COAL, 0.152, 0.206, [
        [-1, 0.12, -0.04, 0.1],
        [1, 0.02, 0.05, 0.08],
        [0, 0, 0.02, 0.09],
      ]),
      rump: dots(COAL, 0.162, 0.222, [
        [-1, 0.02, 0.03, 0.09],
        [1, 0.12, -0.03, 0.12],
        [0, 0, 0.08, 0.08],
      ]),
    },
  }),
  pigletOf({ c: '#a5703f', pink: '#c79465', snout: '#84553a', stripes: '#e9c58e', ear: '#84553a' }),
  pigletOf({ c: '#fbd3da', pink: '#f7b0bf', snout: '#f29bb0', wings: true }),
];
