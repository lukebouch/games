// The canopies, each with a pattern of its own and some with a tail of their own. Most of every one is in the colour of
// whoever is under it, darker or paler in places, as that is what says whose side is coming down.
import { tint, C } from '../../../engine/look.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { PLAIN, type Cloth } from '../chute.ts';

const { ink, cream, yellow } = C;
const ORANGE = '#ff9d42';
const PINK = '#f7a8a8';
const WHITE = '#fffaf0';
const LEAF = '#4fae52';
const Q = Math.PI / 4;

/**
 * Sewn right through the front or the middle of a strip, `z` from the strip's middle: the front is from -1.2 to -0.2
 * and the middle from there to 0.65.
 */
const on = (r: Rig, w: number, d: number, c: string, x: number, z: number, turn = 0) =>
  turn
    ? r
        .push()
        .move(x, z < -0.17 ? 0.05 : 0.02, z)
        .ry(turn)
        .box(w, z < -0.17 ? 0.5 : 0.38, d, c)
        .pop()
    : r.box(w, z < -0.17 ? 0.5 : 0.38, d, c, x, z < -0.17 ? 0.05 : 0.02, z);
const star = (r: Rig, k: number, c: string, x: number, z: number) => {
  on(r, k, k * 0.36, c, x, z);
  on(r, k * 0.36, k, c, x, z);
  on(r, k * 0.55, k * 0.55, c, x, z, Q);
};
/** A ribbon waving from the back edge. */
function ribbon(r: Rig, n: number, step: number, now: number, at: number, colour: (k: number) => string, wide = 0.08) {
  r.push();
  for (let k = 0; k < n; k++)
    r.rx(-0.05 - 0.13 * Math.sin(now * 5 - k * 0.8 + at))
      .box(wide, 0.025, step + 0.02, colour(k), 0, 0, step / 2)
      .move(0, 0, step);
  r.pop();
}
/** Where the contours of the map go, from the front, by strip. */
const HILLS = [
  [-0.35, -0.75, -1, -1.05, -0.9, -0.65, -0.85, -1.05, -0.9],
  [0.2, -0.3, -0.62, -0.72, -0.5, -0.05, -0.4, -0.75, -0.4],
  [0.5, 0.25, -0.2, -0.3, 0.1, 0.45, 0.1, -0.4, 0.15],
];

export const CLOTHS = [
  { name: 'Classic', ...PLAIN },
  // Swimming along from left to right, its back to the front and its tail at one end.
  {
    name: 'Trout',
    patch(i, j, c) {
      if (i === 8) return tint(c, 0.62);
      if (j === 2) return cream;
      return j === 0 ? tint(c, 0.78) : c;
    },
    tail: i => [0.35, 0.75, 1, 1.1, 1.05, 0.9, 0.7, 0.4, 1.6][i],
    sewn(r, i, w, c) {
      if (i < 8) {
        on(r, w, 0.16, PINK, 0, 0.32);
      } else {
        on(r, w * 0.8, 0.1, cream, 0, -0.7, 0.35);
        on(r, w * 0.8, 0.1, cream, 0, 0.3, -0.35);
      }
      if (i === 0) {
        on(r, 0.34, 0.34, WHITE, 0.12, -0.55);
        r.box(0.18, 0.53, 0.18, ink, 0.09, 0.05, -0.55);
        on(r, 0.3, 0.05, ink, -0.25, 0.1);
      }
      if (i === 1) on(r, 0.07, 0.75, tint(c, 0.5), 0.1, -0.6, 0.25);
      if (i > 1 && i < 8) {
        for (const [x, z] of [
          [-0.2, -0.95],
          [0.18, -0.65],
          [-0.1, -0.4],
          [0.24, 0.02],
        ])
          on(r, 0.13, 0.13, tint(c, 0.42), x + (i & 1) * 0.08, z + (i % 3) * 0.05);
      }
    },
  },
  {
    name: 'Sunset',
    patch(i, j, c) {
      const d = Math.hypot((i - 4) * 0.8, 2.4 - j);
      if (d < 1.3) return yellow;
      if (d < 2.1) return ORANGE;
      return j === 0 ? tint(c, 0.8) : c;
    },
    sewn(r, i, w, c) {
      if (i === 1 || i === 7) {
        on(r, w, 0.1, cream, 0, 0.15);
        on(r, w * 0.6, 0.1, cream, i === 1 ? 0.1 : -0.1, 0.3);
      }
      if (i === 0 || i === 8) on(r, w * 0.6, 0.1, cream, i ? -0.17 : 0.17, 0.15);
      if (Math.abs(i - 4) > 1) on(r, w, 0.09, tint(c, 1.35), 0, -0.3 - 0.1 * Math.abs(i - 4));
      // A few birds, late home.
      if (i === 2 || i === 5) {
        for (const s of [-1, 1]) on(r, 0.2, 0.06, ink, s * 0.08, -0.85 + i * 0.04, s * 0.5);
      }
    },
  },
  {
    name: 'Picnic',
    patch: (i, j, c) => (i & 1 && j === 1 ? cream : i & 1 || j === 1 ? tint(c, 1.42) : c),
    sewn(r, i, w, c) {
      on(r, w, 0.06, i & 1 ? cream : tint(c, 1.42), 0, -0.72);
      on(r, 0.06, 0.95, i & 1 ? cream : tint(c, 1.42), 0, -0.68);
    },
    hem(r, i, w) {
      for (const s of [-1, 1]) r.box(w * 0.4, 0.06, 0.12, i & 1 ? cream : WHITE, s * w * 0.25, 0, 0.05);
    },
  },
  {
    name: 'Treasure map',
    patch(i, j, c) {
      if ((j === 1 && (i === 5 || i === 0)) || (j === 2 && i > 3 && i < 7)) return tint(c, 1.3);
      return j === 0 && (i === 3 || i === 7) ? tint(c, 0.8) : c;
    },
    sewn(r, i, w, c) {
      if (i < 8) {
        for (const [k, h] of HILLS.entries()) {
          const run = h[i + 1] - h[i];
          on(
            r,
            Math.hypot(w, run) * 0.98,
            0.065,
            k & 1 ? cream : tint(c, 0.48),
            (w / 2) * 0.98,
            (h[i] + h[i + 1]) / 2,
            -Math.atan2(run, w),
          );
        }
      }
      // The way to it, in dashes.
      if (i < 5) on(r, 0.3, 0.09, yellow, 0, 0.02 + (i & 1) * 0.14, i & 1 ? 0.3 : -0.3);
      if (i === 6) {
        for (const s of [-1, 1]) on(r, 0.6, 0.15, ink, 0, 0.08, s * Q);
      }
    },
  },
  {
    name: 'Bee',
    patch: (i, j, c) => (i === 2 || i === 6 || (i === 4 && j === 2) ? ink : c),
    tail: i => [0.6, 0.85, 1, 1.2, 1.45, 1.2, 1, 0.85, 0.6][i],
    sewn(r, i, w, c) {
      if (i === 3 || i === 5) {
        on(r, 0.3, 0.3, WHITE, i === 3 ? 0.12 : -0.12, -0.95);
        r.box(0.15, 0.53, 0.15, ink, i === 3 ? 0.14 : -0.14, 0.05, -1.0);
      }
      // Wings, folded back over the top.
      if (i === 1 || i === 7)
        r.push()
          .move(0, 0.34, -0.1)
          .ry(i === 1 ? 0.35 : -0.35)
          .box(w * 0.85, 0.05, 1.1, '#dff3ff')
          .box(w * 0.5, 0.05, 1.35, '#dff3ff')
          .box(0.05, 0.06, 1.1, tint(c, 1.3))
          .pop();
    },
    hem(r, i) {
      if (i === 4) {
        r.box(0.4, 0.13, 0.2, ink, 0, 0, 0.08)
          .box(0.22, 0.1, 0.2, ink, 0, 0, 0.25)
          .box(0.08, 0.07, 0.22, ink, 0, 0, 0.42);
      }
    },
  },
  {
    name: 'Quilt',
    patch(i, j, c) {
      const n = (i * 5 + j * 7 + (i & 2)) % 9;
      if (n === 0) return cream;
      if (n === 4) return yellow;
      if (n === 7) return tint(c, 0.66);
      return n & 1 ? tint(c, 1.28) : c;
    },
    sewn(r, i, w, c) {
      const s = i & 1 ? tint(c, 0.6) : WHITE;
      if (i % 3 === 0) star(r, 0.5, i ? cream : yellow, 0, -0.7);
      else if (i % 3 === 1) {
        on(r, 0.32, 0.32, s, 0, -0.7, Q);
        on(r, 0.14, 0.14, yellow, 0, -0.7);
      } else {
        for (const [x, z] of [
          [-0.18, -0.9],
          [0.18, -0.5],
        ])
          on(r, 0.26, 0.26, s, x, z);
      }
      for (const x of [-0.28, 0, 0.28]) on(r, 0.13, 0.035, cream, x * w, -0.2);
    },
    hem(r, i, w, c) {
      r.box(w, 0.19, 0.08, i & 1 ? cream : tint(c, 0.66), 0, 0, 0);
    },
  },
  {
    name: 'Night sky',
    patch: (_, j, c) => tint(c, j === 0 ? 0.55 : j === 1 ? 0.66 : 0.78),
    sewn(r, i) {
      if (i === 6) {
        on(r, 0.5, 0.3, WHITE, 0, -0.65);
        on(r, 0.3, 0.5, WHITE, 0, -0.65);
        on(r, 0.44, 0.44, WHITE, 0, -0.65, Q);
      } else {
        star(
          r,
          [0.3, 0.42, 0.24, 0.36, 0.5, 0.26, 0, 0.3, 0.4][i],
          i & 1 ? yellow : WHITE,
          [0.1, -0.1, 0.15, 0, -0.05, 0.2, 0, 0.1, -0.1][i],
          [-0.4, -0.9, -0.55, -0.85, -0.5, -0.9, 0, -0.45, -0.85][i],
        );
      }
      on(r, 0.09, 0.09, WHITE, i & 1 ? 0.2 : -0.22, 0.1 + (i % 3) * 0.17);
      on(r, 0.07, 0.07, yellow, i & 1 ? -0.15 : 0.2, 0.45 - (i % 3) * 0.1);
    },
  },
  {
    name: 'Strawberry',
    patch: (_i, _j, c) => c,
    tail: i => 0.35 + 0.95 * Math.cos((i - 4) * 0.33),
    sewn(r, i, _w, _c) {
      // Leaves along the front, and seeds all over.
      r.push()
        .move(0, 0.05, -1.0)
        .ry(Q)
        .box(0.52, 0.49, 0.52, LEAF)
        .pop()
        .box(0.12, 0.51, 0.5, tint(LEAF, 1.3), 0, 0.05, -0.98);
      for (const [x, z] of [
        [-0.2, -0.45],
        [0.2, -0.3],
        [-0.05, 0.05],
        [0.22, 0.4],
        [-0.24, 0.5],
      ])
        on(r, 0.09, 0.15, '#ffe7a8', x + (i & 1) * 0.06, z + (i & 1) * 0.08);
    },
  },
  {
    name: 'Jellyfish',
    patch: (i, j, c) => (j === 2 ? tint(c, 1.36) : i & 1 ? tint(c, 1.16) : c),
    tail: i => (i & 1 ? 1.15 : 0.8),
    sewn(r, i, w, c) {
      if (i > 1 && i < 7 && i !== 4) {
        on(r, 0.4, 0.3, tint(c, 1.62), 0, -0.55);
        on(r, 0.28, 0.42, tint(c, 1.62), 0, -0.55);
      }
      on(r, w, 0.06, tint(c, 0.72), 0, 0.62);
    },
    hem(r, i, w, c, now) {
      r.box(w * 0.7, 0.16, 0.12, tint(c, 1.36), 0, 0, 0.05);
      if (!(i & 1)) ribbon(r, 6, 0.42, now, i, k => (k & 1 ? tint(c, 1.36) : tint(c, 0.86)), i === 4 ? 0.2 : 0.13);
    },
  },
  {
    name: 'Kite',
    patch: (i, j, c) => {
      const d = Math.abs(i - 4) + (j === 1 ? 0 : 1);
      if (d === 0) return yellow;
      if (d === 3) return cream;
      return d > 4 ? tint(c, 0.75) : c;
    },
    tail: i => 0.6 + 0.12 * Math.abs(i - 4) ** 1.4,
    hem(r, i, _w, c, now) {
      if (i % 8) return;
      // A long tail at each end, tied with bows.
      ribbon(r, 9, 0.4, now, i, () => cream, 0.045);
      r.push();
      for (let k = 0; k < 9; k++) {
        r.rx(-0.05 - 0.13 * Math.sin(now * 5 - k * 0.8 + i)).move(0, 0, 0.4);
        if (k & 1) {
          for (const s of [-1, 1])
            r.push()
              .move(s * 0.12, 0.01, 0)
              .ry(s * 0.35)
              .box(0.2, 0.05, 0.16, k & 2 ? yellow : c)
              .pop();
        }
      }
      r.pop();
    },
  },
  {
    name: 'Butterfly',
    patch(i, j, c) {
      if (i === 4) return ink;
      if ((j === 0 && (i < 1 || i > 7)) || (j === 2 && (i === 3 || i === 5))) return tint(c, 0.6);
      return j === 2 ? tint(c, 0.82) : c;
    },
    tail: i => [0.5, 0.95, 1.7, 0.8, 0.5, 0.8, 1.7, 0.95, 0.5][i],
    sewn(r, i, w) {
      if (i === 4) {
        for (const s of [-1, 1])
          r.limb(s * 0.08, 0.1, -1.2, s * 0.45, 0.35, -1.85, 0.05, ink).box(
            0.13,
            0.13,
            0.13,
            yellow,
            s * 0.45,
            0.35,
            -1.85,
          );
        return;
      }
      on(r, w, 0.07, ink, 0, -1.18);
      // An eye on each wing, to look bigger than it is.
      if (i === 2 || i === 6) {
        for (const [k, s] of [
          [0.62, ink],
          [0.48, yellow],
          [0.24, ink],
        ] as const) {
          const z = -0.62;
          const h = 0.5 + (0.62 - k) * 0.08;
          r.push()
            .move(0, 0.05, z)
            .box(k, h, k * 0.66, s)
            .box(k * 0.66, h, k, s)
            .pop();
        }
        r.box(0.09, 0.56, 0.09, WHITE, -0.05, 0.05, -0.68);
      }
      if (i === 0 || i === 8) {
        for (const z of [-0.9, -0.55, -0.2, 0.2, 0.5]) on(r, 0.14, 0.14, cream, i ? 0.22 : -0.22, z);
      }
      if (i === 1 || i === 7) star(r, 0.3, cream, 0, 0.25);
    },
    hem(r, i, _w, c) {
      if (i === 2 || i === 6) r.box(0.34, 0.12, 0.3, tint(c, 0.6), 0, 0, 0.1).box(0.16, 0.13, 0.16, yellow, 0, 0, -0.1);
    },
  },
  {
    name: 'Open road',
    patch: (i, _, c) => (i === 4 ? '#4a5068' : i === 3 || i === 5 ? tint(c, 1.3) : c),
    sewn(r, i, w, c) {
      if (i === 4) {
        for (const z of [-0.95, -0.45, 0.1, 0.5]) on(r, 0.11, 0.3, yellow, 0, z);
        for (const s of [-1, 1]) {
          on(r, 0.05, 1.0, cream, s * (w / 2 - 0.05), -0.7);
          on(r, 0.05, 0.82, cream, s * (w / 2 - 0.05), 0.26);
        }
      }
      // Hills to either side of it, and a sign.
      else if (i !== 3 && i !== 5) {
        for (const k of [0, 1])
          on(r, w * (0.9 - k * 0.45), 0.13, tint(c, k ? 1.45 : 0.72), 0, -0.45 - k * 0.12 - (i & 1) * 0.3);
      }
      if (i === 2) {
        on(r, 0.32, 0.32, yellow, 0, 0.3, Q);
        on(r, 0.05, 0.2, ink, 0, 0.3);
      }
    },
  },
  {
    name: 'Ladybird',
    patch: (i, j, c) => (j === 0 && i > 2 && i < 6 ? ink : c),
    tail: i => 0.4 + 0.85 * Math.cos((i - 4) * 0.32),
    sewn(r, i) {
      if (i === 3 || i === 5) on(r, 0.3, 0.3, WHITE, i === 3 ? -0.05 : 0.05, -0.85);
      if (i === 4) {
        on(r, 0.09, 0.8, ink, 0, 0.24);
        for (const s of [-1, 1]) r.limb(s * 0.15, 0.1, -1.2, s * 0.4, 0.3, -1.6, 0.06, ink);
      }
      const spot = [
        [0.1, -0.5, 0.36],
        [-0.05, 0.2, 0.44],
        [0, -0.75, 0.42],
        [-0.15, 0.3, 0.36],
        null,
        [0.15, 0.3, 0.36],
        [0, -0.75, 0.42],
        [0.05, 0.2, 0.44],
        [-0.1, -0.5, 0.36],
      ][i];
      if (spot) {
        on(r, spot[2], spot[2] * 0.7, ink, spot[0], spot[1]);
        on(r, spot[2] * 0.7, spot[2], ink, spot[0], spot[1]);
      }
    },
  },
  {
    name: 'Feathers',
    patch: (i, j, c) => tint(c, [1.3, 1, 0.74][(j + (i & 1)) % 3]),
    tail: i => [0.7, 1.15, 0.85, 1.35, 1, 1.35, 0.85, 1.15, 0.7][i],
    sewn(r, i, w, c) {
      for (const z of [-0.75, -0.25, 0.3]) {
        on(r, w * 0.5, 0.1, i & 1 ? cream : yellow, 0, z + (i & 1) * 0.14);
        on(r, 0.04, 0.4, tint(c, 0.55), 0, z - 0.2 + (i & 1) * 0.14);
      }
    },
    hem(r, i, w, c) {
      r.box(w * 0.55, 0.13, 0.22, i & 1 ? cream : tint(c, 0.6), 0, 0, 0.08);
    },
  },
] as const satisfies readonly (Cloth & { name: string })[];

export const clothOf = (n: number): Cloth => CLOTHS[n] ?? PLAIN;
