// Every hat on the island, out of boxes. Each is drawn from the brow, where a cap sits, looking along -z, and has
// something on it in the colour of whoever wears it.
import type { Rig } from '../../../kit/three/rig.ts';
import { C, STEEL, tint } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';

const { ink, cream, yellow, lens } = C;
const RED = '#f0503c';
const BLUE = '#2f7de0';
const TEAL = '#12b5b0';
const ORANGE = '#ff8a1f';
const PINK = '#ff8ab5';
const HIDE = '#7a4526';
const FELT = '#a9713f';
const STRAW = '#ecc865';
const WHITE = '#fffaf0';
const FUR = '#8a5a34';
const LEAF = '#4fae52';
const Q = Math.PI / 4;

/** Square with its corners off: `w` across, `h` tall, by the middle of its bottom. */
const puck = (r: Rig, w: number, h: number, c: string, y = 0, x = 0, z = 0, d = w) =>
  r.up(w, h, d * 0.76, c, x, y, z).up(w * 0.78, h, d, c, x, y, z);
/** A band round the crown, in their colour. */
const band = (r: Rig, w: number, c: string, y = 0.02, h = 0.06) => puck(r, w, h, c, y);
/** A flower facing up and out, about its middle. */
const daisy = (r: Rig, k: number, petals: string, heart = yellow) =>
  r
    .box(k, k * 0.45, k * 0.5, petals)
    .box(k * 0.5, k * 0.45, k, petals)
    .box(k * 0.42, k * 0.62, k * 0.42, heart);

/** `c` is their colour and `t` a time in seconds, for whatever turns. */
type Draw = (r: Rig, c: string, t: number) => void;
/**
 * `open` ones show the hair on top, and `hood` ones hide it all. `rare` ones nobody starts in: they have to be found.
 * What one is called is also how a browser remembers a favourite.
 */
export type Hat = { name: string; open?: true; hood?: true; perched?: true; rare?: true; draw: Draw };

export const HATS = [
  {
    name: 'Cap',
    draw(r, c) {
      puck(r, 0.48, 0.12, c);
      puck(r, 0.36, 0.045, c, 0.12);
      r.up(0.4, 0.035, 0.2, tint(c, 0.8), 0, 0, 0.31)
        .box(0.2, 0.07, 0.02, cream, 0, 0.05, -0.245)
        .box(0.06, 0.03, 0.06, cream, 0, 0.175, 0);
    },
  },
  {
    name: 'Ranger’s hat',
    draw(r, c) {
      puck(r, 0.76, 0.035, FELT, -0.005);
      puck(r, 0.7, 0.02, tint(FELT, 0.8), -0.022);
      band(r, 0.475, c, 0.03, 0.085);
      puck(r, 0.77, 0.018, c, -0.014);
      puck(r, 0.45, 0.17, FELT, 0.03);
      // Pinched into four, with a dent between each.
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        r.up(0.17, 0.09, 0.17, tint(FELT, 1.12), x * 0.1, 0.19, z * 0.1);
      r.box(0.1, 0.1, 0.02, GOLD, 0, 0.09, -0.24)
        .push()
        .move(0, 0.09, -0.241)
        .rz(Q)
        .box(0.085, 0.085, 0.022, GOLD)
        .pop()
        .box(0.04, 0.04, 0.02, HIDE, 0, 0.09, -0.252);
    },
  },
  {
    name: 'Fishing hat',
    draw(r, c) {
      const s = '#c9b98c';
      puck(r, 0.66, 0.05, tint(s, 0.86), -0.05);
      puck(r, 0.56, 0.05, s, -0.01);
      puck(r, 0.46, 0.15, s, 0.03);
      puck(r, 0.38, 0.03, tint(s, 1.2), 0.18);
      band(r, 0.485, c, 0.035, 0.05);
      // Flies hooked into the band all the way round.
      for (const [a, body, wing] of [
        [0.35, RED, cream],
        [-0.45, yellow, TEAL],
        [1.35, TEAL, yellow],
        [-1.5, ORANGE, cream],
        [2.5, PINK, BLUE],
        [-2.6, BLUE, yellow],
      ] as const)
        r.push()
          .ry(a)
          .move(0, 0.09, -0.265)
          .rz(0.5)
          .box(0.1, 0.03, 0.03, body)
          .box(0.05, 0.07, 0.02, wing, -0.045, 0.035, 0)
          .box(0.02, 0.05, 0.02, ink, 0.05, -0.02, 0)
          .pop();
    },
  },
  {
    name: 'Sun visor',
    open: true,
    draw(r, c) {
      r.up(0.47, 0.085, 0.47, c, 0, -0.03, 0).up(0.475, 0.02, 0.475, cream, 0, 0.005, 0);
      r.push()
        .move(0, -0.02, -0.23)
        .rx(-0.14)
        .box(0.46, 0.03, 0.12, '#5fd6a0', 0, 0, -0.05)
        .box(0.36, 0.03, 0.12, '#5fd6a0', 0, 0, -0.15)
        .box(0.47, 0.035, 0.02, c, 0, 0, 0.0)
        .pop();
    },
  },
  {
    name: 'Beanie',
    draw(r, c) {
      const lo = tint(c, 0.78);
      r.up(0.5, 0.11, 0.5, cream, 0, -0.06, 0);
      // Ribs in the turned-up edge.
      for (let i = -2; i <= 2; i++)
        r.up(0.045, 0.115, 0.506, tint(cream, 0.88), i * 0.1, -0.0625, 0).up(
          0.506,
          0.115,
          0.045,
          tint(cream, 0.88),
          0,
          -0.0625,
          i * 0.1,
        );
      puck(r, 0.49, 0.07, c, 0.05);
      puck(r, 0.465, 0.055, lo, 0.12);
      puck(r, 0.4, 0.05, c, 0.175);
      puck(r, 0.27, 0.04, lo, 0.225);
      r.push().move(0, 0.325, 0).box(0.15, 0.13, 0.13, cream).box(0.13, 0.15, 0.15, WHITE).pop();
    },
  },
  {
    name: 'Bear hood',
    hood: true,
    draw(r, c) {
      puck(r, 0.52, 0.12, FUR, 0.02);
      puck(r, 0.4, 0.04, FUR, 0.14);
      r.up(0.5, 0.42, 0.14, FUR, 0, -0.38, 0.18).box(0.44, 0.09, 0.05, tint(FUR, 0.8), 0, 0.01, -0.235);
      for (const s of [-1, 1]) {
        r.up(0.07, 0.42, 0.3, FUR, s * 0.235, -0.38, 0.05).up(
          0.055,
          0.2,
          0.1,
          tint(FUR, 0.86),
          s * 0.232,
          -0.16,
          -0.15,
        );
        r.push()
          .move(s * 0.19, 0.2, 0.02)
          .rz(-s * 0.35)
          .box(0.17, 0.13, 0.08, FUR)
          .box(0.13, 0.17, 0.08, FUR)
          .box(0.09, 0.08, 0.02, c, 0, -0.01, -0.045)
          .pop();
        r.box(0.045, 0.05, 0.02, ink, s * 0.11, 0.11, -0.262);
      }
      r.box(0.18, 0.09, 0.1, '#dcb98c', 0, 0.055, -0.29).box(0.07, 0.045, 0.03, ink, 0, 0.085, -0.345);
    },
  },
  {
    name: 'Raccoon cap',
    draw(r, c) {
      const g = '#8d8577';
      const d = '#3a3640';
      puck(r, 0.52, 0.17, g, -0.05);
      puck(r, 0.42, 0.05, tint(g, 1.15), 0.12);
      r.up(0.53, 0.05, 0.53, c, 0, -0.055, 0);
      // Its mask and ears over the brow, and its tail, ringed, hanging down behind one shoulder.
      r.box(0.4, 0.07, 0.02, d, 0, 0.065, -0.262)
        .box(0.1, 0.09, 0.06, '#e9e2d2', 0, 0.05, -0.28)
        .box(0.05, 0.035, 0.02, ink, 0, 0.075, -0.315);
      for (const s of [-1, 1])
        r.box(0.045, 0.04, 0.02, WHITE, s * 0.11, 0.068, -0.272)
          .box(0.02, 0.025, 0.02, ink, s * 0.105, 0.068, -0.278)
          .push()
          .move(s * 0.18, 0.18, -0.06)
          .rz(-s * 0.3)
          .box(0.12, 0.11, 0.06, g)
          .box(0.06, 0.06, 0.02, d, 0, -0.005, -0.03)
          .pop();
      r.push().move(0.19, 0.04, 0.26).ry(0.3).rx(0.2).rz(0.12);
      for (let i = 0; i < 5; i++)
        r.box(0.12 - (i === 4 ? 0.04 : 0), 0.09, 0.1 - (i === 4 ? 0.03 : 0), i & 1 ? d : g, 0, -i * 0.085, 0);
      r.pop();
    },
  },
  {
    name: 'Pith helmet',
    draw(r, c) {
      const s = '#e6d3a0';
      puck(r, 0.68, 0.04, tint(s, 0.86), -0.05, 0, 0.01, 0.76);
      puck(r, 0.58, 0.05, s, -0.02, 0, 0, 0.62);
      puck(r, 0.5, 0.12, s, 0.03);
      puck(r, 0.42, 0.07, tint(s, 1.2), 0.15);
      puck(r, 0.24, 0.035, c, 0.22);
      r.up(0.07, 0.04, 0.07, HIDE, 0, 0.255, 0);
      band(r, 0.52, c, 0.03, 0.08);
      r.box(0.46, 0.03, 0.025, HIDE, 0, 0.0, -0.32);
      for (const s of [-1, 1]) r.box(0.02, 0.32, 0.05, HIDE, s * 0.225, -0.2, -0.06);
    },
  },
  {
    name: 'Chef’s hat',
    draw(r, c) {
      r.up(0.48, 0.15, 0.48, WHITE, 0, -0.03, 0).up(0.485, 0.045, 0.485, c, 0, -0.03, 0);
      puck(r, 0.56, 0.12, WHITE, 0.12);
      puck(r, 0.6, 0.08, WHITE, 0.17);
      puck(r, 0.5, 0.06, WHITE, 0.25);
      const fold = tint(cream, 0.94);
      for (const [x, z] of [
        [-0.18, -0.235],
        [0.02, -0.245],
        [0.19, -0.23],
        [-0.15, 0.24],
        [0.13, 0.24],
      ])
        r.box(0.03, 0.13, 0.14, fold, x, 0.19, z);
      for (const z of [-0.12, 0.08]) {
        for (const s of [-1, 1]) r.box(0.14, 0.13, 0.03, fold, s * 0.24, 0.19, z);
      }
      for (const [x, z] of [
        [-0.1, -0.06],
        [0.1, 0.05],
        [-0.02, 0.13],
      ])
        r.up(0.18, 0.04, 0.16, WHITE, x, 0.29, z);
    },
  },
  {
    name: 'Snorkel',
    open: true,
    draw(r, c) {
      r.up(0.47, 0.05, 0.47, ink, 0, 0.0, 0)
        .box(0.44, 0.2, 0.09, c, 0, 0.05, -0.25)
        .box(0.38, 0.24, 0.085, c, 0, 0.05, -0.25)
        .box(0.36, 0.14, 0.02, lens, 0, 0.055, -0.298)
        .box(0.1, 0.05, 0.025, WHITE, -0.1, 0.09, -0.3)
        .box(0.06, 0.09, 0.05, c, 0, -0.01, -0.29);
      r.limb(0.27, -0.24, -0.12, 0.27, 0.3, 0.02, 0.055, yellow)
        .box(0.07, 0.08, 0.07, ORANGE, 0.27, 0.3, 0.02)
        .limb(0.27, -0.25, -0.12, 0.15, -0.28, -0.24, 0.045, yellow)
        .box(0.05, 0.05, 0.06, ink, 0.255, 0.02, -0.05);
    },
  },
  {
    name: 'Headlamp',
    open: true,
    draw(r, c, t) {
      r.up(0.47, 0.07, 0.47, c, 0, -0.03, 0)
        .up(0.475, 0.02, 0.475, ink, 0, -0.005, 0)
        .up(0.07, 0.12, 0.48, c, 0, 0.03, 0)
        .box(0.16, 0.12, 0.06, ink, 0, 0.01, 0.25);
      r.push()
        .move(0, 0.02, -0.27)
        .rx(0.08)
        .box(0.18, 0.14, 0.08, ink)
        .box(0.14, 0.18, 0.08, ink)
        .box(0.14, 0.14, 0.04, STEEL, 0, 0, -0.05)
        .box(0.1, 0.1, 0.03, Math.sin(t * 9) + Math.sin(t * 23) > 1.7 ? '#b9a468' : '#fff3b0', 0, 0, -0.065)
        .pop();
    },
  },
  {
    name: 'Hard hat',
    draw(r, c) {
      const y = '#ffc21f';
      puck(r, 0.54, 0.06, tint(y, 0.86), -0.03);
      r.up(0.4, 0.035, 0.2, y, 0, -0.03, -0.28);
      puck(r, 0.5, 0.13, y, 0.02);
      puck(r, 0.4, 0.06, tint(y, 1.25), 0.15);
      r.up(0.09, 0.05, 0.42, tint(y, 1.25), 0, 0.18, 0)
        .up(0.04, 0.03, 0.34, tint(y, 1.25), -0.12, 0.195, 0)
        .up(0.04, 0.03, 0.34, tint(y, 1.25), 0.12, 0.195, 0)
        .box(0.13, 0.09, 0.02, c, 0, 0.085, -0.255)
        .up(0.1, 0.055, 0.3, c, 0, 0.18, 0);
      for (const s of [-1, 1]) r.box(0.02, 0.07, 0.12, c, s * 0.255, 0.08, 0);
    },
  },
  {
    name: 'Captain’s cap',
    draw(r, c) {
      r.up(0.48, 0.09, 0.48, ink, 0, -0.03, 0).up(0.485, 0.03, 0.485, c, 0, 0.03, 0);
      puck(r, 0.6, 0.07, WHITE, 0.07, 0, -0.01);
      puck(r, 0.5, 0.045, WHITE, 0.14);
      puck(r, 0.34, 0.02, c, 0.18);
      r.push()
        .move(0, -0.03, -0.26)
        .rx(-0.25)
        .box(0.4, 0.03, 0.1, ink, 0, 0, -0.02)
        .box(0.3, 0.03, 0.08, ink, 0, 0, -0.09)
        .pop()
        .box(0.3, 0.025, 0.02, GOLD, 0, -0.012, -0.246);
      // An anchor.
      r.box(0.03, 0.13, 0.02, GOLD, 0, 0.09, -0.312)
        .box(0.1, 0.025, 0.02, GOLD, 0, 0.12, -0.312)
        .box(0.12, 0.03, 0.02, GOLD, 0, 0.035, -0.312)
        .box(0.03, 0.05, 0.02, GOLD, -0.06, 0.055, -0.312)
        .box(0.03, 0.05, 0.02, GOLD, 0.06, 0.055, -0.312);
    },
  },
  {
    name: 'Party hat',
    open: true,
    draw(r, c, t) {
      r.push().move(0.04, 0.05, 0).rz(-0.14);
      [0.36, 0.3, 0.24, 0.18, 0.12, 0.07].forEach((w, i) => {
        puck(r, w, 0.062, i & 1 ? cream : c, 0.02 + i * 0.058);
      });
      for (const [x, y, z, s] of [
        [-0.09, 0.05, -0.2, yellow],
        [0.1, 0.055, -0.2, TEAL],
        [0.02, 0.18, -0.13, PINK],
        [-0.2, 0.06, 0.06, PINK],
        [0.2, 0.05, 0.02, yellow],
      ] as const)
        r.box(0.04, 0.04, 0.04, s, x, y, z);
      r.push()
        .move(0, 0.38, 0)
        .ry(t)
        .box(0.13, 0.04, 0.04, yellow)
        .box(0.04, 0.13, 0.04, yellow)
        .box(0.04, 0.04, 0.13, yellow)
        .box(0.08, 0.08, 0.08, yellow)
        .pop()
        .pop();
      for (const s of [-1, 1]) r.box(0.012, 0.36, 0.012, cream, s * 0.216, -0.18, -0.08);
    },
  },
  {
    name: 'Flower crown',
    open: true,
    draw(r, c) {
      r.up(0.48, 0.05, 0.48, LEAF, 0, 0.0, 0);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const s = [c, WHITE, PINK, c, yellow][i % 5];
        // Round a square head, further out at its corners.
        const k = 0.25 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
        r.push()
          .move(-Math.sin(a) * k, 0.045, -Math.cos(a) * k)
          .ry(a)
          .rx(-0.75)
          .scale(i & 1 ? 0.95 : 1.2);
        daisy(r, 0.12, s, s === yellow ? ORANGE : yellow);
        r.pop();
        if (i % 3 === 0)
          r.push()
            .move(-Math.sin(a + 0.3) * 0.27, 0.01, -Math.cos(a + 0.3) * 0.27)
            .ry(a)
            .rz(0.5)
            .box(0.1, 0.03, 0.05, tint(LEAF, 0.8))
            .pop();
      }
    },
  },
  {
    name: 'Propeller cap',
    draw(r, c, t) {
      // A colour to each quarter.
      for (const [x, z, s] of [
        [-1, -1, c],
        [1, -1, yellow],
        [1, 1, c],
        [-1, 1, BLUE],
      ] as const)
        r.up(0.24, 0.12, 0.24, s, x * 0.12, 0, z * 0.12).up(
          0.17,
          0.05,
          0.17,
          tint(s, 1.12),
          x * 0.085,
          0.12,
          z * 0.085,
        );
      r.up(0.485, 0.03, 0.485, cream, 0, -0.01, 0)
        .up(0.4, 0.035, 0.18, RED, 0, 0, -0.31)
        .up(0.04, 0.12, 0.04, STEEL, 0, 0.17, 0);
      r.push()
        .move(0, 0.28, 0)
        .ry(t * 7);
      for (const s of [-1, 1])
        r.push()
          .rx(s * 0.3)
          .box(0.24, 0.02, 0.09, s < 0 ? RED : yellow, s * 0.13, 0, 0)
          .pop();
      r.box(0.06, 0.06, 0.06, cream, 0, 0.01, 0).pop();
    },
  },
  {
    name: 'Bucket hat',
    draw(r, c) {
      puck(r, 0.68, 0.045, tint(c, 0.72), -0.07);
      puck(r, 0.59, 0.05, c, -0.035);
      puck(r, 0.48, 0.16, c, 0.01);
      puck(r, 0.42, 0.025, tint(c, 1.16), 0.17);
      band(r, 0.49, cream, 0.015, 0.04);
      r.push().move(0.17, 0.09, -0.235).rx(-1.4);
      daisy(r, 0.13, WHITE);
      r.pop();
    },
  },
  {
    name: 'Straw hat',
    draw(r, c) {
      puck(r, 0.78, 0.03, STRAW, -0.01);
      puck(r, 0.62, 0.034, c, -0.01);
      puck(r, 0.46, 0.14, STRAW, 0.02);
      puck(r, 0.38, 0.03, tint(STRAW, 1.25), 0.16);
      band(r, 0.485, c, 0.025, 0.08);
      // It has begun to come apart at the edge.
      for (const [x, z, a] of [
        [0.36, -0.2, 0.5],
        [-0.37, 0.12, -0.4],
        [0.1, 0.385, 1.3],
        [-0.24, -0.34, 1.1],
      ] as const)
        r.push().move(x, 0.005, z).ry(a).rz(0.2).box(0.09, 0.015, 0.02, tint(STRAW, 0.82)).pop();
      r.push().move(-0.2, 0.09, -0.21).ry(0.7).rx(-1.2);
      daisy(r, 0.12, RED, ink);
      r.pop();
    },
  },
  {
    name: 'Cowboy hat',
    draw(r, c) {
      const s = '#8f5230';
      puck(r, 0.56, 0.035, s, -0.01, 0, 0, 0.76);
      // The brim is rolled up at the sides, and the crown is pinched along the top.
      for (const e of [-1, 1]) {
        r.push()
          .move(e * 0.27, 0.005, 0)
          .rz(e * 0.75)
          .box(0.17, 0.035, 0.6, s, e * 0.06, 0, 0)
          .pop();
        r.up(0.14, 0.07, 0.32, tint(s, 1.12), e * 0.115, 0.2, 0.01);
      }
      r.up(0.4, 0.19, 0.44, s, 0, 0.02, 0).up(0.3, 0.06, 0.24, s, 0, 0.19, 0.08);
      band(r, 0.45, c, 0.025, 0.075);
      r.box(0.08, 0.06, 0.02, GOLD, 0, 0.06, -0.238);
    },
  },
  {
    name: 'Aviator’s cap',
    hood: true,
    draw(r, c) {
      puck(r, 0.49, 0.1, HIDE, 0.01);
      puck(r, 0.36, 0.035, tint(HIDE, 1.15), 0.11);
      r.up(0.485, 0.34, 0.12, HIDE, 0, -0.32, 0.18).up(0.05, 0.04, 0.44, tint(HIDE, 0.8), 0, 0.12, 0);
      for (const s of [-1, 1])
        r.up(0.05, 0.34, 0.24, HIDE, s * 0.23, -0.32, 0.02)
          .up(0.055, 0.08, 0.26, cream, s * 0.232, -0.36, 0.02)
          .box(0.02, 0.1, 0.1, tint(HIDE, 0.75), s * 0.258, -0.14, 0.03);
      // Goggles pushed up out of the way.
      r.up(0.5, 0.05, 0.5, c, 0, 0.04, 0);
      for (const s of [-1, 1])
        r.box(0.19, 0.12, 0.07, GOLD, s * 0.105, 0.065, -0.265)
          .box(0.14, 0.08, 0.02, lens, s * 0.105, 0.065, -0.305)
          .box(0.05, 0.03, 0.025, WHITE, s * 0.105 - 0.03, 0.085, -0.306);
    },
  },
  {
    name: 'Trapper hat',
    hood: true,
    draw(r, c) {
      const f = '#e9dfca';
      const lo = tint(c, 0.62);
      puck(r, 0.5, 0.13, c, 0.01);
      puck(r, 0.4, 0.04, c, 0.14);
      for (const x of [-0.12, 0.12]) r.up(0.07, 0.135, 0.506, lo, x, 0.012, 0).up(0.506, 0.135, 0.07, lo, 0, 0.012, x);
      r.box(0.46, 0.13, 0.08, f, 0, 0.055, -0.27)
        .box(0.4, 0.16, 0.075, f, 0, 0.055, -0.27)
        .up(0.5, 0.2, 0.1, f, 0, -0.17, 0.21);
      for (const s of [-1, 1])
        r.up(0.08, 0.33, 0.24, f, s * 0.245, -0.31, 0.03)
          .up(0.03, 0.24, 0.18, c, s * 0.285, -0.27, 0.03)
          .box(0.02, 0.12, 0.02, ink, s * 0.24, -0.36, -0.04);
    },
  },
  {
    name: 'Mushroom cap',
    draw(r, c) {
      puck(r, 0.52, 0.05, '#efe0c2', -0.05);
      puck(r, 0.74, 0.09, c, -0.01);
      puck(r, 0.64, 0.08, c, 0.08);
      puck(r, 0.46, 0.06, c, 0.16);
      puck(r, 0.24, 0.03, c, 0.22);
      for (const [x, y, z, w] of [
        [0.12, 0.165, -0.24, 0.13],
        [-0.2, 0.09, -0.33, 0.13],
        [-0.36, 0.045, 0.02, 0.12],
        [0.36, 0.06, 0.1, 0.13],
        [0.18, 0.04, -0.365, 0.08],
        [0.06, 0.05, 0.37, 0.14],
        [-0.2, 0.16, 0.2, 0.12],
      ])
        r.box(w, w * 0.8, w, WHITE, x, y, z);
      for (const [x, z, w] of [
        [-0.05, -0.02, 0.15],
        [0.17, 0.14, 0.1],
      ])
        r.box(w, 0.04, w, WHITE, x, 0.24 - (w < 0.12 ? 0.025 : 0), z);
    },
  },
  {
    name: 'Batting helmet',
    draw(r, c) {
      puck(r, 0.52, 0.15, c, -0.01);
      puck(r, 0.42, 0.06, tint(c, 1.18), 0.14);
      r.up(0.42, 0.035, 0.2, tint(c, 0.75), 0, -0.01, -0.33)
        .up(0.06, 0.26, 0.24, c, -0.24, -0.25, 0.03)
        .box(0.02, 0.09, 0.09, ink, -0.272, -0.12, 0.03)
        .box(0.03, 0.02, 0.4, cream, 0, 0.205, 0);
      // The number on the front, a seven.
      r.box(0.12, 0.03, 0.02, cream, 0, 0.12, -0.265).box(0.035, 0.09, 0.02, cream, 0.035, 0.07, -0.265);
    },
  },
  {
    name: 'Moose antlers',
    open: true,
    draw(r, c) {
      const s = '#7d5330';
      r.up(0.47, 0.05, 0.12, c, 0, 0.12, 0).box(0.03, 0.3, 0.12, c, 0.238, 0, 0).box(0.03, 0.3, 0.12, c, -0.238, 0, 0);
      for (const e of [-1, 1]) {
        r.push()
          .move(e * 0.14, 0.15, 0)
          .rz(-e * 1.05)
          .up(0.06, 0.16, 0.06, s)
          .pop();
        // A broad palm, with points along its top edge getting shorter.
        r.push()
          .move(e * 0.33, 0.24, 0)
          .rz(e * 0.22)
          .box(0.2, 0.09, 0.05, s)
          .box(0.13, 0.13, 0.05, s, e * 0.02, 0.01, 0);
        for (const [x, h, a] of [
          [-0.09, 0.08, 0.35],
          [-0.03, 0.12, 0.1],
          [0.035, 0.12, -0.12],
          [0.095, 0.08, -0.4],
        ])
          r.push()
            .move(e * x, 0.045, 0)
            .rz(e * a)
            .up(0.035, h, 0.045, tint(s, 1.2))
            .pop();
        r.pop();
        r.push()
          .move(e * 0.3, 0.0, 0)
          .rz(-e * 1.3)
          .box(0.08, 0.15, 0.05, FUR)
          .box(0.04, 0.1, 0.02, PINK, 0, 0, -0.02)
          .pop();
      }
    },
  },
  {
    name: 'Pumpkin',
    draw(r, c) {
      const s = '#f0862a';
      puck(r, 0.58, 0.2, s, -0.04);
      puck(r, 0.48, 0.04, tint(s, 1.12), 0.16);
      for (const x of [-0.15, 0, 0.15])
        r.up(0.055, 0.2, 0.6, tint(s, 0.82), x, -0.035, 0).up(0.6, 0.2, 0.055, tint(s, 0.82), 0, -0.035, x);
      r.push()
        .move(0, 0.19, 0)
        .rz(0.25)
        .up(0.08, 0.13, 0.08, '#6f8a3a')
        .pop()
        .box(0.17, 0.03, 0.12, LEAF, 0.13, 0.21, 0.02)
        .push()
        .move(-0.12, 0.215, -0.04)
        .ry(0.6)
        .box(0.13, 0.025, 0.05, tint(LEAF, 0.8))
        .pop();
      r.up(0.485, 0.035, 0.485, c, 0, -0.07, 0);
    },
  },
  {
    name: 'Traffic cone',
    draw(r, c) {
      const s = '#ff7a2a';
      r.up(0.56, 0.05, 0.56, ink, 0, -0.02, 0).up(0.5, 0.03, 0.5, c, 0, 0.03, 0);
      [0.36, 0.3, 0.24, 0.18, 0.12].forEach((w, i) => {
        puck(r, w, 0.072, i === 1 || i === 3 ? WHITE : s, 0.055 + i * 0.07);
      });
    },
  },
  // ---- Found, and never dealt
  {
    name: 'Pirate hat',
    rare: true,
    draw(r, c) {
      puck(r, 0.46, 0.16, ink, 0, 0, 0.02);
      // Three sides turned up, trimmed with gold.
      r.push()
        .move(0, 0.02, -0.25)
        .rx(-0.12)
        .up(0.62, 0.24, 0.05, ink)
        .up(0.4, 0.3, 0.05, ink)
        .up(0.42, 0.025, 0.06, GOLD, 0, 0.29, 0)
        .up(0.24, 0.025, 0.06, GOLD, 0.24, 0.23, 0)
        .up(0.24, 0.025, 0.06, GOLD, -0.24, 0.23, 0)
        .box(0.15, 0.1, 0.02, WHITE, 0, 0.15, -0.03)
        .box(0.09, 0.05, 0.02, WHITE, 0, 0.085, -0.03)
        .box(0.035, 0.035, 0.022, ink, -0.035, 0.15, -0.032)
        .box(0.035, 0.035, 0.022, ink, 0.035, 0.15, -0.032)
        .pop();
      for (const e of [-1, 1])
        r.push()
          .move(e * 0.24, 0.02, 0.05)
          .ry(-e * 0.42)
          .rz(-e * 0.16)
          .up(0.05, 0.21, 0.56, ink)
          .up(0.06, 0.025, 0.56, GOLD, 0, 0.2, 0)
          .pop();
      r.push().move(0.22, 0.2, 0.06).rz(-0.5).up(0.07, 0.2, 0.05, c).up(0.045, 0.27, 0.04, tint(c, 1.3)).pop();
    },
  },
  {
    name: 'Feathered crown',
    rare: true,
    open: true,
    draw(r, c) {
      r.up(0.49, 0.1, 0.49, GOLD, 0, -0.02, 0);
      for (let i = -2; i <= 2; i++) r.box(0.05, 0.05, 0.02, i & 1 ? '#18a877' : c, i * 0.09, 0.03, -0.25);
      r.box(0.13, 0.14, 0.03, GOLD, 0, 0.09, -0.25).box(0.07, 0.07, 0.03, c, 0, 0.09, -0.262);
      // A fan of long feathers, green tipped with red and blue.
      for (let i = -4; i <= 4; i++) {
        const h = 0.33 - Math.abs(i) * 0.022;
        r.push()
          .move(i * 0.045, 0.04, -0.13 + Math.abs(i) * 0.02)
          .rz(-i * 0.21)
          .up(0.07, h, 0.03, i & 1 ? '#18a877' : '#22c98f')
          .up(0.075, 0.07, 0.034, i & 1 ? c : yellow, 0, h - 0.03, 0)
          .up(0.02, h * 0.7, 0.036, cream, 0, 0.02, 0)
          .pop();
      }
    },
  },
  {
    name: 'Wizard’s hat',
    rare: true,
    draw(r, c, t) {
      const s = '#5a43b5';
      const lo = tint(s, 0.82);
      puck(r, 0.76, 0.035, s, -0.01);
      puck(r, 0.46, 0.1, s, 0.02);
      band(r, 0.475, c, 0.025, 0.05);
      puck(r, 0.36, 0.08, lo, 0.12);
      puck(r, 0.27, 0.07, s, 0.195);
      r.push()
        .move(0.02, 0.26, 0.02)
        .rz(-0.5)
        .up(0.18, 0.08, 0.18, lo)
        .move(0, 0.075, 0)
        .rz(-0.6)
        .up(0.11, 0.09, 0.11, s)
        .pop();
      r.box(0.08, 0.08, 0.02, GOLD, 0, 0.05, -0.246);
      for (const [x, y, z] of [
        [-0.1, 0.16, -0.19],
        [0.12, 0.22, -0.14],
        [0.2, 0.15, 0.06],
        [-0.2, 0.15, 0.04],
        [-0.24, 0.035, -0.25],
        [0.26, 0.035, 0.24],
      ]) {
        const k = 0.035 + 0.015 * Math.sin(t * 3 + x * 40);
        r.push().move(x, y, z).rz(Q).box(k, k, k, '#ffe27a').pop().box(k, k, k, '#ffe27a', x, y, z);
      }
    },
  },
  {
    name: 'Viking helmet',
    rare: true,
    draw(r, c) {
      const s = '#a9b4c6';
      puck(r, 0.5, 0.13, s, 0);
      puck(r, 0.4, 0.07, tint(s, 1.3), 0.13);
      r.up(0.51, 0.055, 0.51, GOLD, 0, -0.03, 0)
        .up(0.07, 0.03, 0.44, GOLD, 0, 0.185, 0)
        .up(0.44, 0.03, 0.07, GOLD, 0, 0.183, 0)
        .box(0.07, 0.14, 0.04, GOLD, 0, -0.03, -0.25)
        .box(0.07, 0.07, 0.03, c, 0, 0.07, -0.26);
      for (const e of [-1, 1])
        r.push()
          .move(e * 0.25, 0.08, 0)
          .rz(-e * 1.2)
          .box(0.13, 0.06, 0.13, c)
          .up(0.11, 0.09, 0.11, cream, 0, 0.02, 0)
          .move(0, 0.1, 0)
          .rz(e * 0.75)
          .up(0.09, 0.1, 0.09, WHITE)
          .move(0, 0.09, 0)
          .rz(e * 0.5)
          .up(0.055, 0.1, 0.055, WHITE)
          .pop();
    },
  },
  {
    name: 'Space boppers',
    rare: true,
    open: true,
    draw(r, c, t) {
      r.up(0.49, 0.04, 0.09, STEEL, 0, 0.11, 0)
        .box(0.025, 0.28, 0.09, STEEL, 0.24, -0.01, 0)
        .box(0.025, 0.28, 0.09, STEEL, -0.24, -0.01, 0);
      for (const e of [-1, 1]) {
        r.push()
          .move(e * 0.13, 0.14, 0)
          .rz(-e * (0.3 + 0.1 * Math.sin(t * 5 + e)))
          .rx(0.1 * Math.cos(t * 4 + e));
        for (let i = 0; i < 5; i++)
          r.box(i & 1 ? 0.05 : 0.03, 0.03, i & 1 ? 0.03 : 0.05, i & 1 ? c : STEEL, 0, i * 0.036, 0);
        r.move(0, 0.24, 0)
          .box(0.14, 0.11, 0.11, '#8dff5a')
          .box(0.11, 0.14, 0.11, '#b6ff8a')
          .box(0.11, 0.11, 0.14, '#8dff5a')
          .box(0.04, 0.04, 0.02, WHITE, -0.03, 0.03, -0.07)
          .pop();
      }
    },
  },
  {
    name: 'Golden crown',
    rare: true,
    open: true,
    draw(r, c) {
      r.up(0.5, 0.11, 0.5, GOLD, 0, -0.02, 0).up(0.51, 0.03, 0.51, tint(GOLD, 0.82), 0, -0.02, 0);
      for (let i = 0; i < 4; i++) {
        r.push().ry((i * Math.PI) / 2);
        for (const [x, h] of [
          [-0.215, 0.13],
          [0, 0.17],
        ] as const)
          r.up(0.07, h, 0.04, GOLD, x, 0.08, -0.23).box(0.055, 0.055, 0.055, x ? cream : c, x, 0.1 + h, -0.23);
        r.box(0.06, 0.06, 0.02, c, 0, 0.045, -0.253)
          .box(0.045, 0.045, 0.02, '#2fc4a8', -0.13, 0.045, -0.253)
          .box(0.045, 0.045, 0.02, '#e2324a', 0.13, 0.045, -0.253)
          .pop();
      }
    },
  },
  {
    name: 'Rubber duck',
    rare: true,
    open: true,
    perched: true,
    draw(r, c) {
      const s = '#ffd21f';
      r.push()
        .move(0, 0.05, 0)
        .up(0.26, 0.12, 0.38, s, 0, 0.05, 0.02)
        .up(0.34, 0.1, 0.28, s, 0, 0.06, 0.02)
        .up(0.16, 0.06, 0.1, s, 0, 0.14, 0.18);
      for (const e of [-1, 1])
        r.box(0.04, 0.08, 0.17, tint(s, 0.88), e * 0.18, 0.12, 0.04)
          .box(0.02, 0.045, 0.045, ink, e * 0.102, 0.29, -0.13)
          .box(0.022, 0.018, 0.018, WHITE, e * 0.103, 0.3, -0.14);
      r.up(0.2, 0.17, 0.18, s, 0, 0.18, -0.08)
        .up(0.14, 0.04, 0.12, s, 0, 0.35, -0.08)
        .box(0.12, 0.04, 0.1, '#ff7a1f', 0, 0.255, -0.2)
        .box(0.21, 0.035, 0.2, c, 0, 0.185, -0.08)
        .pop();
    },
  },
  {
    name: 'Top hat',
    rare: true,
    draw(r, c) {
      const s = '#23222e';
      puck(r, 0.68, 0.035, s, -0.01);
      puck(r, 0.46, 0.3, s, 0.02);
      puck(r, 0.5, 0.045, tint(s, 1.12), 0.3);
      band(r, 0.485, c, 0.025, 0.075);
      r.push().move(0.24, 0.12, -0.06).rz(-0.2).box(0.03, 0.15, 0.07, '#5bc46a').pop();
    },
  },
  {
    name: 'Bird’s nest',
    rare: true,
    draw(r, c, t) {
      const s = '#9a6b3c';
      puck(r, 0.56, 0.1, s, -0.01);
      puck(r, 0.42, 0.02, tint(s, 0.6), 0.09);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        r.push()
          .move(-Math.sin(a) * 0.23, 0.07 + (i % 3) * 0.02, -Math.cos(a) * 0.23)
          .ry(a + 0.35 * ((i % 3) - 1))
          .rz(0.12 * ((i % 3) - 1))
          .box(0.27, 0.05, 0.06, i & 1 ? tint(s, 1.25) : tint(s, 0.82))
          .pop();
      }
      for (const [x, z] of [
        [0.09, 0.08],
        [0.1, -0.08],
      ])
        r.box(0.09, 0.1, 0.09, '#9fe0ea', x, 0.13, z);
      // A chick, which looks about.
      r.push()
        .move(-0.08, 0.1, 0)
        .ry(Math.sin(t * 1.3) * 0.7)
        .up(0.14, 0.13, 0.15, c)
        .up(0.12, 0.1, 0.11, tint(c, 1.18), 0, 0.12, -0.01)
        .box(0.05, 0.03, 0.06, ORANGE, 0, 0.17, -0.08)
        .box(0.125, 0.025, 0.025, ink, 0, 0.2, -0.04)
        .up(0.03, 0.05, 0.03, c, 0, 0.21, 0.01)
        .pop();
    },
  },
  {
    name: 'Shark',
    rare: true,
    hood: true,
    draw(r, c) {
      const s = '#7f93ad';
      const lo = tint(s, 0.8);
      puck(r, 0.52, 0.15, s, 0);
      puck(r, 0.4, 0.05, tint(s, 1.12), 0.15);
      r.up(0.5, 0.36, 0.14, s, 0, -0.34, 0.18)
        .up(0.42, 0.09, 0.14, s, 0, 0.02, -0.29)
        .up(0.3, 0.07, 0.08, s, 0, 0.035, -0.38);
      for (const e of [-1, 1]) {
        r.up(0.06, 0.36, 0.26, s, e * 0.235, -0.34, 0.04)
          .box(0.02, 0.06, 0.06, WHITE, e * 0.262, 0.08, -0.13)
          .box(0.022, 0.035, 0.035, ink, e * 0.264, 0.075, -0.14);
        for (let i = 0; i < 3; i++) r.box(0.02, 0.12, 0.022, c, e * 0.267, -0.1, 0.02 + i * 0.055);
      }
      for (let i = -2; i <= 2; i++)
        r.push()
          .move(i * 0.085, 0.01, -0.33)
          .rz(Q)
          .box(0.052, 0.052, 0.03, WHITE)
          .pop();
      r.up(0.06, 0.08, 0.3, lo, 0, 0.17, 0.02)
        .up(0.055, 0.15, 0.22, lo, 0, 0.17, 0.06)
        .up(0.05, 0.21, 0.13, lo, 0, 0.17, 0.11)
        .up(0.045, 0.25, 0.06, lo, 0, 0.17, 0.155);
    },
  },
] as const satisfies readonly Hat[];

export const hatOf = (n: number): Hat => HATS[n] ?? HATS[0];
export type HatName = (typeof HATS)[number]['name'];
export const hatNamed = (name: HatName) => HATS.findIndex(h => h.name === name);
/** Those anyone may start in, by their place in HATS. */
export const COMMON: readonly number[] = HATS.flatMap((h: Hat, i) => (h.rare ? [] : [i]));
