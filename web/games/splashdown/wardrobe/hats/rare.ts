// The hats nobody starts in, that have to be found.
import { C, STEEL, tint } from '../../../../engine/look.ts';
import { GOLD } from '../../screen/look.ts';
import { ORANGE, WHITE, band, puck, type Hat } from './felt.ts';

const { ink, cream, yellow } = C;
const Q = Math.PI / 4;

export const RARE_HATS = [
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
