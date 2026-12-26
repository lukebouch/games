// What carries people about Splashdown's island and throws them across it. Whatever of it moves is drawn by the game
// (splashdown/rides/show.ts): cables and what runs on them, a cannon's barrel, a mushroom's cap, a geyser's water.
import { type Axis, C, type Kit, OUT, type Side, hash } from '../../../engine/kit.ts';
import { both, word } from '../../../engine/pieces/parts.ts';
import { num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import { rig } from './rig.ts';

const CREAM = '#fbf3df';
const SUN = '#ffc933';
const CORAL = '#ee4f3a';
const TEAL = '#1fae9f';
const GILT = '#e8b23c';
const INK = '#2b2f40';
const POLE = '#9a6238';
const POLE2 = '#74482b';
const PLANK = '#d09a5c';
const PLANK2 = '#b98148';
const STONE = '#c9c3b4';
const STONE2 = '#a29c90';
const STEEL2 = '#5f6878';
export type P3 = readonly [x: number, y: number, z: number];

/** Decoration: a beam from a to b, `w` across and `h` deep, turned to lie along the line between them. */
export function beam(k: Kit, a: P3, b: P3, w: number, h: number, c: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + 0.04, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
  });
}
/** As round as a few boxes get: `r` from its middle to its edge. */
export function disc(
  k: Kit,
  how: 'box' | 'off' | 'deco',
  r: number,
  h: number,
  c: string,
  x: number,
  y: number,
  z: number,
) {
  k[how](2 * r, h, 0.84 * r, c, x, y, z);
  k[how](0.84 * r, h, 2 * r, c, x, y, z);
  k[how](1.5 * r, h, 1.5 * r, c, x, y, z);
}
/** Decoration: a wheel standing up, its axle along an axis. */
export function hoop(k: Kit, ax: Axis, r: number, t: number, c: string, x: number, y: number, z: number, n = 4) {
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / n;
    const l = 2 * r * Math.cos(Math.PI / 2 / n);
    const w = 2 * r * Math.sin(Math.PI / 2 / n);
    if (ax === 'x') k.deco(t, w, l, c, x, y - w / 2, z, { rx: a });
    else k.deco(l, w, t, c, x, y - w / 2, z, { rz: a });
  }
}
/** A railing to see and shoot through, from a to b along an axis: only its bars stop anyone. */
export function bars(k: Kit, ax: Axis, at: number, y: number, a: number, b: number, c = CREAM, c2 = POLE) {
  if (b - a < 0.1) return;
  const put = (how: 'off' | 'deco', l: number, h: number, t: number, col: string, u: number, v: number) =>
    ax === 'x' ? k[how](l, h, t, col, u, v, at) : k[how](t, h, l, col, at, v, u);
  const n = Math.max(1, Math.round((b - a) / 1.3));
  put('off', b - a, 0.12, 0.14, c, (a + b) / 2, y + 0.88);
  put('off', b - a, 0.09, 0.08, c2, (a + b) / 2, y + 0.45);
  for (let i = 0; i <= n; i++) put('deco', 0.12, 0.98, 0.12, c2, a + 0.06 + ((b - a - 0.12) * i) / n, y);
}
/** Steps with daylight under them, each `rise` over the last. x, z is the middle of the lowest. */
function flight(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  n: number,
  dir: Side,
  rise: number,
  run: number,
  c: string,
) {
  const [i, j] = OUT[dir];
  for (let q = 0; q < n; q++)
    k.box(
      i ? run + 0.02 : w,
      Math.min(rise + 0.14, rise * (q + 1)),
      i ? w : run + 0.02,
      q % 2 ? c : PLANK,
      x + i * q * run,
      y + rise * (q + 1) - Math.min(rise + 0.14, rise * (q + 1)),
      z + j * q * run,
    );
  const top = y + rise * n;
  const a: P3 = [x - (i * run) / 2, y, z - (j * run) / 2];
  const b: P3 = [x + i * (n - 0.5) * run, top, z + j * (n - 0.5) * run];
  for (const s of both) {
    const X = j ? s * (w / 2 + 0.02) : 0;
    const Z = i ? s * (w / 2 + 0.02) : 0;
    beam(k, [a[0] + X, a[1] + 0.05, a[2] + Z], [b[0] + X, b[1] + 0.05 - rise * 0.4, b[2] + Z], 0.1, 0.34, POLE2);
    beam(k, [a[0] + X, a[1] + rise + 0.95, a[2] + Z], [b[0] + X, b[1] + 0.95, b[2] + Z], 0.1, 0.1, CREAM);
    for (let q = 0; q < n; q += 3)
      k.deco(0.1, 0.95, 0.1, POLE2, x + i * q * run + X, y + rise * (q + 1), z + j * q * run + Z);
  }
}
/** Little flags on a string that sags from a to b. */
export function bunting(k: Kit, a: P3, b: P3, sag = 0.3, cs: readonly string[] = [CORAL, SUN, TEAL, CREAM]) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(2, Math.round(l / 0.5));
  const ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  const at = (u: number): P3 => [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u - 4 * sag * u * (1 - u),
    a[2] + (b[2] - a[2]) * u,
  ];
  for (let i = 0; i < 4; i++) beam(k, at(i / 4), at((i + 1) / 4), 0.03, 0.03, INK);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    k.deco(0.24, 0.24, 0.03, cs[i % cs.length], x, y - 0.3, z, { ry, rz: Math.PI / 4, breeze: 0.4 });
  }
}
/** A long pennant flying from a mast, away from it along x or z. */
function pennant(k: Kit, x: number, y: number, z: number, i: number, j: number, c: string, s = 1) {
  for (const [q, [l, h]] of (
    [
      [0.7, 0.95],
      [0.65, 0.7],
      [0.6, 0.42],
      [0.4, 0.2],
    ] as const
  ).entries()) {
    const u = ([0.35, 1.02, 1.64, 2.12][q] + 0.08) * s;
    k.deco(
      i ? l * s : 0.06,
      h * s,
      i ? 0.06 : l * s,
      q % 2 ? CREAM : c,
      x + i * u,
      y - (h * s) / 2 + q * 0.03,
      z + j * u,
      { breeze: 0.4 + q * 0.2 },
    );
  }
}
/** A mast with a gold ball on it. */
function mast(k: Kit, x: number, y0: number, z: number, y1: number) {
  k.off(0.22, y1 - y0, 0.22, CREAM, x, y0, z);
  for (let y = y0 + 0.5; y < y1 - 0.4; y += 1) k.deco(0.25, 0.34, 0.25, CORAL, x, y, z);
  k.deco(0.34, 0.34, 0.34, GILT, x, y1, z);
  k.deco(0.2, 0.46, 0.2, GILT, x, y1 - 0.06, z);
}
/** Hanging points all along an edge, in two colours. */
function scallops(k: Kit, ax: Axis, at: number, y: number, a: number, b: number, c: string, h = 0.42) {
  const n = Math.round((b - a) / 0.44);
  const w = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const u = a + (i + 0.5) * w;
    const col = i % 2 ? CREAM : c;
    const t = i % 2 ? h : h + 0.1;
    if (ax === 'x') k.deco(w, t, 0.08, col, u, y - t, at);
    else k.deco(0.08, t, w, col, at, y - t, u);
  }
}

/**
 * A tower with a ladder up and a zip line from its top to a spot `x`, `y`, `z` from its foot. 5 m by 5, the line going
 * off to the south.
 */
piece(
  'Getting about',
  'ground',
  'Zip tower',
  { h: num(9, 4, 20, 0.5), x: num(0, -400, 400), y: num(0, -60, 60), z: num(60, -400, 400) },
  (k, { h, x, y, z }) => {
    const W = 2.2;
    const L = 1.9;
    for (const s of both) {
      for (const q of both) {
        k.footing(0.8, 0.3, 0.8, STONE, s * L, 0, q * L);
        k.off(0.36, h - 0.3, 0.36, POLE, s * L, 0, q * L);
        for (const [t, c] of [
          [1.25, CORAL],
          [1.6, CREAM],
          [1.95, CORAL],
        ] as const) {
          if (h > 5) k.deco(0.42, 0.35, 0.42, c, s * L, h - 0.3 - t, q * L);
        }
      }
    }
    // Braced all the way up but for the first bay, which is there to be walked through.
    const n = Math.max(2, Math.round(h / 3));
    const b = (h - 0.3) / n;
    for (let i = 1; i < n; i++) {
      for (const s of both) {
        const y0 = i * b;
        const y1 = Math.min(h - 0.35, y0 + b);
        k.off(2 * L, 0.2, 0.16, POLE2, 0, y0 - 0.1, s * L);
        k.off(0.16, 0.2, 2 * L, POLE2, s * L, y0 - 0.1, 0);
        beam(k, [-L, y0, s * L], [L, y1, s * L], 0.1, 0.16, PLANK2);
        beam(k, [L, y0, s * L], [-L, y1, s * L], 0.1, 0.16, PLANK2);
        beam(k, [s * L, y0, -L], [s * L, y1, L], 0.1, 0.16, PLANK2);
        beam(k, [s * L, y0, L], [s * L, y1, -L], 0.1, 0.16, PLANK2);
      }
    }
    for (const s of both) {
      for (const q of both) {
        beam(k, [s * L, b * 0.5, q * L], [s * (L - 0.9), b - 0.1, q * L], 0.14, 0.14, PLANK2);
        beam(k, [s * L, b * 0.5, q * L], [s * L, b - 0.1, q * (L - 0.9)], 0.14, 0.14, PLANK2);
      }
    }
    // The deck, with the way off the front of it painted on.
    k.box(2 * W, 0.3, 2 * W, PLANK, 0, h - 0.3, 0);
    for (let i = -4; i <= 4; i++) k.deco(0.04, 0.02, 2 * W, POLE2, i * 0.49, h, 0);
    for (let i = 0; i < 8; i++) k.deco(0.55, 0.03, 0.36, i % 2 ? SUN : INK, (i - 3.5) * 0.55, h, W - 0.18);
    k.deco(0.34, 0.03, 1.5, SUN, 0, h, -0.6);
    for (let i = 0; i < 4; i++) k.deco(1.3 - i * 0.34, 0.03, 0.2, SUN, 0, h, 0.25 + i * 0.2);
    for (const s of both) {
      scallops(k, 'z', s * (W + 0.04), h - 0.02, -W, W, CORAL);
      bars(k, 'z', s * (W - 0.08), h, -W, W - 0.3);
      bars(k, 'x', 0.08 - W, h, s > 0 ? 0.65 : -W, s > 0 ? W : -0.65);
    }
    scallops(k, 'x', W + 0.04, h - 0.02, -W, W, CORAL);
    for (const s of both) scallops(k, 'x', -W - 0.04, h - 0.02, s > 0 ? 0.6 : -W, s > 0 ? W : -0.6, CORAL);
    k.ladder(0, -W, 0, h, 'n');
    // What holds the cable: two striped masts, a beam between them and the wheel it is made fast to.
    for (const s of both) {
      mast(k, s * 1.55, h, 1.5, h + 6.2);
      pennant(k, s * 1.55, h + 5.5, 1.5, s, 0, s > 0 ? CORAL : TEAL, 1.15);
      beam(k, [s * 1.55, h + 2.1, 1.5], [s * 0.7, h + 3, 1.5], 0.16, 0.16, POLE);
      beam(k, [s * 1.55, h + 3.1, 1.45], [s * 2, h + 0.95, -2], 0.05, 0.05, STEEL2);
      k.off(0.2, 2.3, 0.2, POLE, s * 2.05, h, -2.05);
      k.deco(0.3, 0.12, 0.3, GILT, s * 2.05, h + 2.3, -2.05);
      bunting(k, [s * 2.05, h + 2.2, -2.05], [s * 1.55, h + 4, 1.5], 0.35);
    }
    k.off(3.7, 0.36, 0.36, POLE, 0, h + 2.96, 1.5);
    k.deco(3.8, 0.1, 0.42, GILT, 0, h + 3.32, 1.5);
    k.deco(3, 1.24, 0.16, CORAL, 0, h + 3.5, 1.5);
    k.deco(2.76, 1, 0.22, CREAM, 0, h + 3.62, 1.5);
    for (const s of both) word(k, 'ZIP', 0, h + 4.02, 1.5 + s * 0.12, 0.15, INK, s);
    bunting(k, [-1.55, h + 5.9, 1.5], [1.55, h + 5.9, 1.5], 0.5);
    k.deco(0.16, 0.5, 0.4, STEEL2, 0, h + 2.62, 1.36);
    hoop(k, 'x', 0.24, 0.1, SUN, 0, h + 2.66, 1.36);
    // Helmets for those who are careful, hung along the rail.
    for (const [i, c] of [CORAL, SUN, TEAL, C.blue].entries()) {
      k.deco(0.26, 0.2, 0.3, c, -W + 0.3, h + 0.68, -1.5 + i * 0.45);
      k.deco(0.08, 0.05, 0.3, c, -W + 0.46, h + 0.68, -1.5 + i * 0.45);
      k.deco(0.27, 0.05, 0.08, CREAM, -W + 0.3, h + 0.84, -1.5 + i * 0.45);
    }
    k.deco(1.5, 0.46, 0.08, CREAM, 1.36, 1.5, -L - 0.22);
    word(k, 'HOLD ON', 1.36, 1.71, -L - 0.27, 0.05, INK, -1, {}, 0.04);
    k.bracket(1.95, h + 1.8, -2.05, 'w');
    k.mark('zip', 0, h, 1.5, { to: [x, y, z] });
  },
);

/** Where a zip line comes down: a mat and a post. 4 m by 6. */
piece('Getting about', 'ground', 'Zip landing', {}, k => {
  // Low enough at every side to run straight over, whichever way they come in.
  k.box(3.1, 0.3, 5.4, '#2f7de0', 0, 0, 0);
  k.deco(3.16, 0.1, 5.46, CREAM, 0, 0.1, 0);
  for (const z of [-1.35, 0, 1.35]) k.deco(3.12, 0.32, 0.05, '#235fae', 0, 0, z);
  disc(k, 'deco', 1.3, 0.02, CREAM, 0, 0.3, 0);
  disc(k, 'deco', 1, 0.035, CORAL, 0, 0.3, 0);
  disc(k, 'deco', 0.66, 0.05, CREAM, 0, 0.3, 0);
  disc(k, 'deco', 0.34, 0.065, SUN, 0, 0.3, 0);
  for (const s of both) {
    k.footing(0.7, 0.35, 0.9, STONE, s * 1.85, 0, 0);
    mast(k, s * 1.85, 0, 0, 6.2);
    pennant(k, s * 1.85, 5.5, 0, s, 0, s > 0 ? SUN : CORAL, 1.1);
    for (const q of both) {
      beam(k, [s * 1.85, 2.9, 0], [s * 1.85, 0.1, q * 1.7], 0.14, 0.14, POLE);
      k.footing(0.4, 0.2, 0.5, STONE2, s * 1.85, 0, q * 1.75);
      for (const [i, c] of [INK, CREAM].entries()) {
        k.box(0.62, 0.22, 0.62, c, s * 1.72, i * 0.22, q * 2.65);
        k.deco(0.3, 0.02, 0.3, '#15171f', s * 1.72, 0.44, q * 2.65);
      }
    }
    beam(k, [s * 1.85, 2.2, 0], [s * 1.05, 2.98, 0], 0.14, 0.14, POLE);
  }
  k.off(4.1, 0.34, 0.34, POLE, 0, 2.94, 0);
  k.deco(4.2, 0.1, 0.4, GILT, 0, 3.28, 0);
  k.deco(0.16, 0.44, 0.4, STEEL2, 0, 2.6, 0);
  hoop(k, 'x', 0.24, 0.1, SUN, 0, 2.66, 0);
  bunting(k, [-1.85, 5.9, 0], [1.85, 5.9, 0], 0.55);
  bunting(k, [-1.85, 4.6, 0], [1.85, 4.6, 0], 0.5, [TEAL, CREAM, CORAL, SUN]);
  k.bracket(1.74, 2.2, 0, 'w');
});

/** What a station's machine room holds, `h` high under its deck: what turns the cable, with its big flywheel. */
function machines(k: Kit, h: number) {
  k.off(2.6, 0.3, 1.9, STONE2, -1.6, 0, 0.4);
  k.off(1.4, 1.1, 1.2, TEAL, -2, 0.3, 0.4);
  k.deco(1.5, 0.16, 1.3, '#178277', -2, 1.4, 0.4);
  for (let i = -2; i <= 2; i++) k.deco(0.1, 0.8, 1.3, '#178277', -2 + i * 0.26, 0.45, 0.4);
  k.off(0.5, 1.5, 0.3, STEEL2, -0.7, 0.3, 0.4);
  k.moving({ kind: 'clock', x: -0.7, y: 1.75, z: 0.75, yaw: 0, period: 5 }, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(0.76, 0.2, 0.16, CORAL, -0.7 + 0.85 * Math.cos(a), 1.65 + 0.85 * Math.sin(a), 0.75, {
        rz: a + Math.PI / 2,
      });
    }
    for (const a of [0, Math.PI / 2]) k.deco(1.7, 0.12, 0.12, CREAM, -0.7, 1.69, 0.75, { rz: a });
    k.deco(0.3, 0.3, 0.3, GILT, -0.7, 1.6, 0.76);
  });
  k.off(0.5, 1.7, 1.5, '#3c4a5c', 3.1, 0, 0.6);
  for (let i = 0; i < 6; i++)
    k.deco(
      0.05,
      0.2,
      0.2,
      i % 3 ? CREAM : CORAL,
      2.83,
      1.25 - (i % 2) * 0.35,
      0.15 + (i >> 1) * 0.45,
      i % 3 ? {} : { glow: true },
    );
  k.crate(2.5, -2.9, 1.1, 0);
  k.crate(-2.7, -2.8, 1.2, 0);
  k.hang(0.8, h, -0.8);
}

/**
 * A station of the cable car, its floor `h` up, and the car's way on to the next at `x`, `y`, `z` from here. 10 m by
 * 10.
 */
piece(
  'Getting about',
  'ground',
  'Cable station',
  { h: num(3, 0, 12, 0.5), x: num(0, -600, 600), y: num(0, -80, 80), z: num(100, -600, 600) },
  (k, v) => {
    // The cars stand either side of the middle, 0.9 to 3.4 m from it, and come and go through the open ends.
    const h = Math.max(0.3, v.h);
    const X = 3.9;
    const Z = 4.2;
    const PX = 3.75;
    const PZ = 4;
    const top = h + 4.75;
    const two = h > 7;
    const room = Math.min(h - 0.3, 3.4);
    const hall = h >= 2.8;
    if (!hall) {
      k.footing(2 * X, h - 0.05, 2 * Z, STONE, 0, 0, 0);
      if (h > 0.8) {
        for (let i = 0; i < 22; i++) {
          const s = i % 2 ? 1 : -1;
          const end = i % 4 > 1;
          const u = hash(i, 5, 31) - 0.5;
          const w = 0.6 + 0.5 * hash(i, 6, 31);
          const y = Math.floor((hash(i, 7, 31) * (h - 0.6)) / 0.35) * 0.35 + 0.05;
          if (end) k.deco(w, 0.3, 0.06, STONE2, u * 7, y, s * (Z + 0.01));
          else k.deco(0.06, 0.3, w, STONE2, s * (X + 0.01), y, u * 7.6);
        }
      }
    } else {
      // A stone engine house to walk through, and above it, if it is a tall one, a trestle.
      for (const s of both) {
        k.wall(
          'x',
          0,
          s * (Z - 0.3),
          2 * X - 0.2,
          room,
          [
            [0, 1.9, 0, 2.3],
            [-2.5, 1.1, 1.1, 2.1],
            [2.5, 1.1, 1.1, 2.1],
          ],
          STONE,
          0,
          0.4,
          POLE2,
        );
        k.wall(
          'z',
          s * (X - 0.3),
          0,
          2 * Z - 1,
          room,
          [
            [-1.8, 1.1, 1.1, 2.1],
            [1.8, 1.1, 1.1, 2.1],
          ],
          STONE,
          0,
          0.4,
          POLE2,
        );
      }
      for (let i = 0; i < 30; i++) {
        const s = i % 2 ? 1 : -1;
        const w = 0.55 + 0.5 * hash(i, 2, 33);
        const y = [0.1, 0.45, 2.35, 2.7][(i >> 1) & 3];
        const u = (hash(i, 1, 33) - 0.5) * 7.2;
        if (y + 0.3 > room) continue;
        if (i % 3) k.deco(0.06, 0.28, w, i % 4 ? STONE2 : '#d8d2c4', s * (X - 0.09), y, u);
        else if (Math.abs(u) > 1.6) k.deco(w, 0.28, 0.06, STONE2, u, y, s * (Z - 0.09));
      }
      k.footing(2 * X + 0.1, 0.12, 2 * Z + 0.1, STONE2, 0, -0.1, 0);
      machines(k, room);
      if (room < h - 0.4) {
        k.off(2 * X, 0.25, 2 * Z, POLE2, 0, room, 0);
        k.deco(2 * X + 0.2, 0.12, 2 * Z + 0.2, CORAL, 0, room + 0.2, 0);
        const y0 = room + 0.25;
        const n = Math.max(1, Math.round((h - y0) / 3.6));
        const b = (h - 0.3 - y0) / n;
        for (const s of both) {
          for (const q of [-1, 0, 1]) k.off(0.4, h - 0.3 - y0, 0.4, POLE, s * (X - 0.4), y0, q * (Z - 0.4));
        }
        for (let i = 0; i < n; i++) {
          for (const s of both) {
            const a = y0 + i * b;
            const c = a + b;
            if (i) {
              k.off(2 * X, 0.24, 0.2, POLE2, 0, a, s * (Z - 0.4));
              k.off(0.2, 0.24, 2 * Z, POLE2, s * (X - 0.4), a, 0);
            }
            beam(k, [-X + 0.4, a, s * (Z - 0.4)], [X - 0.4, c, s * (Z - 0.4)], 0.14, 0.2, PLANK2);
            beam(k, [X - 0.4, a, s * (Z - 0.4)], [-X + 0.4, c, s * (Z - 0.4)], 0.14, 0.2, PLANK2);
            for (const q of both) {
              beam(k, [s * (X - 0.4), a, 0], [s * (X - 0.4), c, q * (Z - 0.4)], 0.14, 0.2, PLANK2);
              beam(k, [s * (X - 0.4), a, q * (Z - 0.4)], [s * (X - 0.4), c, 0], 0.14, 0.2, PLANK2);
            }
          }
        }
      }
    }
    // The deck: a platform down the middle, edged in yellow, with a bay for a car on each side.
    k.box(2 * X, h > 0.4 ? 0.3 : 0.05, 2 * Z, PLANK, 0, h - (h > 0.4 ? 0.3 : 0.05), 0);
    for (const s of both) {
      k.deco(2.44, 0.02, 2 * Z, '#8f6a42', s * 2.14, h, 0);
      for (let i = -6; i <= 6; i++) k.deco(2.44, 0.03, 0.05, POLE2, s * 2.14, h, i * 0.65);
      k.deco(0.16, 0.04, 2 * Z, SUN, s * 0.84, h, 0);
      k.deco(2 * X + 0.1, 0.32, 0.08, CORAL, 0, h - 0.31, s * (Z + 0.02));
      k.deco(0.08, 0.32, 2 * Z + 0.1, CORAL, s * (X + 0.02), h - 0.31, 0);
      bars(k, 'x', s * (Z - 0.1), h, -0.75, 0.75);
      // Posts hold the roof up clear of the bays.
      for (const q of both) {
        k.off(0.3, top - h, 0.3, POLE, s * PX, h, q * PZ);
        for (const [i, j] of [
          [0, -q],
          [-s, 0],
        ])
          beam(k, [s * PX, top - 1.1, q * PZ], [s * PX + i * 0.7, top - 0.1, q * PZ + j * 0.9], 0.18, 0.18, POLE2);
        k.deco(0.42, 0.3, 0.42, STONE, s * PX, h, q * PZ);
      }
    }
    // Up the east side, and for a tall one across the back and on up the west.
    const run = 0.6;
    const rise = 0.5;
    if (!two) {
      const n = Math.max(1, Math.ceil(h / rise - 1e-6));
      const end = -3.3;
      if (h > 0.55) flight(k, X + 0.55, 0, end + (n - 1) * run, 1.1, n, 'n', h / n, run, PLANK2);
      if (h > 0.55) {
        bars(k, 'z', X - 0.08, h, end + 0.6, PZ);
        bars(k, 'z', 0.08 - X, h, -PZ, PZ);
      }
      if (h > 2.4) {
        for (const q of [end + 0.2, end + n * run * 0.45])
          k.off(0.24, h - ((q - end) / run) * (h / n) - 0.6, 0.24, POLE, X + 1, 0, q);
      }
    } else {
      const n = Math.ceil(h / 2 / rise - 1e-6);
      const r = h / 2 / n;
      const m = h / 2;
      const a = -3.75;
      flight(k, X + 0.55, 0, a + (n - 1) * run, 1.1, n, 'n', r, run, PLANK2);
      k.box(2 * X + 2.2, 0.24, 0.95, PLANK, 0, m - 0.24, -4.52);
      bars(k, 'x', -4.92, m, -X - 1.1, X + 1.1);
      bars(k, 'z', X + 1.04, m, -4.9, a - 0.3);
      bars(k, 'z', -X - 1.04, m, -4.9, a - 0.3);
      flight(k, -X - 0.55, m, a, 1.1, n, 's', r, run, PLANK2);
      for (const s of both) {
        k.off(0.24, m - 0.24, 0.24, POLE, s * (X + 0.95), 0, -4.8);
        k.off(0.24, m - 0.24, 0.24, POLE, s * 1.5, 0, -4.8);
      }
      k.off(0.24, h * 0.72 - 0.4, 0.24, POLE, -X - 0.95, 0, a + n * run * 0.55);
      bars(k, 'z', X - 0.08, h, -PZ, PZ);
      const gap = a + (n - 1) * run;
      bars(k, 'z', 0.08 - X, h, -PZ, gap - 0.6);
      bars(k, 'z', 0.08 - X, h, gap + 0.6, PZ);
    }
    // The ticket window stands at the front of the platform, somebody always in it.
    k.off(1.5, 1, 1.3, CORAL, 0, h, 3.4);
    k.deco(1.56, 0.1, 1.36, CREAM, 0, h + 0.5, 3.4);
    k.off(1.5, 1.5, 0.2, CREAM, 0, h + 1, 3.4);
    for (const s of both) k.off(0.16, 1.5, 1.3, CREAM, s * 0.67, h + 1, 3.4);
    for (const s of both) {
      const f = 3.4 + s * 0.65;
      k.deco(1.24, 0.08, 0.4, POLE, 0, h + 1, f + s * 0.1);
      k.deco(1.2, 0.3, 0.1, CREAM, 0, h + 2.2, f - s * 0.05);
      // An awning over it.
      for (let i = 0; i < 5; i++)
        k.deco(0.34, 0.08, 0.7, i % 2 ? CREAM : CORAL, (i - 2) * 0.34, h + 2.2, f + s * 0.28, { rx: s * 0.42 });
      k.deco(0.42, 0.4, 0.3, s > 0 ? '#2f7de0' : TEAL, 0.1 * s, h + 1.02, 3.4 + s * 0.3);
      k.deco(0.36, 0.34, 0.3, '#f2b98c', 0.1 * s, h + 1.42, 3.4 + s * 0.3);
      k.deco(0.44, 0.1, 0.42, INK, 0.1 * s, h + 1.74, 3.4 + s * 0.33);
      k.deco(0.36, 0.12, 0.3, CORAL, 0.1 * s, h + 1.82, 3.4 + s * 0.3);
      for (const e of both) k.deco(0.05, 0.07, 0.03, INK, 0.1 * s + e * 0.09, h + 1.58, 3.4 + s * 0.46);
      k.deco(0.18, 0.04, 0.03, '#a8503a', 0.1 * s, h + 1.49, 3.4 + s * 0.46);
      k.deco(1.6, 0.42, 0.12, INK, 0, h + 2.55, f + s * 0.02);
      word(k, 'TICKETS', 0, h + 2.74, f + s * 0.1, 0.05, SUN, s, {}, 0.04);
    }
    k.off(1.6, 0.14, 1.5, POLE2, 0, h + 2.42, 3.4);
    // When the next one goes, on a post at the far end.
    k.off(0.24, 2.6, 0.24, POLE, 0, h, -3.8);
    k.deco(1.1, 0.9, 0.12, INK, 0, h + 1.45, -3.66);
    k.deco(1.2, 0.1, 0.16, GILT, 0, h + 2.35, -3.66);
    for (let i = 0; i < 4; i++) {
      k.deco(0.5, 0.07, 0.03, CREAM, -0.18, h + 2.12 - i * 0.18, -3.59);
      k.deco(0.2, 0.07, 0.03, SUN, 0.3, h + 2.12 - i * 0.18, -3.59);
    }
    k.deco(0.34, 0.3, 0.34, GILT, 0, h + 2.6, -3.8, { voice: 'bell' });
    // The roof, its ends open to the cable and lettered.
    for (const s of both) {
      k.off(0.34, 0.34, 2 * PZ + 0.6, POLE2, s * PX, top - 0.34, 0);
      k.off(2 * PX + 0.6, 0.34, 0.34, POLE2, 0, top - 0.34, s * PZ);
    }
    const E = 4.85;
    const RED = '#d8432e';
    const RED2 = '#bf3725';
    for (let i = 0; i < 5; i++) {
      const w = 5 - i * 0.98;
      k.off(2 * w, 0.46, 2 * E, i % 2 ? RED2 : RED, 0, top + i * 0.44, 0);
      for (const s of both) {
        k.deco(2 * w + 0.08, 0.16, 0.14, CREAM, 0, top + i * 0.44 + 0.34, s * (E + 0.02));
        k.deco(0.14, 0.16, 2 * E + 0.2, CREAM, s * (w + 0.01), top + i * 0.44 + 0.34, 0);
        for (let j = -4; j <= 4; j++) k.deco(0.06, 0.05, 0.9, RED2, s * (w - 0.5), top + i * 0.44 + 0.45, j * 1.05);
      }
    }
    for (const s of both) {
      k.deco(7.2, 1.16, 0.16, CREAM, 0, top + 0.12, s * (E + 0.08));
      k.deco(6.9, 0.9, 0.2, INK, 0, top + 0.25, s * (E + 0.1));
      word(k, 'CABLE CAR', 0, top + 0.62, s * (E + 0.22), 0.15, SUN, s);
    }
    // The house for the top of the wheel, with louvres, a vane and a flag to find it by.
    k.off(2, 1.3, 2.4, CREAM, 0, top + 2.1, 0);
    for (const s of both) {
      for (let i = 0; i < 4; i++) {
        k.deco(0.06, 0.1, 1.7, INK, s * 1.01, top + 2.42 + i * 0.22, 0, { rz: s * 0.5 });
        k.deco(1.3, 0.1, 0.06, INK, 0, top + 2.42 + i * 0.22, s * 1.21, { rx: -s * 0.5 });
      }
    }
    k.off(2.6, 0.3, 3, RED, 0, top + 3.4, 0);
    k.off(1.7, 0.3, 2, RED2, 0, top + 3.7, 0);
    k.off(0.8, 0.3, 1, RED, 0, top + 4, 0);
    mast(k, 0, top + 4.2, 0, top + 7.4);
    pennant(k, 0, top + 6.8, 0, 1, 0, SUN, 1.3);
    k.bracket(-PX + 0.15, h + 2.4, -PZ, 'e');
    k.bracket(PX - 0.15, h + 2.4, PZ, 'w');
    k.mark('cable', 0, h, 0, { to: [v.x, v.y, v.z] });
  },
);

/** Something five-pointed enough, flat against a face that looks along an axis. */
function star(k: Kit, ax: Axis, x: number, y: number, z: number, r: number, c = SUN) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    if (ax === 'x') k.deco(0.05, 0.62 * r, 1.9 * r, c, x, y - 0.31 * r, z, { rx: a });
    else k.deco(1.9 * r, 0.62 * r, 0.05, c, x, y - 0.31 * r, z, { rz: a });
  }
}
/**
 * A cannon to climb into, which shoots whoever is in it to a spot `x`, `y`, `z` from here. 5 m by 7, pointing south.
 */
piece(
  'Getting about',
  'ground',
  'Circus cannon',
  { x: num(0, -400, 400), y: num(0, -60, 60), z: num(90, -400, 400) },
  (k, { x, y, z }) => {
    const NAVY = '#2a3f8f';
    const RED = '#e2382f';
    // A ring to stand it in, painted like a drum.
    disc(k, 'box', 2.45, 0.3, NAVY, 0, 0, 1.05);
    for (const [w, d] of [
      [4.92, 2.08],
      [2.08, 4.92],
      [3.7, 3.7],
    ]) {
      k.deco(w, 0.08, d, SUN, 0, 0.23, 1.05);
      k.deco(w, 0.07, d, SUN, 0, 0, 1.05);
    }
    disc(k, 'deco', 2.05, 0.03, RED, 0, 0.3, 1.05);
    disc(k, 'deco', 1.75, 0.045, CREAM, 0, 0.3, 1.05);
    // Its carriage: a cheek on each side, wheels, and a tail to stand on.
    for (const s of both) {
      k.off(0.3, 1, 2.6, RED, s * 0.98, 0.3, 1.7);
      k.off(0.3, 0.55, 1.3, RED, s * 0.98, 1.3, 1.95);
      k.deco(0.34, 0.12, 2.7, SUN, s * 0.98, 1.22, 1.7);
      k.deco(0.34, 0.12, 1.4, SUN, s * 0.98, 1.8, 1.95);
      k.deco(0.34, 0.12, 2.7, SUN, s * 0.98, 0.42, 1.7);
      star(k, 'x', s * 1.15, 0.86, 0.75, 0.22);
      // The wheels, gold on red.
      const w = s * 1.56;
      const a0 = 1.42;
      k.off(0.34, 2, 0.9, RED, w, a0 - 1.12, 1.95);
      k.off(0.34, 0.9, 2, RED, w, a0 - 0.45, 1.95);
      hoop(k, 'x', 1.14, 0.4, RED, w, a0, 1.95, 6);
      hoop(k, 'x', 0.92, 0.46, SUN, w, a0, 1.95, 6);
      hoop(k, 'x', 0.8, 0.5, NAVY, w, a0, 1.95, 6);
      for (let i = 0; i < 4; i++) k.deco(0.56, 0.17, 1.66, CREAM, w, a0 - 0.085, 1.95, { rx: (i * Math.PI) / 4 });
      k.deco(0.7, 0.5, 0.5, SUN, w, a0 - 0.25, 1.95, { rx: Math.PI / 4 });
      k.deco(0.78, 0.26, 0.26, RED, w, a0 - 0.13, 1.95);
      // What the barrel turns on.
      k.deco(0.5, 0.42, 0.42, SUN, s * 1.02, 1.74, 1.95, { rx: Math.PI / 4 });
    }
    k.off(1.7, 0.7, 1.2, NAVY, 0, 0.3, 2.2);
    // Three steps up at the back, onto the tail, in line with the barrel.
    k.box(1.8, 0.4, 2.4, RED, 0, 0, -1.6);
    k.box(1.8, 0.4, 1.8, RED, 0, 0.4, -1.3);
    k.box(1.8, 0.4, 1.4, RED, 0, 0.8, -0.35);
    for (const [i, [y0, z0]] of (
      [
        [0.4, -2.8],
        [0.8, -2.2],
        [1.2, -1.05],
      ] as const
    ).entries()) {
      k.deco(1.86, 0.1, 0.12, SUN, 0, y0 - 0.1, z0);
      k.deco(1.5, 0.03, i > 1 ? 1.3 : 0.5, i > 1 ? NAVY : CREAM, 0, y0, z0 + (i > 1 ? 0.7 : 0.33));
    }
    star(k, 'z', 0, 0.2, -2.82, 0.16);
    for (const s of both) {
      // A way in between two striped poles, with a sign over it.
      mast(k, s * 1.05, 0, -2.75, 3.5);
      pennant(k, s * 1.05, 3.1, -2.75, s, 0, s > 0 ? SUN : RED, 0.62);
      beam(k, [s * 0.98, 1.05, -2.7], [s * 0.98, 1.95, -1], 0.08, 0.1, SUN);
      k.deco(0.1, 1, 0.1, SUN, s * 0.98, 1, -1);
      // Shot for it, though it hardly needs any.
      for (const [i, j, y0] of [
        [0, 0, 0.3],
        [0.46, 0, 0.3],
        [0.23, 0.02, 0.68],
      ]) {
        const r = 0.42;
        k.deco(r, r, r, y0 > 0.4 ? SUN : INK, s * 1.75, y0, 0.15 + i, { ry: 0.3 + j });
      }
    }
    k.deco(2.5, 0.85, 0.14, SUN, 0, 2.62, -2.75);
    k.deco(2.3, 0.65, 0.2, RED, 0, 2.72, -2.75);
    for (const s of both) word(k, 'BOOM', 0, 2.98, -2.75 + s * 0.12, 0.1, CREAM, s);
    k.mark('cannon', 0, 1.2, 0, { to: [x, y, z] });
  },
);

const CAPS = ['red', 'gold', 'violet', 'teal'] as const;
/** A mushroom that throws whoever lands on it `up` metres into the air. 5 m across. */
piece(
  'Getting about',
  'ground',
  'Bounce mushroom',
  { up: num(9, 3, 30, 0.5), seed: num(1, 0, 99, 1) },
  (k, { up, seed }) => {
    // The cap is the game's to squash, so here is only what it stands on, and what there is to step up onto and land
    // on.
    const unseen = { hide: true, see: true } as const;
    const rnd = (n: number) => hash(seed, n, 71);
    for (const [r, y0, y1] of [
      [2.3, 0.12, 0.46],
      [1.75, 0.46, 0.8],
      [1.05, 0.8, 1.05],
    ]) {
      for (const [w, d] of [
        [2 * r, 0.84 * r],
        [0.84 * r, 2 * r],
        [1.5 * r, 1.5 * r],
      ])
        k.box(w, y1 - y0, d, '#fff', 0, y0, 0, unseen);
    }
    disc(k, 'deco', 0.8, 0.4, '#f6e9cf', 0, 0, 0);
    disc(k, 'deco', 1.02, 0.14, '#e9d6b4', 0, 0, 0);
    disc(k, 'deco', 1.98, 0.05, '#f1dcc0', 0, 0.4, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 8;
      k.deco(3.7, 0.12, 0.06, '#d9bd98', 0, 0.3, 0, { ry: a });
    }
    // Moss, and its young ones round about.
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + rnd(i);
      const r = 1.9 + 0.5 * rnd(i + 20);
      k.deco(
        0.5 + 0.3 * rnd(i + 40),
        0.1 + 0.08 * rnd(i + 50),
        0.5,
        i % 3 ? '#5fae4c' : '#7cc45a',
        r * Math.cos(a),
        0,
        r * Math.sin(a),
        { ry: a },
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.5 + rnd(i + 60);
      const x = 2.15 * Math.cos(a);
      const z = 2.15 * Math.sin(a);
      const s = 0.55 + 0.45 * rnd(i + 70);
      const c = ['#e8412f', '#f2a531', '#9a55c8', '#1fae9f'][seed % 4];
      k.deco(0.16 * s, 0.34 * s, 0.16 * s, '#f6e9cf', x, 0, z);
      k.deco(0.56 * s, 0.18 * s, 0.56 * s, c, x, 0.3 * s, z, { ry: a });
      k.deco(0.36 * s, 0.12 * s, 0.36 * s, c, x, 0.47 * s, z, { ry: a });
      k.deco(0.12 * s, 0.05 * s, 0.12 * s, CREAM, x, 0.58 * s, z);
    }
    k.mark('bounce', 0, 1.05, 0, { n: up, is: CAPS[seed % 4] });
  },
);

/**
 * A geyser that goes off now and then and takes whoever stands on it `up` metres into the air, high enough to open
 * their parachute again. 6 m across.
 */
piece('Nature and rock', 'ground', 'Launch geyser', { up: num(50, 10, 90, 1) }, (k, { up }) => {
  // Terraces of whatever comes up with the water, hot colours at the cold edge.
  for (const [r, y0, h, c] of [
    [3, -0.6, 0.9, '#c9622e'],
    [2.62, 0.3, 0.06, '#e58a35'],
    [2.35, 0.3, 0.32, '#f0b445'],
    [1.98, 0.62, 0.05, '#dcd07a'],
    [1.75, 0.62, 0.3, '#f4ecd6'],
  ] as const)
    disc(k, r === 2.62 || r === 1.98 ? 'deco' : 'box', r, h, c, 0, y0, 0);
  // The pool on top is brim full.
  disc(k, 'deco', 1.45, 0.03, '#58c7a8', 0, 0.92, 0);
  disc(k, 'deco', 1.2, 0.045, '#2fb3cf', 0, 0.92, 0);
  disc(k, 'deco', 0.72, 0.06, '#1c7fc0', 0, 0.92, 0);
  disc(k, 'deco', 0.34, 0.075, '#125a96', 0, 0.92, 0);
  for (let i = 0; i < 12; i++) {
    const a = i * 0.524 + 0.3 * hash(i, 1, 41);
    const r = 1.62 + 0.12 * hash(i, 2, 41);
    const s = 0.26 + 0.3 * hash(i, 3, 41);
    k.deco(s, 0.1 + 0.16 * hash(i, 4, 41), s, i % 3 ? '#fffaf0' : '#e8dcc0', r * Math.cos(a), 0.9, r * Math.sin(a), {
      ry: a,
    });
  }
  // Runnels down over the edges, and stains where they go.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.4 * hash(i, 5, 41);
    const c = ['#58c7a8', '#e58a35', '#f0b445'][i % 3];
    for (const [r, y] of [
      [1.9, 0.67],
      [2.55, 0.36],
    ])
      k.deco(0.5, 0.03, 0.16 + 0.14 * hash(i, 6, 41), c, r * Math.cos(a), y, r * Math.sin(a), { ry: -a });
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63 + 0.5 * hash(i, 7, 41);
    const r = 2.95 + 0.2 * hash(i, 8, 41);
    const s = 0.3 + 0.3 * hash(i, 9, 41);
    k.deco(
      s,
      0.12 + 0.2 * hash(i, 10, 41),
      s * 0.8,
      i % 2 ? '#b5522a' : '#dba35a',
      r * Math.cos(a),
      0,
      r * Math.sin(a),
      { ry: a },
    );
  }
  k.deco(0.5, 0.2, 0.5, '#fff', 0, 1.1, 0, { hide: true, emit: 'smoke' });
  k.mark('geyser', 0, 0.92, 0, { n: up });
});

/**
 * A drilling rig over deep water, its main deck at 0 and its legs down to the bed, with ladders up from the sea. Give
 * it about 9 m over the sea. 30 m by 26. A zip line goes from high on its derrick to a spot `x`, `y`, `z` from its
 * middle, if that is anywhere.
 */
piece('Landmarks', 'ground', 'Sea rig', { x: num(0, -400, 400), y: num(0, -60, 60), z: num(0, -400, 400) }, rig);
