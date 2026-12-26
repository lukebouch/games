// What went down off Splashdown's island, to swim round, into and through: a drowned temple, the town about it and its
// giant. All of it stands on the sea bed, at 0. The ships and aeroplane are in wrecks.ts and the laboratory in
// sea-lab.ts.
import { type Kit, type Opening, type Rect, cut, hash } from '../../../engine/kit.ts';
import { both, chestAt } from '../../../engine/pieces/parts.ts';
import { num } from '../../../engine/pieces/piece.ts';
import {
  CORAL,
  PATINA,
  STONE,
  TAU,
  WORN,
  barnacles,
  beam,
  cleared,
  column,
  coral,
  courses,
  crystals,
  drift,
  fallen,
  hanging,
  jar,
  log,
  pool,
  posed,
  round,
  weed,
} from './growth.ts';
import { piece } from './piece.ts';

const GILT = '#f2c14a';
const BRASSY = '#c99a35';
const DARK = '#3d4a4c';
const TILE = ['#cf8f6c', '#c08060', '#d99f7c'];
/**
 * Somebody in a robe, `h` high on a plinth, looking south, or north with `s` -1. Each holds something else, or has lost
 * their head.
 */
function statue(k: Kit, x: number, y: number, z: number, h: number, seed: number, s = 1) {
  const c = STONE[3];
  const c2 = STONE[1];
  const u = h / 3;
  const of = seed % 3;
  k.off(1.3 * u, 0.5 * u, 1.2 * u, STONE[2], x, y, z);
  k.deco(1.5 * u, 0.14 * u, 1.4 * u, STONE[3], x, y + 0.42 * u, z);
  k.off(0.86 * u, 1.3 * u, 0.7 * u, c, x, y + 0.5 * u, z);
  for (const i of [-1, 0, 1]) k.deco(0.12 * u, 1.2 * u, 0.1 * u, c2, x + i * 0.27 * u, y + 0.52 * u, z + s * 0.36 * u);
  k.deco(1 * u, 0.7 * u, 0.62 * u, c, x, y + 1.6 * u, z);
  k.deco(1.06 * u, 0.2 * u, 0.2 * u, c2, x, y + 1.9 * u, z + s * 0.28 * u, { rz: 0.5 });
  if (of !== 2) {
    k.deco(0.46 * u, 0.5 * u, 0.46 * u, c, x, y + 2.36 * u, z);
    k.deco(0.54 * u, 0.16 * u, 0.54 * u, of ? GILT : c2, x, y + 2.74 * u, z);
    k.deco(0.12 * u, 0.16 * u, 0.1 * u, c2, x, y + 2.5 * u, z + s * 0.26 * u);
  } else {
    k.deco(0.46 * u, 0.5 * u, 0.46 * u, c, x + 0.9 * u, y + 0.02, z + s * 0.9 * u, { rz: 1.2, ry: 0.6 });
    k.deco(0.3 * u, 0.12 * u, 0.3 * u, c2, x, y + 2.28 * u, z, { rz: 0.3 });
  }
  for (const i of both)
    k.deco(0.24 * u, 0.76 * u, 0.26 * u, c2, x + i * 0.56 * u, y + 1.5 * u, z + s * 0.12 * u, { rx: -s * 0.5 });
  if (of === 0) {
    k.deco(0.1 * u, 2.9 * u, 0.1 * u, PATINA[0], x + 0.66 * u, y + 0.5 * u, z + s * 0.4 * u);
    for (const i of [-1, 0, 1])
      k.deco(0.08 * u, 0.5 * u, 0.08 * u, PATINA[2], x + (0.66 + i * 0.18) * u, y + 3.2 * u, z + s * 0.4 * u);
    k.deco(0.44 * u, 0.1 * u, 0.08 * u, PATINA[2], x + 0.66 * u, y + 3.16 * u, z + s * 0.4 * u);
  } else {
    k.deco(0.6 * u, 0.2 * u, 0.44 * u, GILT, x, y + 1.62 * u, z + s * 0.52 * u);
    if (of === 1) crystals(k, x, y + 1.8 * u, z + s * 0.52 * u, 0.5 * u, seed);
  }
}

/** Waves painted along a wall that faces a side, `v` out from the middle, from `a` to `b`, with gold under them. */
function waves(k: Kit, side: 'n' | 's' | 'e' | 'w', v: number, a: number, b: number, y: number) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  const l = b - a;
  const put = (n: number, h: number, t: number, c: string, u: number, up: number, turn = 0) =>
    k.deco(
      along ? n : t,
      h,
      along ? t : n,
      c,
      along ? u : s * v,
      y + up,
      along ? s * v : u,
      turn ? (along ? { rz: turn } : { rx: turn }) : {},
    );
  put(l, 0.3, 0.06, '#4f97bd', (a + b) / 2, 0);
  put(l, 0.07, 0.1, GILT, (a + b) / 2, -0.09);
  for (let i = 0, n = Math.floor(l / 0.62); i < n; i++)
    put(0.34, 0.34, 0.08, '#8fd3e3', a + ((i + 0.5) * l) / n, 0.14, 0.785);
}
/** What is left of a beast on guard by the steps, lying with its paws to the south. */
function guardian(k: Kit, x: number, y: number, z: number, whole: boolean) {
  const c = STONE[3];
  const c2 = STONE[1];
  k.off(1.3, 1, 2.6, c, x, y, z - 0.3);
  k.deco(1.4, 0.9, 0.9, c2, x, y + 0.05, z - 1.2);
  for (const s of both) {
    k.deco(0.42, 0.4, 1.5, c, x + s * 0.44, y, z + 1.4);
    k.deco(0.46, 0.2, 0.3, c2, x + s * 0.44, y, z + 2.1);
  }
  // A fish's tail where there should be hind legs.
  for (let i = 0; i < 3; i++)
    k.deco(0.9 - i * 0.2, 0.5, 0.6, PATINA[i], x, y + 0.6 + i * 0.35, z - 1.7 - i * 0.12, { rx: -0.5 });
  k.deco(1.5, 0.12, 0.6, PATINA[2], x, y + 1.9, z - 1.9, { rx: 0.4 });
  const [hx, hy, hz, q] = whole ? [x, y + 1, z + 0.6, 0] : [x + 1.9, -0.1, z + 1.6, 0.9];
  if (whole) k.off(1.1, 1.1, 0.9, c, hx, hy, hz);
  else k.deco(1.1, 1.1, 0.9, c, hx, hy, hz, { rz: q });
  if (whole) {
    k.deco(1.5, 1.4, 0.5, c2, hx, hy - 0.1, hz - 0.36);
    k.deco(0.6, 0.4, 0.4, c2, hx, hy + 0.1, hz + 0.5);
    for (const s of both) {
      k.deco(0.2, 0.16, 0.06, DARK, hx + s * 0.26, hy + 0.66, hz + 0.46);
      k.deco(0.3, 0.3, 0.2, c, hx + s * 0.5, hy + 1, hz - 0.1);
    }
  }
}

/**
 * A temple with a hall that still holds air. 26 m by 34, its steps to the south, and 8.5 m high.
 * The door, the windows and a hole in the roof all lead into the flooded nave. From a well in its floor a passage runs
 * under the hall, to a pool that comes up inside; so does one from the east. Off that passage, behind weed, is
 * another to a small room of its own with air in it, and on out of the back.
 */
piece('Landmarks', 'ground', 'Drowned temple', {}, k => {
  const P = 2.6;
  const C = 2.2;
  const T = 6.1;
  const H = T - P;
  const nave: Rect = [-1.5, -5.8, 1.5, 3.5];
  const east: Rect = [1.5, -1.2, 13.4, 1.2];
  const secret: Rect = [-7.2, -5.6, -1.5, -3.2];
  const back: Rect = [-7.2, -17.4, -4.7, -5.6];
  const ways = [nave, east, secret, back];
  const well: Rect = [-1.4, 0.8, 1.4, 3.5];
  const basin: Rect = [-1.5, -5.8, 1.5, -2.8];
  const shaft: Rect = [-7.1, -6.5, -4.8, -3.7];
  const stage: Rect = [-11.4, -16.4, 11.4, 10.4];
  for (const [a, b, c, d] of [nave, [1, -1.2, 17, 1.2], secret, [-7.2, -21, -4.7, -5.6]] as Rect[])
    cleared(k, [a, b, c, d]);
  // The stage it stands on, with the passages through it, and two steps round that.
  for (const [a, b, c, d] of cut(stage, ways)) k.span(a, -1, b, c, C, d, STONE[1]);
  k.slab(stage, P, STONE[0], [well, basin, shaft], P - C);
  for (const [r, h, c] of [
    [[-13, -17, 13, 11.4], 0.4, STONE[2]],
    [[-12.2, -16.7, 12.2, 10.9], 0.8, STONE[0]],
  ] as [Rect, number, string][]) {
    for (const [a, b, e, f] of cut(r, [stage, ...ways])) k.span(a, -1, b, e, h, f, c);
  }
  for (const s of both) k.deco(22.9, 0.22, 0.12, STONE[3], 0, P - 0.24, s > 0 ? 10.42 : -16.42);
  for (const s of both) k.deco(0.12, 0.22, 26.9, STONE[3], s * 11.42, P - 0.24, -3);
  courses(k, 'w', 11.42, -16, 10, 0.9, 2.3, 1, STONE, () => false, 1.9);
  courses(k, 'e', 11.42, -16, 10, 0.9, 2.3, 2, STONE, u => Math.abs(u) < 2, 1.9);
  courses(k, 'n', 16.42, -11, 11, 0.9, 2.3, 3, STONE, u => u > -8 && u < -4, 1.9);
  // The steps, and what guards them.
  for (let i = 0; i < 4; i++) {
    k.box(12, P - 0.52 * (i + 1) + 1, 1.5, STONE[i % 2 ? 0 : 3], 0, -1, 11.15 + i * 1.5);
    k.deco(12.02, 0.07, 0.08, WORN, 0, P - 0.52 * (i + 1) - 0.09, 11.91 + i * 1.5);
  }
  for (const s of both) {
    k.off(2.4, 3, 5, STONE[1], s * 7.3, -1, 12.9);
    k.deco(2.7, 0.3, 5.3, STONE[3], s * 7.3, 1.75, 12.9);
    guardian(k, s * 7.3, 2.05, 13, s < 0);
  }

  // The colonnade, broken in places.
  const r = 0.55;
  const posts: [number, number][] = [
    ...[-10.4, -6.24, -2.08, 2.08, 6.24, 10.4].flatMap((x): [number, number][] => [
      [x, 9.2],
      [x, -15.4],
    ]),
    ...[5.1, 1, -3.1, -7.2, -11.3].flatMap((z): [number, number][] => [
      [-10.4, z],
      [10.4, z],
    ]),
  ];
  const broken = new Map([
    ['10.4,9.2', 1.5],
    ['6.24,9.2', 0.9],
    ['10.4,5.1', 2.6],
    ['-10.4,-11.3', 1.9],
    ['-6.24,-15.4', 2.9],
  ]);
  posts.forEach(([x, z], i) => {
    const h = broken.get(`${x},${z}`);
    column(k, x, P, z, h ?? H, r, i, !h);
    if (i % 3 === 0) barnacles(k, 's', z + r, x, P + 1 + hash(i, 1, 241), 0.45, 5, i);
    if (i % 4 === 1) weed(k, x + 0.7, P, z + 0.6, 1.6, i, 3);
  });
  fallen(k, [5.6, 2.9, 10.6], [2.6, 0.75, 16.4], 0.55, 4);
  fallen(k, [-12.4, 0.95, -8], [-11.9, 0.95, -13.4], 0.5, 5, 2);
  // The house within. Its nave is flooded, with a door, two windows and a roof half gone.
  const hole = (x: number, w: number, y0: number, y1: number): Opening => [x, w, y0, y1];
  const wall = STONE[0];
  k.wall('x', 0, 5.3, 16, H, [hole(0, 5, 0, 3.1)], wall, P, 0.6, STONE[3]);
  k.wall('x', 0, -12.5, 16, H, [], wall, P, 0.6, STONE[3]);
  k.wall('z', 7.7, -3.6, 17.2, H, [hole(5.6, 2.2, 0.6, 2.7)], wall, P, 0.6, STONE[3]);
  k.wall('z', -7.7, -3.6, 17.2, H, [hole(5.6, 2.2, 0.6, 2.7), hole(-6.5, 2.7, 0, 2.7)], wall, P, 0.6, STONE[3]);
  k.wall('x', 0, -1.3, 14.8, H, [], STONE[1], P, 0.6);
  k.wall('z', -4.2, -6.9, 10.6, H, [], STONE[1], P, 0.4);
  k.wall('x', -5.9, -6.9, 3, H, [], STONE[1], P, 0.4);
  k.wall('z', 4.2, -6.9, 10.6, H, [hole(-1.3, 2, 0, 2.5)], STONE[1], P, 0.4, STONE[3]);
  courses(
    k,
    'w',
    8.02,
    -12,
    5,
    P + 0.3,
    T - 0.4,
    6,
    STONE,
    (u, y) => (u > 0.4 && u < 3.7) || (u < -7.8 && u > -12.2 && y < P + 2.8),
    3,
  );
  courses(k, 'e', 8.02, -12, 5, P + 0.3, T - 0.4, 7, STONE, u => u > 0.4 && u < 3.7, 3);
  courses(k, 'n', 12.82, -7.5, 7.5, P + 0.3, T - 0.4, 8, STONE, () => false, 3);
  // One leaf of the door is shut and the other stands ajar.
  const leaf = (x: number, z: number, q: number) => {
    for (const [w, h, d, c, u, y] of [
      [2.46, 3.05, 0.2, PATINA[1], 0, 0],
      [2.1, 1.2, 0.26, PATINA[0], 0, 0.18],
      [2.1, 1.2, 0.26, PATINA[0], 0, 1.6],
      [0.5, 0.5, 0.34, GILT, 0.7, 1.25],
    ] as const)
      k.deco(w, h, d, c, x + u * Math.cos(q), P + y, z - u * Math.sin(q), { ry: q });
  };
  k.off(2.5, 3.1, 0.2, PATINA[1], -1.25, P, 5.2, { hide: true });
  leaf(-1.25, 5.2, 0);
  k.off(0.42, 3.05, 2.2, PATINA[1], 2.28, P, 4.1, { hide: true });
  leaf(2.28, 4, -1.4);

  // The roof, with holes to come down through, lower at the corner that fell.
  const R = T + 0.4;
  const step = 1 / 3;
  const gaps: Rect[] = [
    [-3.4, -0.7, 3.4, 4.3],
    [-7.1, -11.8, -4.7, -8.9],
    [5.2, 6, 12, 11],
  ];
  k.slab([-11.4, -16.3, 11.4, 10.3], R, STONE[1], gaps, 0.4, { off: true });
  for (const [a, b, c, d] of cut(
    [-11.7, -16.6, 11.7, 10.6],
    [
      [-11, -16, 11, 9.9],
      [4.4, 5.2, 12, 11],
    ],
  ))
    k.span(a, R - 0.14, b, c, R + 0.06, d, STONE[3], { off: true });
  const ledge = (i: number) => 11.5 - i * 1.9;
  for (let i = 0; i < 6; i++) {
    const w = ledge(i);
    const g = 0.12 * i;
    const y = R + i * step;
    for (const [a, b, c, d] of cut(
      [-w, -15.8, w, 9.6],
      [
        [-3.4 - g, -0.7 - g, 3.4 + g * 2, 4.3 + g],
        [-7.1 - g, -11.8, -4.7 + g, -8.9 + g],
        [5 - i * 0.7, 5.6 - g, 12, 11],
      ],
    ))
      k.span(a, y, b, c, y + step, d, i % 2 ? TILE[1] : TILE[0], { off: true });
    // Its ends are of stone, with a pale edge to each step.
    k.span(-w, y, -16.3, w, y + step, -15.8, STONE[1], { off: true });
    k.span(-w, y, 9.6, i ? Math.min(w, 5.4 - i * 0.2) : 4.4, y + step, 10.1, STONE[1], { off: true });
    k.deco(2.1, 0.13, 0.34, STONE[3], -w + 0.95, y + step - 0.07, 10.02);
    if (i > 2) k.deco(2.1, 0.13, 0.34, STONE[3], w - 0.95, y + step - 0.07, 10.02);
    for (const s of both) k.deco(2.1, 0.13, 0.34, STONE[3], s * (w - 0.95), y + step - 0.07, -16.22);
  }
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    const l = Math.floor(6 * hash(i, 1, 242));
    const z = -15 + 24 * hash(i, 2, 242);
    const x = s * (ledge(l) - 0.9);
    const y = R + (l + 1) * step;
    if ((Math.abs(x) < 4.6 && z > -1.8 && z < 5.4) || (x > 1 && z > 4.6) || (x < -3.8 && x > -8 && z < -8 && z > -12.8))
      continue;
    k.deco(0.9, 0.14, 0.7, TILE[2], x, y - 0.03, z, { ry: 0.3 * (hash(i, 3, 242) - 0.5) });
    if (i % 5 === 0) weed(k, x, y, z + 0.6, 1.1, i, 3);
    if (i % 7 === 2) coral(k, x, y, z - 0.8, 0.8, i);
  }
  // Its frieze, and the god of the sea over the door between dolphins, one of them going with the corner.
  for (let i = 0; i < 19; i++) {
    const u = -10.8 + i * 1.2;
    if (u < 4.2) k.deco(0.5, 0.26, 0.1, STONE[3], u, T, 10.34);
    for (const s of both) {
      if (s < 0 || i < 15) k.deco(0.1, 0.26, 0.5, STONE[3], s * 11.44, T, -15.6 + i * 1.36);
    }
  }
  const F = 10.16;
  const y = R + 0.12;
  k.deco(1.1, 1.2, 0.4, STONE[3], 0, y + 0.1, F);
  k.deco(1.5, 0.7, 0.26, PATINA[2], 0, y - 0.05, F);
  for (const s of both) {
    k.deco(0.22, 0.17, 0.46, DARK, s * 0.27, y + 0.78, F);
    k.deco(0.36, 1, 0.22, PATINA[2], s * 0.78, y, F, { rz: s * 0.4 });
  }
  k.deco(0.2, 0.34, 0.54, STONE[1], 0, y + 0.5, F);
  for (const i of [-2, -1, 0, 1, 2]) k.deco(0.13, 0.5 - Math.abs(i) * 0.08, 0.24, GILT, i * 0.25, y + 1.34, F);
  k.deco(1.26, 0.14, 0.44, GILT, 0, y + 1.22, F);
  for (const s of both) {
    const x = s * 3.1;
    k.deco(1.9, 0.5, 0.3, PATINA[0], x, y + 0.2, F, { rz: -s * 0.2 });
    k.deco(0.7, 0.36, 0.3, PATINA[0], x - s * 1.05, y + 0.4, F, { rz: s * 0.3 });
    k.deco(0.46, 0.2, 0.32, PATINA[2], x - s * 1.45, y + 0.3, F);
    k.deco(0.34, 0.34, 0.3, PATINA[1], x, y + 0.62, F, { rz: 0.78 });
    if (s < 0) {
      for (const q of both) k.deco(0.6, 0.15, 0.3, PATINA[1], x - 1.15, y + 0.12, F, { rz: q * 0.8 });
    }
  }
  for (const x of [-8.7, -7.5, -6.3]) {
    k.deco(0.95, 0.18, 0.3, STONE[3], x, y + 0.1, F, { rz: 0.5 });
    k.deco(0.34, 0.34, 0.3, STONE[3], x + 0.42, y + 0.32, F, { rz: 0.78 });
  }
  // What came down with it.
  for (const [x, z, w, h, d, q] of [
    [9, 12.6, 2.6, 0.8, 1, 0.3],
    [10.4, 14.6, 1.4, 0.7, 1.2, 0.9],
    [4.9, 13.2, 1.2, 0.7, 1, 0.5],
    [11.8, 8.4, 1.4, 0.8, 1, 1.2],
  ]) {
    const g = Math.abs(x) < 6 ? 1.04 : 0;
    k.off(w * 0.85, h * 0.9, d * 0.85, STONE[1], x, g, z, { hide: true });
    k.deco(w, h, d, STONE[1], x, g - 0.05, z, { ry: q, rz: 0.12 });
    k.deco(w * 0.8, 0.16, d * 1.06, STONE[3], x, g + h - 0.2, z, { ry: q, rz: 0.12 });
  }

  // The flooded nave: a rim round the well, light coming up it, and a great octopus on the wall, whose arms point down
  // to it.
  for (const s of both) {
    k.deco(3.4, 0.14, 0.3, PATINA[1], 0, P, 2.15 + s * 1.5);
    k.deco(0.3, 0.14, 3.3, PATINA[1], s * 1.55, P, 2.15);
  }
  for (const s of both) statue(k, s * 5.6, P, 0.2, 2.7, s < 0 ? 2 : 3);
  const Z = -0.96;
  k.deco(1.5, 1.1, 0.16, CORAL[4], 0, P + 1.9, Z);
  k.deco(1.1, 0.4, 0.18, CORAL[4], 0, P + 2.8, Z);
  for (const s of both) {
    k.deco(0.34, 0.34, 0.24, '#fff7e0', s * 0.34, P + 2.05, Z);
    k.deco(0.16, 0.2, 0.28, DARK, s * 0.32, P + 2.08, Z);
    for (let i = 0; i < 4; i++) {
      const x = s * (0.3 + i * 0.62);
      k.deco(0.24, 0.9 + i * 0.05, 0.14, CORAL[4], x + s * 0.1, P + 1.15 + i * 0.08, Z, { rz: s * (0.1 + i * 0.22) });
      k.deco(0.2, 0.7, 0.14, '#d44f41', x + s * (0.2 + i * 0.1), P + 0.5 + i * 0.16, Z, { rz: -s * (0.1 + i * 0.1) });
      k.deco(0.1, 0.1, 0.18, '#ffd0c4', x + s * 0.12, P + 1.5, Z);
    }
  }
  drift(k, 5.8, 3.9, 2.8, 2, 0.5, 1, P);
  weed(k, 6.6, P, 3.4, 1.8, 11);
  beam(k, [-6.8, P + 0.3, 4.4], [-2.6, P + 2.7, 3.9], 0.45, 0.5, '#8a6a4a', true);
  coral(k, -6.4, P, 2.9, 0.9, 3);
  k.off(0.9, 0.6, 0.8, STONE[1], -4.6, P, 2.4);
  jar(k, 4.4, P, 1, 3, true);
  jar(k, 3.6, P, 4.6, 5);
  hanging(k, 's', 4.2, 1.6, 3, T + 0.3, 1.2, 21);

  // Under it: carvings, and crystals that lead on to the pool.
  for (const [x, z, s] of [
    [-1.42, 1.6, 1],
    [1.42, -2, -1],
    [-1.42, -1.6, 1],
  ]) {
    for (let i = 0; i < 3; i++) {
      k.deco(0.06, 0.16, 0.7, PATINA[i], x, 0.8 + i * 0.3, z, { rx: i % 2 ? 0.25 : -0.25 });
      k.deco(0.08, 0.12, 0.12, GILT, x + s * 0.01, 0.86 + i * 0.3, z + 0.5);
    }
  }
  crystals(k, 1.1, 0, -4.9, 0.9, 1);
  crystals(k, -1.1, 0, 0.2, 0.7, 2);
  crystals(k, 11.1, 0, -0.9, 0.6, 4);
  hanging(k, 'e', -1.46, -4.4, 2.6, C, 1.9, 31);
  hanging(k, 'e', 11.4, 0, 2.8, C + 0.3, 1.1, 32);
  hanging(k, 'n', 16.4, -5.9, 2.8, C + 0.3, 1.5, 33);
  crystals(k, -6.6, 0, -5.2, 0.5, 6, '#c9a2ff', '#8f8bff');
  for (const z of [0, -2.6]) {
    k.deco(3, 0.2, 0.36, STONE[3], 0, C - 0.2, z);
    for (const s of both) k.deco(0.16, C, 0.36, STONE[3], s * 1.43, 0, z);
  }
  for (const x of [3.6, 6.4, 9.2]) {
    k.deco(0.36, 0.2, 2.4, STONE[3], x, C - 0.2, 0);
    for (const s of both) k.deco(0.36, C, 0.14, STONE[3], x, 0, s * 1.14);
  }
  // The hall, dry. The pool, with a ledge along the north of it at the water to climb out on, and the altar beyond.
  k.air(-4.2, 2.24, -12.5, 7.7, T + 0.2, -1.3);
  k.box(3, 0.34, 0.8, STONE[3], 0, 1.96, -5.4);
  pool(k, -1.5, -5, 1.5, -2.8, 2.24, 1);
  for (const s of both) {
    k.deco(0.34, 0.1, 3.7, PATINA[1], s * 1.7, P, -4.3);
    round(k, s * 3.1, P, -5.4, H, 0.6, STONE[3], STONE[0]);
    round(k, s * 3.1, P, -2.6, H, 0.6, STONE[3], STONE[0]);
    for (const z of [-5.4, -2.6]) {
      k.deco(0.9, 0.3, 0.9, STONE[3], s * 3.1, T - 0.3, z);
      k.deco(0.86, 0.24, 0.86, STONE[2], s * 3.1, P, z);
      k.deco(0.68, 0.12, 0.68, GILT, s * 3.1, P + 2.4, z);
    }
  }
  k.box(6.4, 0.3, 3.4, STONE[3], 0, P, -10.5);
  k.box(5, 0.3, 2.2, STONE[0], 0, P + 0.3, -11.1);
  k.off(2.6, 0.9, 0.8, STONE[3], 0, P + 0.6, -11.7);
  k.deco(2.8, 0.14, 0.9, GILT, 0, P + 1.42, -11.7);
  for (const x of [-0.8, 0, 0.8]) k.deco(0.4, 0.5, 0.06, PATINA[0], x, P + 0.8, -11.28);
  crystals(k, 0, P + 1.55, -11.75, 1.15, 3);
  for (const s of both) {
    statue(k, s * 3.2, P + 0.02, -11.6, 3, s < 0 ? 0 : 3);
    k.off(0.6, 0.9, 0.6, PATINA[1], s * 2.6, P + 0.3, -9.3);
    k.deco(0.86, 0.18, 0.86, GILT, s * 2.6, P + 1.2, -9.3);
    crystals(k, s * 2.6, P + 1.3, -9.3, 0.55, s + 7, '#ffd27a', '#ffb45c');
  }
  // A fish in the floor, in little tiles, and waves along the walls.
  for (let i = 0; i < 9; i++) {
    const h = [0.3, 0.7, 1, 1.2, 1.2, 1, 0.8, 0.5, 0.2][i];
    k.deco(0.28, 0.03, h, ['#4f9fc4', '#7fd0e0', '#3f7fb0'][i % 3], -1.2 + i * 0.3, P, -7.4);
  }
  for (const s of both) k.deco(0.6, 0.03, 0.26, '#ff8f6a', 1.6, P, -7.4 + s * 0.2, { ry: s * 0.6 });
  k.deco(0.12, 0.05, 0.12, DARK, -0.7, P, -7.55);
  for (const z of [-8.35, -6.5]) k.deco(4.4, 0.03, 0.14, GILT, 0, P, z);
  for (const s of both) k.deco(0.14, 0.03, 1.9, GILT, s * 2.15, P, -7.42);
  waves(k, 'e', -4, -12.2, -1.6, P + 2.5);
  waves(k, 'w', -4, -12.2, -9.4, P + 2.75);
  waves(k, 'w', -4, -7.2, -1.6, P + 2.5);
  waves(k, 's', -12.2, -4, 4, P + 2.5);
  waves(k, 'n', 1.6, -4, 4, P + 2.5);
  for (const z of [-11, -8.4, -5.4, -2.6]) k.deco(8, 0.24, 0.5, STONE[3], 0, T - 0.24, z);
  courses(k, 'e', -3.99, -12, -1.8, P + 0.1, P + 2.3, 11, STONE, () => false, 2.8);
  courses(k, 'w', -3.99, -7, -1.8, P + 0.1, P + 2.3, 12, STONE, () => false, 2.8);
  courses(k, 's', -12.19, -4, 4, P + 1.1, P + 2.3, 13);
  jar(k, 3.5, P, -10 + 2.2, 2);
  jar(k, -3.5, P, -8, 4);
  k.lamps.push({ x: 0, y: P + 2.4, z: -9.8, i: 7 }, { x: 0, y: P + 0.7, z: -3.9, i: 5 });
  // A tomb to one side of it.
  k.off(1.4, 0.8, 2.7, STONE[2], 6, P, -10.4);
  k.deco(1.6, 0.24, 2.9, STONE[3], 6.1, P + 0.8, -10.35, { ry: 0.09 });
  k.deco(0.5, 0.2, 1.7, GILT, 6.1, P + 1.02, -10.3, { ry: 0.09 });
  k.deco(0.44, 0.24, 0.4, GILT, 6.2, P + 1.02, -11.4, { ry: 0.09 });
  for (let i = 0; i < 4; i++) jar(k, 7 - (i % 2) * 0.05, P, -6.4 + i * 0.8, i);
  k.off(0.5, 1.5, 2.4, '#8a6a4a', 7.1, P, -2.9);
  for (let i = 0; i < 5; i++)
    k.deco(0.3, 0.26, 0.3, [GILT, PATINA[0], CORAL[2]][i % 3], 7.05, P + 1.5, -3.8 + i * 0.44, { ry: i });
  crystals(k, 4.9, P, -11.8, 0.9, 5, '#c9a2ff', '#8f8bff');
  k.lamps.push({ x: 5.9, y: P + 2, z: -8.4, i: 4.5 });
  waves(k, 'w', -7.4, -12.2, -1.6, P + 2.5);
  waves(k, 'n', 1.6, 4.4, 7.4, P + 2.5);
  courses(k, 'w', -7.39, -12, -4.4, P + 0.1, P + 2.3, 14);
  courses(k, 'e', 4.41, -7, -1.8, P + 0.1, P + 2.3, 15);
  for (const [x, z, a] of [
    [5.2, -3, 0.2],
    [5.9, -2.3, 1],
    [5.3, -2.2, 0.6],
  ])
    k.deco(0.5, 0.18, 0.5, GILT, x, P, z, { ry: a });
  // The small room, over the shaft from the hidden way.
  k.air(-7.7, 2.24, -6.9, -4.2, T + 0.2, -1.3);
  k.box(2.3, 0.34, 0.6, STONE[3], -5.95, 1.96, -4);
  pool(k, -7.1, -6.5, -4.8, -4.3, 2.24, 2);
  crystals(k, -7, P, -1.9, 1, 8, '#c9a2ff', '#8f8bff');
  jar(k, -4.8, P, -1.9, 6);
  k.deco(1.2, 1.2, 0.08, PATINA[1], -5.9, P + 1.4, -1.64, { rz: 0.78 });
  k.deco(0.6, 0.6, 0.1, GILT, -5.9, P + 1.7, -1.64, { rz: 0.78 });
  k.lamps.push({ x: -5.9, y: P + 1.6, z: -2.6, i: 4 });
  for (const s of ['e', 'w'] as const) {
    const v = s === 'e' ? -7.4 : 4.4;
    waves(k, s, v, -6.7, -1.6, P + 2.4);
    courses(k, s, v + 0.01, -6.6, -1.8, P + 0.1, P + 2.2, v > 0 ? 16 : 17);
  }
  // The room with its wall and roof stove in.
  for (const [x, z, w, h] of [
    [-9.1, -12.2, 1.2, 0.7],
    [-6.8, -11.9, 0.9, 0.8],
    [-8.9, -8.1, 0.9, 0.4],
  ]) {
    k.off(w * 0.85, h, w * 0.85, STONE[1], x, P, z, { hide: true });
    k.deco(w, h, w, STONE[1], x, P, z, { ry: w, rx: 0.1 });
  }
  coral(k, -5, P, -7.6, 0.8, 9);
  weed(k, -4.9, P, -11.9, 2, 12);
  jar(k, -6.6, P, -7.5, 1, true);

  // The sea's own: sand against the west of it, weed along its foot, coral on its steps.
  drift(k, -12.4, 5, 3, 8, 1.2, 1);
  drift(k, 9.4, -17.2, 7, 2.6, 1, 2);
  drift(k, -8.4, 16, 4, 2.4, 0.8, 3);
  for (let i = 0; i < 22; i++) {
    const s = (hash(i, 1, 243) * 4) | 0;
    const u = hash(i, 2, 243) - 0.5;
    const x = s < 2 ? (s ? 12.7 : -12.7) : u * 24;
    const z = s < 2 ? -3 + u * 27 : s === 2 ? -17 : 11.6;
    if ((s === 3 && Math.abs(x) < 6.2) || (s === 1 && Math.abs(z) < 2) || (s === 2 && x > -8 && x < -4)) continue;
    if (i % 3) weed(k, x, 0.3, z, 1 + 1.6 * hash(i, 3, 243), i);
    else coral(k, x, 0.4, z, 0.7 + 0.5 * hash(i, 4, 243), i);
  }
  coral(k, -5.3, 1.04, 13.4, 0.8, 4);
  coral(k, 5.4, 0.5, 15.4, 0.9, 7);
  coral(k, -5, P, 9.9, 0.7, 1);
  weed(k, -3.6, P, 8.6, 1.4, 14);
  hanging(k, 's', 10.3, -7.6, 3, T + 0.4, 1.3, 22);
  hanging(k, 'w', 11.4, -4, 4, T + 0.4, 1.7, 23);
  hanging(k, 'e', 11.4, -9, 3.4, T + 0.4, 1.5, 24);
  for (const [x, z] of [
    [-3.7, 9.9],
    [8.7, 8.4],
  ])
    jar(k, x, P, z, Math.round(x + 9), true);
  k.lamps.push({ x: 0, y: 1.4, z: 0.4, i: 3.4 }, { x: -5.9, y: 1.4, z: -5.4, i: 2.4 });
  chestAt(k, 0, P + 0.3, -9.6, 'gilded');
  k.mark('loot', 5.8, P, -4.6);
  k.mark('loot', -5.9, P, -2.6);
  k.mark('loot', 5.6, P, 2.4);
  k.mark('loot', -5.9, P, -9.8);
});
/** Two pillars and a round arch of cut stones between them, `w` wide inside and `h` high. `ax` is the way it stands. */
function arch(k: Kit, x: number, y: number, z: number, w: number, h: number, along: boolean, seed: number, t = 1) {
  const put = (off: boolean, l: number, hh: number, d: number, c: string, u: number, yy: number, f = {}) =>
    k[off ? 'off' : 'deco'](along ? l : d, hh, along ? d : l, c, x + (along ? u : 0), y + yy, z + (along ? 0 : u), f);
  for (const s of both) {
    put(true, t, h - 0.9 + 0.5, t, STONE[0], (s * (w + t)) / 2, -0.5);
    put(false, t + 0.24, 0.24, t + 0.24, STONE[3], (s * (w + t)) / 2, h - 1);
    put(false, t + 0.2, 0.4, t + 0.2, STONE[2], (s * (w + t)) / 2, 0);
    put(true, t, 0.5, t, STONE[1], s * (w / 2 + t * 0.32), h - 0.76);
    put(true, t * 0.9, 0.46, t, STONE[0], s * (w / 2 - t * 0.12), h - 0.3);
  }
  put(true, w * 0.72, 0.5, t, STONE[1], 0, h);
  put(false, 0.5, 0.66, t + 0.2, STONE[3], 0, h - 0.06);
  if (seed % 3) put(true, w + t * 2.3, 0.36, t + 0.36, STONE[3], 0, h + 0.5);
  else put(true, (w + t * 2) * 0.55, 0.36, t + 0.36, STONE[3], -w * 0.24, h + 0.5);
}
/** What the ruins have in the middle, by their seed. Gives back how much room it takes and where the find lies. */
function heart(
  k: Kit,
  of: number,
  seed: number,
  r: number,
  bed: (x: number, z: number) => number,
): [room: number, x: number, y: number, z: number] {
  const g = bed(0, 0);
  if (of === 0) {
    // A dry fountain, if there can be such a thing down here. Coral has taken it.
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const q = 2.3;
      if (i === seed % 8) continue;
      k.deco(2, 0.8, 0.42, STONE[i % 2 ? 0 : 3], q * Math.sin(a), g, q * Math.cos(a), { ry: a });
      if (i % 2) k.off(1.1, 0.75, 1.1, STONE[1], q * Math.sin(a) * 0.95, g, q * Math.cos(a) * 0.95, { hide: true });
      else
        k.off(i % 4 ? 0.36 : 1.7, 0.75, i % 4 ? 1.7 : 0.36, STONE[1], q * Math.sin(a), g, q * Math.cos(a), {
          hide: true,
        });
    }
    k.deco(4.4, 0.12, 4.4, '#7fb6c4', 0, g, 0, { ry: TAU / 16 });
    round(k, 0, g, 0, 1.5, 0.9, STONE[1], STONE[0]);
    k.off(2.2, 0.3, 2.2, STONE[3], 0, g + 1.5, 0);
    k.deco(2, 0.34, 2, STONE[3], 0, g + 1.48, 0, { ry: TAU / 8 });
    round(k, 0, g + 1.8, 0, 0.9, 0.5, STONE[1]);
    k.off(1.2, 0.24, 1.2, STONE[3], 0, g + 2.7, 0);
    // A bronze fish stands on its tail at the top.
    k.off(0.44, 1, 0.5, PATINA[0], 0, g + 3.1, 0);
    k.deco(0.5, 0.5, 0.7, PATINA[1], 0, g + 3.8, 0.12, { rx: 0.5 });
    k.deco(0.12, 0.7, 0.5, PATINA[2], 0, g + 3.4, -0.4, { rx: 0.4 });
    k.deco(0.9, 0.3, 0.2, PATINA[2], 0, g + 2.92, 0);
    for (const s of both) k.deco(0.08, 0.14, 0.14, GILT, s * 0.26, g + 4.1, 0.3);
    for (let i = 0; i < 5; i++)
      coral(k, 1.5 * Math.cos(i * 1.3 + seed), g + 0.1, 1.5 * Math.sin(i * 1.3 + seed), 0.6 + 0.2 * (i % 2), seed + i);
    return [3.4, 0, bed(0, 3.9), 3.9];
  }
  if (of === 1) {
    // A little theatre: three rows round the north of a stage, and the two masks.
    for (let t = 0; t < 3; t++) {
      const q = 4 + t * 1.15;
      const n = 7;
      for (let i = 0; i < n; i++) {
        if (t === 2 && (i + seed) % 5 === 0) continue;
        const a = (Math.PI * (i + 0.5)) / n;
        const x = q * Math.cos(a);
        const z = -q * Math.sin(a);
        const l = (q * Math.PI) / n + 0.12;
        const h = 0.5 * (t + 1);
        k.deco(l, h + 0.5, 1.2, STONE[(i + t) % 3], x, g - 0.5, z, { ry: a - TAU / 4 });
        k.deco(l, 0.1, 0.2, STONE[3], x - 0.5 * Math.cos(a), g + h - 0.06, z + 0.5 * Math.sin(a), { ry: a - TAU / 4 });
        k.off(0.95 + 0.5 * Math.abs(Math.sin(a)), h, 0.95 + 0.5 * Math.abs(Math.cos(a)), STONE[1], x, g, z, {
          hide: true,
        });
      }
    }
    for (let i = -2; i <= 2; i++) {
      for (const j of [0, 1]) {
        if ((i * 3 + j + seed) % 6) k.deco(1.24, 0.1, 1.24, STONE[(i + j + 4) % 3], i * 1.3, g, j * 1.3 + 0.2);
      }
    }
    for (const s of both) {
      const x = s * 3;
      const z = 3;
      k.off(1.4, 0.7, 1, STONE[2], x, g, z);
      k.off(1.2, 1.4, 0.5, STONE[3], x, g + 0.7, z);
      k.deco(0.9, 0.3, 0.56, STONE[3], x, g + 2.05, z);
      for (const e of both) {
        k.deco(0.3, 0.18, 0.1, DARK, x + e * 0.28, g + 1.5, z + 0.24, { rz: s * e * 0.3 });
        k.deco(0.34, 0.16, 0.1, DARK, x + e * 0.2, g + 1, z + 0.24, { rz: s * e * 0.55 });
      }
      k.deco(0.2, 0.3, 0.2, STONE[1], x, g + 1.2, z + 0.28);
    }
    return [6.6, 0, g + 0.1, 0.8];
  }
  if (of === 2) {
    // A ring of columns, some of them still carrying their stones, about a crystal on a stand.
    const R = Math.min(4, r - 1.2);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + TAU / 16;
      const x = R * Math.cos(a);
      const z = R * Math.sin(a);
      const up = (i + seed) % 8 < 5;
      column(k, x, bed(x, z), z, up ? 3.8 : 0.9 + 1.6 * hash(i, seed, 251), 0.4, i, up);
      if (up && (i + 1 + seed) % 8 < 5) {
        const b = a + TAU / 8;
        const X = R * Math.cos(b);
        const Z = R * Math.sin(b);
        beam(k, [x, g + 4.02, z], [X, g + 4.02, Z], 0.8, 0.5, STONE[1], true);
        beam(k, [x * 1.03, g + 4.36, z * 1.03], [X * 1.03, g + 4.36, Z * 1.03], 1.1, 0.2, STONE[3]);
      }
    }
    k.deco(2 * R - 0.6, 0.1, 2 * R - 0.6, STONE[1], 0, g, 0);
    k.deco(2 * R - 0.8, 0.14, 2 * R - 0.8, STONE[0], 0, g, 0, { ry: TAU / 8 });
    k.off(0.9, 1, 0.9, STONE[2], 0, g, -1);
    k.deco(1.1, 0.2, 1.1, STONE[3], 0, g + 0.9, -1);
    crystals(k, 0, g + 1.1, -1, 0.9, seed);
    k.lamps.push({ x: 0, y: g + 2, z: -1, i: 3.4 });
    return [R + 0.9, 0, g + 0.14, 1];
  }
  // A great arch for somebody's victory, long since forgotten.
  for (const s of both) {
    k.off(1.8, 5, 2, STONE[0], s * 2.5, g - 0.8, 0);
    k.off(2.1, 0.6, 2.3, STONE[2], s * 2.5, g, 0);
    k.deco(2, 0.3, 2.2, STONE[3], s * 2.5, g + 3.4, 0);
    k.deco(0.5, 3, 0.3, STONE[3], s * 2.5, g + 0.6, 1.1);
    k.deco(0.9, 0.9, 0.12, PATINA[1], s * 2.5, g + 1.7, -1.04);
    k.off(0.9, 0.7, 1.9, STONE[1], s * 1.5, g + 3.7, 0);
  }
  k.off(2.4, 0.5, 2, STONE[3], 0, g + 4.1, 0);
  k.off(6.8, 0.4, 2.3, STONE[3], 0, g + 4.55, 0);
  k.off(5.4, 1, 1.7, STONE[1], -0.6, g + 4.95, 0);
  k.off(3.4, 0.3, 1.9, STONE[3], -1.4, g + 5.95, 0);
  for (const s of both) {
    for (let i = 0; i < 4; i++) k.deco(0.5, 0.5, 0.08, PATINA[i % 3], -2.4 + i * 1.1, g + 5.2, s * 0.88, { rz: 0.785 });
  }
  hanging(k, 's', 1.15, 1.6, 2, g + 4.6, 1.3, seed);
  return [3.9, 0, g, 0];
}
/**
 * Columns, arches and paving of the town round it, standing and fallen, inside `r` metres. Every seed is another town,
 * about a fountain, a theatre, a ring of columns or a great arch.
 */
piece('Landmarks', 'ground', 'Drowned ruins', { r: num(12, 5, 26, 1), seed: num(1, 0, 99, 1) }, (k, { r, seed }) => {
  const from = k.boxes.length;
  const bed = (x: number, z: number) => k.surface(x, z, 'point');
  const of = seed % 4 === 1 && r < 9 ? 0 : seed % 4;
  const [room, lx, ly, lz] = heart(k, of, seed, r, bed);
  const full = () => k.boxes.length - from > 335;
  k.mark('loot', lx, ly, lz);
  // The street through the middle of it, what paving is left.
  const across = hash(seed, 1, 252) < 0.5;
  for (let u = -r + 1.2, i = 0; u < r - 1; u += 1.7, i++) {
    for (const v of [-0.85, 0.85]) {
      if (Math.abs(u) > room && hash(i, seed, v < 0 ? 253 : 254) < 0.62) {
        const x = across ? u : v;
        const z = across ? v : u;
        k.deco(1.5, 0.3, 1.5, STONE[(i + (v < 0 ? 0 : 1)) % 3], x, bed(x, z) - 0.2, z, {
          ry: 0.16 * (hash(i, seed, 255) - 0.5),
          rz: 0.1 * (hash(i, seed, 256) - 0.5),
        });
      }
    }
  }
  // Whatever stands about it, spread as the seeds of a sunflower are, so that there is always a way between.
  const inner = room + 1.3;
  const outer = r - 0.9;
  const n = Math.max(3, Math.min(26, Math.round((outer * outer - inner * inner) / 17)));
  const loots: [number, number][] = [];
  for (let i = 0; i < n && !full(); i++) {
    const q = Math.sqrt(inner * inner + ((outer * outer - inner * inner) * (i + 0.5)) / n);
    const a = i * 2.39996 + seed * 1.7;
    const x = q * Math.cos(a);
    const z = q * Math.sin(a);
    const y = bed(x, z);
    const space = Math.min(r - q, q - room, 3);
    const p = hash(i, seed, 257);
    const along = hash(i, seed, 258) < 0.5;
    const s = seed * 5 + i;
    // Nothing big on the street itself.
    if (space < 1.7 || Math.abs(across ? z : x) < 2.2) {
      if (p < 0.5 && Math.abs(across ? z : x) > 1.5) {
        column(k, x, y, z, 0.8 + 2.6 * p, 0.4, s, false);
      } else {
        jar(k, x, y, z, s, p > 0.7);
        jar(k, x + 0.7, y, z + 0.4, s + 1, p < 0.8);
      }
      continue;
    }
    if (p < 0.2) {
      const h = 3.4 + 1.6 * hash(i, seed, 259);
      column(k, x, y - 0.1, z, h, 0.46, s);
      if (s % 2) hanging(k, 's', z + 0.8, x, 1.2, y + h - 0.1, 1.4, s);
      barnacles(k, 's', z + 0.44, x, y + 0.9, 0.4, 3, s);
    } else if (p < 0.32) {
      const b = hash(i, seed, 260) * TAU;
      const l = 3.6;
      k.off(1.3, 0.4, 1.3, STONE[2], x, y, z);
      log(
        k,
        [x, y + 0.3, z],
        [x + Math.cos(b) * l * 0.36, y + l, z + Math.sin(b) * l * 0.36],
        0.86,
        STONE[i % 3],
        true,
        STONE[(i + 1) % 3],
      );
      weed(k, x - Math.cos(b), y, z - Math.sin(b), 1.6, s);
    } else if (p < 0.46) {
      const b = a + TAU / 4;
      const l = Math.min(2.6, space + 0.4);
      fallen(
        k,
        [x - Math.cos(b) * l, y + 0.4, z - Math.sin(b) * l],
        [x + Math.cos(b) * l, y + 0.34, z + Math.sin(b) * l],
        0.46,
        s,
      );
    } else if (p < 0.6) arch(k, x, y, z, 2.1, 3.1, along, s, 0.8);
    else if (p < 0.78) {
      // A wall with its doorway, stepped down where the top of it has gone.
      const l = Math.min(5.4, space * 2);
      const h = 2.5;
      k.wall(
        along ? 'x' : 'z',
        x,
        z,
        l,
        h,
        [[0.3 * (hash(i, seed, 261) - 0.5), 1.9, 0, 2.1]],
        STONE[s % 3],
        y - 0.05,
        0.6,
        STONE[3],
      );
      for (const [u, w, hh] of [
        [-l / 2 + 0.7, 1.4, 1.1],
        [-l / 2 + 1.5, 1.3, 0.55],
      ])
        k.off(
          along ? w : 0.6,
          hh,
          along ? 0.6 : w,
          STONE[(s + 1) % 3],
          along ? x + u : x,
          y + h - 0.05,
          along ? z : z + u,
        );
      courses(
        k,
        along ? 's' : 'e',
        (along ? z : x) + 0.31,
        (along ? x : z) - l / 2,
        (along ? x : z) + l / 2,
        y + 0.2,
        y + 2.3,
        s,
        STONE,
        u => Math.abs(u - (along ? x : z)) < 1.5,
        2.2,
      );
      if (loots.length < 1 + +(r > 12) + +(r > 18)) loots.push(along ? [x, z + 1.1] : [x + 1.1, z]);
    } else if (p < 0.88) {
      for (const e of both) column(k, along ? x + e * 1.5 : x, y, along ? z : z + e * 1.5, 3.4, 0.4, s + e, true);
      k.off(along ? 4.3 : 0.9, 0.5, along ? 0.9 : 4.3, STONE[1], x, y + 3.4, z);
      k.off(along ? 4.6 : 1.2, 0.2, along ? 1.2 : 4.6, STONE[3], x, y + 3.9, z);
    } else if (p < 0.95) {
      statue(k, x, y, z, 3, s, Math.sign(-z) || 1);
    } else {
      for (let j = 0; j < 3; j++) k.off(2 - j * 0.5, 0.4, 2 - j * 0.5, STONE[j % 3], x, y + j * 0.4, z);
      coral(k, x, y + 1.2, z, 0.9, s);
    }
  }
  for (const [x, z] of loots) k.mark('loot', x, bed(x, z), z);
  // Stones, weed and coral between.
  for (let i = 0; i < r * 2.2 && k.boxes.length - from < 385; i++) {
    const q = (r - 0.5) * Math.sqrt(hash(i, seed, 262));
    const a = hash(i, seed, 263) * TAU;
    const x = q * Math.cos(a);
    const z = q * Math.sin(a);
    const y = bed(x, z);
    if (q < room + 0.3 || Math.abs(across ? z : x) < 1.6 || loots.some(l => Math.hypot(l[0] - x, l[1] - z) < 1))
      continue;
    if (i % 4 === 0) weed(k, x, y, z, 1 + 1.8 * hash(i, seed, 264), i + seed, 3);
    else if (i % 4 === 1) {
      coral(k, x, y, z, 0.5 + 0.6 * hash(i, seed, 265), i + seed);
    } else {
      const w = 0.5 + 0.8 * hash(i, seed, 266);
      k.deco(w, w * 0.5, w * 0.8, STONE[i % 3], x, y - 0.08, z, { ry: i, rz: 0.2 });
    }
  }
});

/**
 * A giant's statue lying on its side in the sand, 18 m by 9. The face comes first, to the west and looking south, under
 * a crown that has lost some of its rays. Then the shoulder, an arm crooked high enough to swim under,
 * and the hand, open and reaching up nearly 6 m, with room on the heel of it for whatever somebody laid there.
 */
piece('Landmarks', 'ground', 'Fallen colossus', {}, k => {
  const A = STONE[0];
  const B = STONE[1];
  const S = STONE[2];
  const L = STONE[3];
  const tilt = 0.82;
  const head = posed(k, [-3.35, 0.25, 0], tilt);
  const { put } = head;
  const F = 1.8;
  // The head, from the chin up.
  put(3.8, 4.8, 3.4, A, 0, 0, 0);
  head.solid(3.7, 4.7, 3.2, 0, 0.05, 0, 1.2);
  put(3.2, 0.9, 3, A, 0, 4.6, -0.1);
  put(4.1, 1.5, 2.6, B, 0, 3.1, -0.7);
  put(3.3, 0.5, 0.7, L, 0, 3.12, F);
  for (const s of both) {
    put(1.2, 0.2, 0.3, DARK, s * 0.86, 2.92, F);
    put(1.1, 0.6, 0.3, L, s * 0.86, 2.36, F);
    put(0.42, 0.44, 0.36, PATINA[1], s * 0.8, 2.44, F);
    put(0.18, 0.2, 0.42, DARK, s * 0.8, 2.56, F);
    put(1.24, 0.2, 0.44, A, s * 0.86, 2.2, F);
    put(0.9, 0.75, 0.3, L, s * 1.2, 1.4, F);
  }
  put(0.7, 1.7, 0.9, L, 0, 1.55, F + 0.1);
  put(1.04, 0.5, 0.76, L, 0, 1.4, F + 0.1);
  for (const s of both) put(0.2, 0.14, 0.5, DARK, s * 0.24, 1.36, F + 0.24);
  put(1.4, 0.26, 0.3, DARK, 0, 0.74, F);
  put(1.1, 0.2, 0.44, '#d8a99a', 0, 0.56, F);
  for (const s of both) put(1.05, 0.32, 0.56, WORN, s * 0.56, 1.02, F + 0.06, { rz: -s * 0.22 });
  // Its beard, in curls, and its hair. A starfish has settled on its cheek.
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 5 - j; i++)
      put(0.74, 0.84, 0.8, [S, WORN, B][(i + j) % 3], (i - (4 - j) / 2) * 0.8, -0.32 - j * 0.66, F - 0.3 - j * 0.12, {
        rz: 0.12 * (i % 2 ? 1 : -1),
      });
  }
  for (const s of both) {
    for (let j = 0; j < 5; j++) put(0.62, 0.8, 1, [WORN, S][j % 2], s * 1.9, 0.1 + j * 0.8, F - 0.7 - j * 0.1);
  }
  put(0.4, 1.1, 0.7, A, 2.1, 1.7, -0.1);
  put(0.2, 0.6, 0.4, S, 2.3, 1.9, -0.1);
  for (let i = 0; i < 5; i++) {
    const q = (i * TAU) / 5;
    put(0.2, 0.5, 0.14, CORAL[1], 1.32 - 0.26 * Math.sin(q), 1.52 + 0.26 * Math.cos(q), F + 0.18, { rz: q });
  }
  // The crown.
  put(4.2, 0.62, 3.8, GILT, 0, 4, 0);
  put(4.3, 0.16, 3.9, BRASSY, 0, 3.96, 0);
  for (let i = 0; i < 7; i++) {
    if (i === 1) continue;
    const x = (i - 3) * 0.62;
    const l = i === 5 ? 0.7 : 1.7;
    put(0.34, l, 0.4, GILT, x * 1.12, 4.55, 1.5, { rz: -x * 0.16 });
    if (l > 1) put(0.2, 0.5, 0.26, BRASSY, x * 1.12 + Math.sin(x * 0.16) * 1.1, 6.1, 1.5, { rz: -x * 0.16 });
  }
  for (const x of [-1.2, 0, 1.2]) put(0.44, 0.44, 0.2, x ? '#5fd6c8' : '#f2604f', x, 4.1, 1.86, { rz: 0.785 });
  beam(k, [-8.4, 0.12, 2.8], [-6.9, 0.2, 3.5], 0.34, 0.4, GILT);
  // Neck, shoulder and what shows of its chest, its cloak in folds.
  const neck = posed(k, [-2.6, -0.4, -0.3], 0.5);
  neck.put(2.6, 2.6, 2.4, B, 0.7, -0.6, 0);
  const body = posed(k, [-0.4, -1.2, -1], -0.14);
  body.put(4.4, 3.5, 4.6, A, -0.3, 0, 0);
  body.solid(4.2, 3.4, 4.4, -0.3, 0, 0, 1.5);
  body.put(3.4, 0.9, 3.8, L, -0.4, 3.2, 0);
  for (let i = 0; i < 6; i++) body.put(0.42, 3.7, 0.4, [S, B, L][i % 3], -2 + i * 0.72, -0.1, 2.36, { rz: 0.34 });
  body.put(4.6, 0.3, 0.5, PATINA[1], -0.3, 2.86, 2.4, { rz: -0.1 });
  body.put(1, 1, 0.4, GILT, -1.4, 2.5, 2.56, { rz: 0.785 });
  body.put(0.5, 0.5, 0.5, '#5fd6c8', -1.4, 2.74, 2.6, { rz: 0.785 });
  for (const [x, z, h] of [
    [2.1, -2.6, 1.6],
    [2.2, -1.4, 0.9],
    [1.9, -3.4, 0.7],
  ])
    k.off(0.9, h, 1, S, x, 0, z);
  // The arm: up from the shoulder to the elbow, and down from there to the wrist, with water under it.
  log(k, [0.5, 1.9, -0.4], [3.7, 3.75, -0.2], 1.75, A, false, B);
  log(k, [3.5, 3.85, -0.2], [6.9, 1.1, -0.2], 1.6, A, false, L);
  k.deco(1.7, 1.6, 1.6, L, 3.6, 3.1, -0.2, { rz: 0.4 });
  for (const [x, y, w, h] of [
    [1.2, 1.7, 1.2, 1.3],
    [2.1, 2.3, 1, 1.3],
    [3.55, 3.05, 1.9, 1.4],
    [4.8, 2.25, 1, 1.2],
    [5.6, 1.6, 0.9, 1.2],
    [6.3, 0.6, 0.9, 1.6],
  ])
    k.off(w, h, 1.3, S, x, y, -0.2, { hide: true });
  const cuff = posed(k, [6.05, 1.75, -0.2], -0.68);
  cuff.put(0.5, 1.9, 1.9, GILT, -0.2, -0.95, 0);
  cuff.put(0.2, 2, 2, BRASSY, -0.2, -1, 0);
  hanging(k, 's', 0.45, 2.7, 2.4, 2.9, 1.1, 1);
  barnacles(k, 's', 0.62, 4.9, 2.6, 0.7, 7, 3);
  // The hand. Fingers curl over the find on its heel.
  k.off(3, 1.7, 2, B, 7.4, -0.5, 0.1);
  k.deco(2.6, 0.06, 1.5, L, 7.5, 1.18, 0.2);
  k.deco(3.3, 0.8, 1.6, B, 7.4, -0.1, 0.05);
  k.off(2.9, 2.6, 0.8, A, 7.45, 1.2, -1.15);
  k.deco(2.4, 1.6, 0.3, L, 7.45, 1.6, -0.72);
  for (let i = 0; i < 4; i++) {
    const x = 6.38 + i * 0.72;
    const h = [1, 1.3, 1.24, 0.8][i];
    k.off(0.6, h, 0.66, [A, L][i % 2], x, 3.75, -1.1);
    k.deco(0.66, 0.16, 0.7, S, x, 3.7, -1.1);
    k.deco(0.54, h * 0.8, 0.58, [A, L][i % 2], x, 3.7 + h, -0.86, { rx: 0.52 });
    k.deco(0.3, 0.3, 0.1, L, x, 3.95 + h * 1.4, -0.98, { rx: 0.52 });
    k.off(0.5, h * 0.6, 0.5, S, x, 3.75 + h, -0.86, { hide: true });
  }
  k.deco(0.72, 0.3, 0.78, GILT, 7.82, 4.2, -1.1);
  k.deco(0.34, 0.34, 0.2, '#f2604f', 7.82, 4.18, -0.66, { rz: 0.785 });
  log(k, [6.15, 0.5, 1.05], [6.05, 2.1, 1.3], 0.74, A, true, B);
  log(k, [6.05, 2, 1.28], [6.55, 3, 1.02], 0.66, L, true, A);
  k.deco(1, 0.12, 0.1, S, 7.2, 2.6, -0.54, { rz: 0.3 });
  k.deco(1.5, 0.12, 0.1, S, 7.5, 2, -0.54, { rz: -0.16 });
  // Lost in the sand round it, and growing on it.
  drift(k, -0.6, 2.4, 4.6, 2.2, 0.7, 1);
  drift(k, -7.2, -1.6, 3, 4, 1.2, 2);
  drift(k, 0, -3.6, 5, 1.8, 1, 3);
  for (const [x, z, h] of [
    [-8.3, 1.6, 2.2],
    [-6.4, -2.6, 2.6],
    [2.7, 2.6, 1.6],
    [4.9, -2.2, 2.4],
    [8.6, 1.6, 1.4],
    [0.9, 3.6, 1.2],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 40));
  for (const [x, z, s] of [
    [-7.8, 3.6, 0.9],
    [-1.9, 3.7, 0.8],
    [4.2, 3.2, 0.7],
    [8.4, -3, 1],
    [3.2, -3, 0.8],
    [-3.4, -3.6, 1.1],
  ])
    coral(k, x, 0, z, s, Math.round(x * 7 + 60));
  coral(k, 0.1, 2.6, -1.6, 0.8, 8);
  coral(k, 3.5, 4.5, -0.3, 0.7, 5);
  for (let i = 0; i < 9; i++) {
    const x = -8 + 16 * hash(i, 1, 267);
    const z = (i % 2 ? 3.3 : -3.8) + 0.9 * hash(i, 2, 267);
    const w = 0.4 + 0.7 * hash(i, 3, 267);
    k.deco(w, w * 0.6, w, STONE[i % 4], x, -0.06, z, { ry: i, rx: 0.2 });
  }
  k.mark('loot', 7.6, 1.2, 0.2);
  k.mark('loot', 2.9, 0, 1.9);
});
