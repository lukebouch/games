// Everything that ever blew off the beach has fetched up on the Blue Hole: a flamingo as big as a boat, a crocodile to
// walk along, rings to be thrown up by, and a gull in charge of all of it. There is somewhere to stand and fight out
// there, for once.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  GOLD,
  INK,
  LIME,
  NAVY,
  PINK,
  RED,
  SKY,
  TEAL,
  WHITE,
  both,
  columns,
  disc,
  rod,
  type P3,
} from '../../visitors/models/parts.ts';
import type { State } from '../state.ts';
import { shade } from '../shapes.ts';
import { peep, squeak } from '../sounds.ts';

/** The sea at rest, and how far over it things float. */
const SEA = -0.6;
const FLAMINGO: P3 = [290.8, SEA, -236.5];
const BALL: P3 = [277.6, SEA, -240.6];
const ISLE: P3 = [283.4, SEA, -231.6];
const CHAIR: P3 = [271.2, -2, -223.4];
/** Rings to land on, each its middle. */
const RINGS: readonly (readonly [number, number])[] = [
  [284.8, -241.8],
  [292.6, -227.6],
  [299.8, -231.8],
  [277.4, -234.6],
  [287, -247.6],
];
const HOT = '#ff7fae';
const HOT2 = '#f0629a';
const CROC = '#5cb94e';

function flamingo(k: Kit) {
  const [x, y, z] = FLAMINGO;
  // The part to sit in is a ring that can be walked all the way round, with a floor to it.
  columns(
    k,
    3.4,
    0.4,
    (a, b) => {
      const d = Math.sqrt(a * a + b * b);
      if (d > 3.4 || d < 1.55) return null;
      return d > 3 || d < 1.95 ? [HOT2, y - 0.4, y + 0.62] : [HOT, y - 0.4, y + 0.85];
    },
    { panel: { x0: x - 3.4, y0: y - 0.4, z0: z - 3.4, x1: x + 3.4, y1: y + 0.85, z1: z + 3.4 } },
    x,
    z,
  );
  k.box(3.6, 0.3, 3.6, '#ffd3e2', x, y - 0.1, z);
  for (const s of both) {
    for (const t of both) k.deco(0.5, 0.04, 0.2, WHITE, x + s * 1.75, y + 0.85, z + t * 1.75, { ry: s * t * 0.78 });
  }
  // Its neck goes up in front, over, and down to the bill.
  (
    [
      [2.55, 0.75, 0, 1.3],
      [2.8, 1.45, 0, 1.2],
      [2.95, 2.2, 0, 1.1],
      [2.9, 2.95, 0, 1.05],
      [2.65, 3.7, 0, 1],
      [2.25, 4.4, 0, 1],
      [1.75, 5, 0, 1.05],
    ] as const
  ).forEach(([dx, dy, dz, t], i) => k.off(t, 0.95, t, i % 2 ? HOT : HOT2, x + dx, y + dy - 0.15, z + dz));
  k.off(1.9, 1.35, 1.5, HOT, x + 2.1, y + 5.55, z);
  k.off(1.3, 1.65, 1.2, HOT, x + 2, y + 5.45, z);
  k.off(0.95, 0.7, 0.9, WHITE, x + 3.4, y + 5.55, z);
  k.off(0.7, 0.75, 0.75, INK, x + 4.05, y + 5.25, z);
  k.deco(0.4, 0.05, 0.3, WHITE, x + 1.8, y + 7.11, z);
  for (const s of both) {
    k.deco(0.42, 0.42, 0.08, WHITE, x + 2.4, y + 6.15, z + s * 0.78);
    k.deco(0.22, 0.24, 0.1, INK, x + 2.46, y + 6.2, z + s * 0.8);
    k.deco(0.5, 0.1, 0.1, HOT2, x + 2.4, y + 6.6, z + s * 0.79, { rz: 0.12 });
  }
  // Wings, a tail to climb up by, and where the air goes in.
  for (const s of both) {
    for (let i = 0; i < 3; i++)
      k.off(
        2.4 - i * 0.55,
        0.42,
        0.62,
        i % 2 ? HOT2 : HOT,
        x - 0.35 - i * 0.35,
        y + 0.6 + i * 0.36,
        z + s * (2.9 + i * 0.12),
      );
  }
  k.box(1.1, 0.75, 1.5, HOT2, x - 3.5, y - 0.4, z);
  k.off(0.7, 0.9, 1.1, HOT, x - 3.15, y + 0.85, z);
  k.off(0.5, 0.6, 0.7, HOT2, x - 3.4, y + 1.6, z);
  k.deco(0.16, 0.16, 0.16, WHITE, x - 3.3, y + 0.5, z + 1.1, { rz: 0.5 });
}
/** How wide the crocodile is at each length of it, from its nose. */
const CROC_WIDTHS = [0.85, 0.95, 1.5, 1.9, 2, 1.9, 1.6, 1.1, 0.7];
function croc(k: Kit) {
  // Nose to tail it goes from the reef on the west to the ring by the island, and its back is flat.
  const x = 272.6;
  const z = -228.4;
  const n = CROC_WIDTHS.length;
  for (const [i, w] of CROC_WIDTHS.entries()) {
    const c = i % 2 ? CROC : shade(CROC, -0.08);
    k.box(1.06, 0.95, w, c, x + i * 1.05, SEA - 0.45, z, {
      panel: { x0: x - 0.6, y0: SEA - 0.45, z0: z - 1, x1: x + n * 1.05, y1: SEA + 0.5, z1: z + 1 },
    });
    k.deco(1.07, 0.1, w + 0.12, shade(CROC, -0.28), x + i * 1.05, SEA - 0.02, z);
    if (i > 2) {
      for (const s of both)
        k.deco(0.42, 0.26, 0.3, '#a6e06a', x + i * 1.05, SEA + 0.5, z + s * w * 0.26, { rz: 0.785 });
    }
  }
  for (const s of both) {
    k.off(0.6, 0.55, 0.5, CROC, x + 2.1, SEA + 0.5, z + s * 0.45);
    k.deco(0.1, 0.32, 0.34, WHITE, x + 1.78, SEA + 0.62, z + s * 0.45);
    k.deco(0.06, 0.24, 0.12, INK, x + 1.74, SEA + 0.64, z + s * 0.45);
    k.deco(0.2, 0.14, 0.18, shade(CROC, -0.28), x - 0.4, SEA + 0.5, z + s * 0.2);
    for (let i = 0; i < 5; i++)
      k.deco(0.18, 0.2, 0.12, WHITE, x - 0.3 + i * 0.42, SEA - 0.12, z + s * (0.44 + (i > 2 ? 0.25 : 0)));
    for (const d of [3.1, 6.3]) {
      k.deco(0.75, 0.3, 1, CROC, x + d, SEA - 0.05, z + s * 1.3, { ry: s * 0.4 });
    }
  }
  k.deco(1, 0.05, 0.36, WHITE, x + 4.8, SEA + 0.5, z - 0.6);
}
/** Laid out as a small desert island, with one tree on it, which has been let down a little. */
function isle(k: Kit) {
  const [x, y, z] = ISLE;
  const r = 2.5;
  disc(k, x, y - 0.4, z, r, 0.75, SKY, {});
  disc(k, x, y - 0.38, z, r - 0.4, 0.85, '#ffe39a', {});
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628;
    k.deco(0.5, 0.05, 0.2, WHITE, x + Math.cos(a) * 2.28, y + 0.35, z + Math.sin(a) * 2.28, { ry: -a + 1.57 });
  }
  const tx = x - 0.9;
  const tz = z - 0.6;
  for (let i = 0; i < 6; i++) {
    k.off(
      0.55 - i * 0.03,
      0.62,
      0.55 - i * 0.03,
      i % 2 ? '#c98d4d' : '#dba566',
      tx + i * i * 0.028,
      y + 0.45 + i * 0.58,
      tz,
    );
  }
  const hx = tx + 0.8;
  const hy = y + 3.9;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3;
    const c = i % 2 ? LIME : '#4fae4a';
    k.deco(1.5, 0.3, 0.66, c, hx + Math.cos(a) * 0.75, hy + 0.12, tz + Math.sin(a) * 0.75, { ry: -a, rz: 0.12 });
    k.deco(1.1, 0.26, 0.56, shade(c, -0.08), hx + Math.cos(a) * 1.75, hy - 0.22, tz + Math.sin(a) * 1.75, {
      ry: -a,
      rz: -0.55,
    });
  }
  for (const [a, b] of [
    [0.3, 0.2],
    [-0.25, 0.3],
    [0, -0.35],
  ])
    k.deco(0.36, 0.36, 0.36, '#a8642e', hx + a, hy - 0.25, tz + b);
  // A drink, with the paper umbrella that the size of everything else would lead you to expect.
  k.off(0.6, 0.9, 0.6, '#ffb84d', x + 1.15, y + 0.47, z + 0.8);
  k.deco(0.62, 0.4, 0.62, '#ff6f61', x + 1.15, y + 0.47, z + 0.8);
  k.deco(0.72, 0.07, 0.72, WHITE, x + 1.15, y + 1.36, z + 0.8);
  rod(k, [x + 1.05, y + 1, z + 0.75], [x + 0.75, y + 2.5, z + 0.5], 0.06, CREAM);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    k.deco(
      0.85,
      0.05,
      0.75,
      i % 2 ? PINK : TEAL,
      x + 0.74 + Math.cos(a) * 0.42,
      y + 2.38,
      z + 0.5 + Math.sin(a) * 0.42,
      { ry: -a, rz: -0.42 },
    );
  }
}
/** Rings, which throw up whoever lands on them. */
function rings(k: Kit) {
  for (const [x, z] of RINGS) {
    k.box(2.3, 0.62, 2.3, RED, x, SEA - 0.05, z, { hide: true });
    k.mark('bounce', x, SEA + 0.57, z, { n: 8, is: 'ring' });
  }
}
/** A banana, end to end between two of the rings. */
function banana(k: Kit) {
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4;
    const t = 0.95 - 0.35 * u * u;
    const skin = i % 2 ? '#ffdb3a' : '#ffd21f';
    k.box(
      0.75,
      t,
      t,
      i === 0 || i === 8 ? '#6b4a1e' : skin,
      280.6 + u * 2.7,
      SEA - 0.35 + u * u * 0.6,
      -237.4 - u * 0.9 + u * u * 0.8,
    );
  }
  k.deco(1.2, 0.04, 0.2, WHITE, 280.6, SEA + 0.6, -237.35, { ry: 0.3 });
}
/** The colour of the ball that way from its middle, in six slices. */
const ballAt = (x: number, z: number) =>
  [RED, WHITE, GOLD, WHITE, SKY, WHITE][Math.floor((Math.atan2(z, x) / 6.2832 + 1) * 6) % 6];
function beachBall(k: Kit) {
  const [bx, by, bz] = BALL;
  for (const [y, r, h] of [
    [-0.35, 1.1, 0.5],
    [0.15, 1.5, 0.5],
    [0.65, 1.65, 0.75],
    [1.4, 1.5, 0.5],
    [1.9, 1.1, 0.45],
    [2.35, 0.55, 0.2],
  ] as const)
    columns(
      k,
      r,
      0.5,
      (a, b) => (a * a + b * b < r * r + 0.1 ? [ballAt(a, b), by + y, by + y + h] : null),
      { off: true, panel: { x0: bx - 1.7, y0: by - 0.4, z0: bz - 1.7, x1: bx + 1.7, y1: by + 2.6, z1: bz + 1.7 } },
      bx,
      bz,
    );
}
/** The chair the lot of them are watched from, on legs down to the reef. It has a better view than the mat. */
function chair(k: Kit) {
  const [cx, cy, cz] = CHAIR;
  for (const s of both) {
    for (const t of both) k.off(0.16, 5.2, 0.16, WHITE, cx + s * 0.75, cy, cz + t * 0.75);
  }
  for (const y of [2.2, 3.6]) {
    for (const s of both) {
      k.off(1.6, 0.12, 0.1, WHITE, cx, cy + y, cz + s * 0.75);
      k.off(0.1, 0.12, 1.6, WHITE, cx + s * 0.75, cy + y, cz);
    }
  }
  k.box(1.9, 0.14, 1.9, RED, cx, cy + 5.1, cz);
  for (const s of both) {
    k.off(1.9, 0.1, 0.1, WHITE, cx, cy + 6, cz + s * 0.9);
    k.off(0.1, 0.75, 0.1, WHITE, cx - 0.88, cy + 5.24, cz + s * 0.9);
    k.off(0.1, 0.75, 0.1, WHITE, cx + 0.88, cy + 5.24, cz + s * 0.9);
  }
  k.ladder(cx, cz + 1.0, cy + 0.9, cy + 5.24, 's', WHITE);
  k.deco(1.75, 0.7, 0.07, WHITE, cx - 0.98, cy + 3.9, cz, { ry: Math.PI / 2 });
  k.placed(cx - 1.03, cy + 3.9, cz, 1, () => word(k, 'NO WAVES', 0, 0.44, 0, 0.05, RED));
  k.off(0.09, 2.7, 0.09, WHITE, cx + 0.85, cy + 5.24, cz - 0.85);
  k.flag(cx + 0.85, cy + 7.9, cz - 0.85, RED);
}
/** A flip-flop for scale, a pump, and a lilo that has gone down. */
function leftovers(k: Kit) {
  k.deco(1, 0.12, 0.42, TEAL, 296.4, SEA - 0.02, -242.3, { ry: 0.7 });
  k.deco(0.5, 0.1, 0.1, GOLD, 296.5, SEA + 0.12, -242.35, { ry: 0.3 });
  for (let i = 0; i < 5; i++)
    k.deco(0.4, 0.12, 2.4, i % 2 ? CREAM : NAVY, 274.6 + i * 0.38, SEA - 0.06 - (i === 3 ? 0.05 : 0), -246, {
      ry: 0.12 * (i - 2),
      rx: 0.03 * i,
    });
}
function build(k: Kit) {
  flamingo(k);
  croc(k);
  isle(k);
  rings(k);
  banana(k);
  beachBall(k);
  chair(k);
  leftovers(k);
}
/**
 * The gull, with a cap and a whistle, looking from one of them to the next. `s` is the seconds since it was splatted.
 */
function drawGull(r: Rig, t: number, s: number) {
  const cross = s < 1.4;
  const [x, y, z] = CHAIR;
  r.push()
    .move(x, y + 5.98, z - 0.9)
    .ry(cross ? Math.sin(t * 22) * 0.15 + 2.6 : 2.6 + Math.sin(t * 0.5) * 0.9);
  r.up(0.36, 0.34, 0.62, WHITE, 0, 0.14, 0)
    .up(0.4, 0.2, 0.5, '#aeb6c4', 0, 0.36, 0.1)
    .up(0.28, 0.42, 0.28, WHITE, 0, 0.4, -0.22)
    .up(0.1, 0.1, 0.24, GOLD, 0, 0.6, -0.44)
    .up(0.32, 0.12, 0.32, RED, 0, 0.8, -0.22)
    .up(0.3, 0.05, 0.2, RED, 0, 0.8, -0.44)
    .up(0.09, 0.09, 0.12, '#c9ced6', 0.1, 0.5, -0.48);
  for (const s of both) {
    r.up(0.05, 0.06, 0.05, INK, s * 0.13, 0.7, -0.32).up(0.06, 0.16, 0.06, GOLD, s * 0.1, 0, 0);
    r.push()
      .move(s * 0.2, 0.46, 0)
      .rz(s * (cross ? 1.2 + Math.sin(t * 30) * 0.5 : 0.1))
      .up(0.06, 0.1, 0.5, '#8f98a8', s * 0.03, -0.06, 0.12);
    if (cross) r.box(0.5, 0.05, 0.34, '#aeb6c4', s * 0.25, 0, 0.05);
    r.pop();
  }
  r.pop();
}
/** Rings go out over the water from whatever rocks on it. */
function drawRipples(r: Rig, t: number) {
  for (let i = 0; i < 6; i++) {
    const u = (t * 0.22 + i * 0.29) % 1;
    const [a, b] = i < 5 ? RINGS[i] : [BALL[0], BALL[2]];
    const q = 2 + u * 1.6;
    const l = q * 0.83;
    const w = 0.07 * (1 - u);
    if (w > 0.005) {
      for (let j = 0; j < 8; j++) {
        const c = (j * Math.PI) / 4;
        r.push()
          .move(a, SEA + 0.03, b)
          .ry(c)
          .box(l, 0.02, w, '#e6fbff', 0, 0, q)
          .pop();
      }
    }
  }
}
export const lilos: State = {
  id: 'lilos',
  on: d => (d.season === 'winter' ? 0.2 : d.weather === 'storm' ? 0.5 : 1),
  at: [285, SEA, -234],
  r: 22,
  build,
  finds: [
    [FLAMINGO[0], SEA + 0.2, FLAMINGO[2], ['scuba', 'jets', 'goldPistol'], 'up'],
    [ISLE[0] + 0.3, SEA + 0.47, ISLE[2] - 1.2, ['fins', 'duck', 'bubbles'], 'up'],
    [CHAIR[0], CHAIR[1] + 5.24, CHAIR[2] + 0.2, ['sniper', 'radar', 'hook'], 'up'],
  ],
  answers: [
    { at: [CHAIR[0], CHAIR[1] + 5.9, CHAIR[2]], r: 1.3, sound: peep, lasts: 1.4 },
    { at: [FLAMINGO[0] + 2.2, SEA + 6.2, FLAMINGO[2]], r: 1.6, sound: squeak, lasts: 1 },
    { at: [BALL[0], SEA + 1, BALL[2]], r: 1.8, sound: squeak, lasts: 0.8 },
  ],
  hums: [{ at: [CHAIR[0], CHAIR[1] + 6, CHAIR[2]], every: [9, 18], far: 45, loud: 0.6, sound: peep }],
  draw(r, t, since) {
    drawGull(r, t, since(0));
    drawRipples(r, t);
  },
};
