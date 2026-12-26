// The drilling rig out at sea, Gusher 7: three storeys of somebody else's bad idea to climb about on. Its main deck is
// at 0, the sea about 9 m under that, and the bed below its legs.
import { type Kit, hash } from '../../../engine/kit.ts';
import { both, chestAt, word } from '../../../engine/pieces/parts.ts';
import { type P3, bars, beam, bunting, disc, hoop } from './thrills.ts';

const OCHRE = '#e39a31';
const OCHRE2 = '#c47f24';
const RUST = '#a5532c';
const RUST2 = '#7f4127';
const DECK = '#7e8894';
const DECK2 = '#69727e';
const STEEL = '#98a2b0';
const STEEL2 = '#5d6673';
const INK = '#2a2f3a';
const CREAM = '#f3ead6';
const RED = '#d9452f';
const YEL = '#f6c531';
const TEAL = '#2b9294';
const ORANGE = '#ff7a29';
const GLASS = '#4c7791';
/**
 * How high each thing to stand on is: the walkways under the deck, the drill floor, the derrick's board and its crown.
 */
const LOW = -5.4;
const FLOOR = 3;
const BOARD = 13;
const CROWN = 20.6;
/** The middle of the derrick, and half its width at a height. */
const DX = 5;
const DZ = -3;
const half = (y: number) => 3 - (y - FLOOR) / 12;

/** Yellow and black along an edge. */
function hazard(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number) {
  const along = x1 - x0 > z1 - z0;
  const l = along ? x1 - x0 : z1 - z0;
  const n = Math.max(1, Math.round(l / 0.5));
  for (let i = 0; i < n; i++) {
    const a = (l * i) / n;
    const b = (l * (i + 1)) / n;
    k.span(
      along ? x0 + a : x0,
      y,
      along ? z0 : z0 + a,
      along ? x0 + b : x1,
      y + 0.025,
      along ? z1 : z0 + b,
      i % 2 ? INK : YEL,
      { deco: true },
    );
  }
}
/** A walkway of steel grating, its surface at y. */
function grate(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, c = STEEL2) {
  k.span(x0, y - 0.18, z0, x1, y, z1, c);
  const along = x1 - x0 > z1 - z0;
  const n = Math.round((along ? x1 - x0 : z1 - z0) / 0.45);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * 0.45;
    if (along) k.span(x0 + u - 0.05, y, z0 + 0.1, x0 + u + 0.05, y + 0.02, z1 - 0.1, STEEL, { deco: true });
    else k.span(x0 + 0.1, y, z0 + u - 0.05, x1 - 0.1, y + 0.02, z0 + u + 0.05, STEEL, { deco: true });
  }
}
/** A pipe along an axis with a flange now and then. */
function pipe(k: Kit, a: P3, b: P3, r: number, c: string, solid = false) {
  k.span(
    Math.min(a[0], b[0]) - r,
    Math.min(a[1], b[1]) - r,
    Math.min(a[2], b[2]) - r,
    Math.max(a[0], b[0]) + r,
    Math.max(a[1], b[1]) + r,
    Math.max(a[2], b[2]) + r,
    c,
    solid ? { off: true } : { deco: true },
  );
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(1, Math.round(l / 2.4));
  const f = r + 0.06;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = a[0] + (b[0] - a[0]) * u;
    const y = a[1] + (b[1] - a[1]) * u;
    const z = a[2] + (b[2] - a[2]) * u;
    const i3 = Math.abs(b[0] - a[0]) > 0.01 ? 0 : Math.abs(b[1] - a[1]) > 0.01 ? 1 : 2;
    k.deco(
      i3 === 0 ? 0.12 : 2 * f,
      i3 === 1 ? 0.12 : 2 * f,
      i3 === 2 ? 0.12 : 2 * f,
      STEEL2,
      x,
      y - (i3 === 1 ? 0.06 : f),
      z,
    );
  }
}
/** A valve's wheel on a stem. */
function valve(k: Kit, x: number, y: number, z: number, c = RED) {
  k.deco(0.1, 0.4, 0.1, STEEL2, x, y, z);
  disc(k, 'deco', 0.26, 0.06, c, x, y + 0.4, z);
  k.deco(0.12, 0.1, 0.12, YEL, x, y + 0.4, z);
}
/** Lattice from a to b, tapering from `r` to `s` either side of the middle, with `n` bays. */
function boom(k: Kit, a: P3, b: P3, r: number, s: number, n: number, c: string, c2: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz);
  const g = Math.hypot(dx, dz) || 1;
  const sx = -dz / g;
  const sz = dx / g;
  const ux = (-dy * dx) / l / g;
  const uy = g / l;
  const uz = (-dy * dz) / l / g;
  const at = (u: number, i: number, j: number): P3 => {
    const w = r + (s - r) * u;
    return [a[0] + dx * u + (sx * i + ux * j) * w, a[1] + dy * u + uy * j * w, a[2] + dz * u + (sz * i + uz * j) * w];
  };
  for (let q = 0; q < n; q++) {
    const u = q / n;
    const v = (q + 1) / n;
    const col = q % 2 ? c2 : c;
    for (const i of both) {
      for (const j of both) beam(k, at(u, i, j), at(v, i, j), 0.14, 0.14, col);
    }
    for (const j of both) beam(k, at(u, q % 2 ? 1 : -1, j), at(v, q % 2 ? -1 : 1, j), 0.08, 0.08, col);
    for (const i of both) beam(k, at(u, i, q % 2 ? 1 : -1), at(v, i, q % 2 ? -1 : 1), 0.08, 0.08, col);
  }
}

export function rig(k: Kit, { x, y, z }: { x: number; y: number; z: number }) {
  legs(k);
  below(k);
  deck(k);
  quarters(k);
  derrick(k, x || y || z ? [x, y, z] : null);
  crane(k);
  stores(k);
}

function legs(k: Kit) {
  for (const s of both) {
    for (const q of both) {
      const X = s * 12;
      const Z = q * 10;
      k.off(2.2, 24, 2.2, OCHRE, X, -24.5, Z);
      k.off(3.4, 1.2, 3.4, OCHRE2, X, -24.5, Z);
      k.deco(2.7, 0.5, 2.7, OCHRE2, X, -1, Z);
      k.deco(2.34, 0.3, 2.34, OCHRE2, X, -4.4, Z);
      // Weed, weather and shells where the sea comes and goes.
      k.deco(2.26, 2.2, 2.26, '#5b6b45', X, -11, Z);
      k.deco(2.3, 1.5, 2.3, '#3f5340', X, -9.9, Z);
      k.deco(2.25, 0.5, 2.25, RUST2, X, -8.4, Z);
      for (let i = 0; i < 16; i++) {
        const e = i % 4;
        const u = (hash(i, s * 2 + q, 51) - 0.5) * 1.9;
        const r = 0.18 + 0.22 * hash(i, s * 2 + q, 52);
        const Y = -11.4 + 2.6 * hash(i, s * 2 + q, 53);
        const o = 1.17;
        k.deco(
          e < 2 ? r : 0.12,
          r,
          e < 2 ? 0.12 : r,
          i % 3 ? '#d9d2bd' : '#b8c7a0',
          X + (e < 2 ? u : (e - 2.5) * 2 * o),
          Y,
          Z + (e < 2 ? (e - 0.5) * 2 * o : u),
        );
      }
      for (let i = 0; i < 9; i++) {
        const e = i % 4;
        const u = (hash(i, s * 3 + q, 54) - 0.5) * 1.6;
        const w = 0.3 + 0.6 * hash(i, s * 3 + q, 55);
        const t = 0.5 + 1.6 * hash(i, s * 3 + q, 56);
        const Y = -7.6 + 5.5 * hash(i, s * 3 + q, 57);
        const o = 1.105;
        k.deco(
          e < 2 ? w : 0.03,
          t,
          e < 2 ? 0.03 : w,
          i % 2 ? RUST : OCHRE2,
          X + (e < 2 ? u : (e - 2.5) * 2 * o),
          Y,
          Z + (e < 2 ? (e - 0.5) * 2 * o : u),
        );
      }
      // Tyres for boats to come up against, and how deep it is.
      for (const Y of [-8.6, -7.4]) {
        k.deco(0.3, 0.9, 0.9, '#20242d', X + s * 1.2, Y, Z);
        k.deco(0.34, 0.4, 0.4, '#4a505e', X + s * 1.2, Y + 0.25, Z);
      }
      for (let i = 0; i < 6; i++) k.deco(0.5, 0.1, 0.05, i % 2 ? CREAM : INK, X - s * 0.6, -8 + i * 0.4, Z + q * 1.12);
      // Knees up to the deck.
      for (const [i, j] of [
        [-s, 0],
        [0, -q],
      ])
        beam(k, [X + i * 1, -4.2, Z + j * 1], [X + i * 4, -0.6, Z + j * 4], 0.4, 0.4, OCHRE2);
      k.deco(0.3, 0.3, 0.3, s > 0 ? '#55e08a' : '#ff5a4a', X + s * 1.25, -2.6, Z, { glow: true });
    }
  }
  for (const s of both) {
    for (const Y of [-6.3, -15]) {
      k.off(21.8, 0.7, 0.7, OCHRE2, 0, Y, s * 10);
      k.off(0.7, 0.7, 17.8, OCHRE2, s * 12, Y, 0);
    }
    for (const [a, b] of [
      [-14.6, -6],
      [-24, -14.8],
    ]) {
      for (const q of both) {
        beam(k, [q * 10.9, a, s * 10], [0, b, s * 10], 0.4, 0.4, OCHRE);
        beam(k, [s * 12, a, q * 8.9], [s * 12, b, 0], 0.4, 0.4, OCHRE);
      }
    }
    beam(k, [-10.9, -5.8, s * 10], [0, -0.7, s * 10], 0.32, 0.32, OCHRE);
    beam(k, [10.9, -5.8, s * 10], [0, -0.7, s * 10], 0.32, 0.32, OCHRE);
  }
}

/** The walkways round under the deck, up out of the sea by a ladder at two corners. */
function below(k: Kit) {
  const x1 = 10.7;
  const x0 = 9.1;
  const z1 = 8.7;
  const z0 = 7.1;
  for (const s of both) {
    grate(k, -x1, s > 0 ? z0 : -z1, x1, s > 0 ? z1 : -z0, LOW);
    grate(k, s > 0 ? x0 : -x1, -z0, s > 0 ? x1 : -x0, z0, LOW);
  }
  // Rails, open where the ladders come up and where there is somewhere else to go.
  bars(k, 'x', z1 - 0.07, LOW, -x1, x1, YEL, STEEL2);
  bars(k, 'x', 0.07 - z1, LOW, -x1, -3.75, YEL, STEEL2);
  bars(k, 'x', 0.07 - z1, LOW, -2.25, x1, YEL, STEEL2);
  bars(k, 'z', 0.07 - x1, LOW, -z1, 3.3, YEL, STEEL2);
  bars(k, 'z', 0.07 - x1, LOW, 4.7, z1, YEL, STEEL2);
  bars(k, 'z', x1 - 0.07, LOW, -3.3, z1, YEL, STEEL2);
  bars(k, 'z', x1 - 0.07, LOW, -z1, -4.7, YEL, STEEL2);
  bars(k, 'x', z0, LOW, 3, x0, YEL, STEEL2);
  bars(k, 'x', -z0, LOW, -x0, x0, YEL, STEEL2);
  bars(k, 'z', x0, LOW, -z0, -3.8, YEL, STEEL2);
  bars(k, 'z', x0, LOW, -2.2, z0, YEL, STEEL2);
  bars(k, 'z', -x0, LOW, 2, z0, YEL, STEEL2);
  bars(k, 'z', -x0, LOW, -z0, -5, YEL, STEEL2);
  for (const [s, Z] of [
    [-1, 4],
    [1, -4],
  ]) {
    k.ladder(s * x1, Z, -11.5, LOW, s < 0 ? 'w' : 'e', YEL);
    for (const q of both) {
      k.deco(0.14, 7.2, 0.14, YEL, s * (x1 + 0.08), -11.5, Z + q * 0.6);
      k.deco(0.14, 1.1, 0.14, YEL, s * (x1 - 0.05), LOW, Z + q * 0.62);
    }
    // A ring buoy by each, to find it by.
    hoop(k, 'x', 0.55, 0.16, ORANGE, s * (x1 - 0.02), LOW + 0.66, Z + 1.5);
    hoop(k, 'x', 0.3, 0.2, '#38404e', s * (x1 - 0.02), LOW + 0.66, Z + 1.5);
    for (const a of [0, Math.PI / 2]) k.deco(0.19, 1.14, 0.16, CREAM, s * (x1 - 0.02), LOW + 0.09, Z + 1.5, { rx: a });
    k.deco(0.12, 1.5, 0.12, STEEL2, s * (x1 - 0.1), LOW + 0.9, Z - 1);
    k.lantern(s * (x1 - 0.1), LOW + 2.4, Z - 1);
  }
  for (const s of both) {
    for (const u of [-9.9, -5, 0, 5, 9.9]) k.deco(0.12, 4.9, 0.12, STEEL2, u, LOW, s * (z1 - 0.02));
  }
  for (const s of both) {
    for (const u of [-3, 3]) k.deco(0.12, 4.9, 0.12, STEEL2, s * (x1 - 0.02), LOW, u);
  }
  // Stairs up to the main deck through a hole in it, and a ladder up through another.
  const n = 11;
  const rise = -LOW / n;
  for (let i = 0; i < n; i++) {
    k.box(
      0.62,
      Math.min(0.3, rise * (i + 1)),
      1.4,
      i % 2 ? STEEL2 : DECK2,
      -4 + i * 0.6,
      LOW + rise * (i + 1) - Math.min(0.3, rise * (i + 1)),
      6.3,
    );
    k.deco(0.08, 0.03, 1.4, YEL, -4.26 + i * 0.6, LOW + rise * (i + 1), 6.3);
  }
  for (const s of both) beam(k, [-4.3, LOW + 0.05, 6.3 + s * 0.72], [2.3, -0.2, 6.3 + s * 0.72], 0.1, 0.36, YEL);
  grate(k, -5.2, 5.6, -4.3, 7.1, LOW);
  k.ladder(-3, -z1, LOW, 0, 's', YEL);
  // The pump room, hung under the quarters.
  k.span(-9.1, LOW - 0.3, -5, -3, LOW, 2, DECK2);
  k.wall('x', -6.05, -4.8, 6.1, 4.6, [[0, 1.6, 1.1, 2.2]], TEAL, LOW, 0.4, INK);
  k.wall('x', -6.05, 1.8, 6.1, 4.6, [[0, 1.6, 1.1, 2.2]], TEAL, LOW, 0.4, INK);
  k.wall('z', -3.2, -1.5, 6.2, 4.6, [[0, 1.6, 1.1, 2.2]], TEAL, LOW, 0.4, INK);
  k.wall('z', -8.9, -1.5, 6.2, 4.6, [[1.6, 1.5, 0, 2.3]], TEAL, LOW, 0.4, INK);
  for (const [X, Z] of [
    [-5.3, -2.9],
    [-5.3, 0.3],
  ]) {
    k.off(1.8, 0.9, 1.3, RED, X, LOW, Z);
    k.deco(1.3, 0.5, 1, OCHRE, X, LOW + 0.9, Z);
    pipe(k, [X, LOW + 1.6, Z], [X, -0.6, Z], 0.16, STEEL);
    valve(k, X + 0.6, LOW + 0.9, Z, YEL);
  }
  pipe(k, [-8.3, LOW + 2.9, -4.4], [-3.6, LOW + 2.9, -4.4], 0.18, STEEL);
  k.deco(0.06, 1, 1.4, INK, -3.42, LOW + 1.1, 1);
  for (let i = 0; i < 4; i++)
    k.deco(0.05, 0.22, 0.22, [RED, '#55e08a', YEL, CREAM][i], -3.47, LOW + 1.3 + (i >> 1) * 0.4, 0.7 + (i % 2) * 0.5, {
      glow: true,
    });
  k.hang(-7, -0.5, -1.5);
  k.crate(-7.9, -3.9, 1, LOW);
  k.mark('loot', -7.2, LOW, 0.9);
  // Out to where the drill goes down into the sea.
  grate(k, 3, -5, 7, -1, LOW);
  grate(k, 7, -3.7, 9.1, -2.3, LOW);
  bars(k, 'x', -4.93, LOW, 3, 7, YEL, STEEL2);
  bars(k, 'x', -1.07, LOW, 3, 7, YEL, STEEL2);
  bars(k, 'z', 3.07, LOW, -5, -1, YEL, STEEL2);
  for (const [a, b] of [
    [-5, -3.75],
    [-2.25, -1],
  ])
    bars(k, 'z', 6.93, LOW, a, b, YEL, STEEL2);
  for (const [X, Z] of [
    [3.1, -4.9],
    [3.1, -1.1],
    [6.9, -4.9],
    [6.9, -1.1],
  ])
    k.deco(0.14, 4.9, 0.14, STEEL2, X, LOW, Z);
  k.off(0.9, 19, 0.9, STEEL, DX, -24.5, DZ);
  for (let Y = -23; Y < -6; Y += 3) k.deco(1.15, 0.3, 1.15, STEEL2, DX, Y, DZ);
  k.off(0.7, 5, 0.7, STEEL, DX, LOW, DZ);
  k.deco(1.1, 0.8, 1.1, RED, DX, LOW + 0.9, DZ);
  k.deco(1.3, 0.2, 1.3, YEL, DX, LOW + 1.7, DZ);
  valve(k, DX + 0.7, LOW + 1, DZ + 0.4);
  k.mark('loot', 4, LOW, -4.2);
}

function deck(k: Kit) {
  k.slab(
    [-14, -12, 14, 12],
    0,
    DECK,
    [
      [-1.6, 5.6, 2.3, 7],
      [-3.7, -8.7, -2.3, -7.5],
    ],
    0.5,
  );
  // Plates, worn and patched.
  for (let i = -6; i <= 6; i++) k.deco(0.05, 0.02, 24, DECK2, i * 2.15, 0, 0);
  for (let i = -5; i <= 5; i++) k.deco(28, 0.02, 0.05, DECK2, 0, 0, i * 2.2);
  for (let i = 0; i < 26; i++) {
    const X = -13 + 26 * hash(i, 1, 61);
    const Z = -11 + 22 * hash(i, 2, 61);
    if ((X < -4 && Z < 2) || (X > -2.4 && X < 3 && Z > 5 && Z < 7.5) || (X > -4.5 && X < -1.6 && Z < -6.8)) continue;
    k.deco(
      0.5 + 1.4 * hash(i, 3, 61),
      0.03,
      0.4 + 0.9 * hash(i, 4, 61),
      [RUST, '#8a939e', '#747d88', '#93705c'][i % 4],
      X,
      0,
      Z,
    );
  }
  for (const s of both) {
    k.deco(28.2, 0.62, 0.12, OCHRE, 0, -0.56, s * 12.04);
    k.deco(0.12, 0.62, 24.2, OCHRE, s * 14.04, -0.56, 0);
    hazard(k, -13.9, s > 0 ? 11.55 : -11.85, 13.9, s > 0 ? 11.85 : -11.55, 0.01);
    for (let i = -6; i <= 6; i++) {
      k.deco(0.35, 0.8, 23.4, DECK2, i * 2.1, -1.25, 0);
      if (s > 0) break;
    }
    // Her name, big enough to read from a boat.
    k.deco(10.6, 1.9, 0.14, CREAM, 0, -2.3, s * 12.06);
    k.deco(10.9, 2.2, 0.1, INK, 0, -2.45, s * 12.04);
    word(k, 'GUSHER 7', 0, -1.48, s * 12.16, 0.29, RED, s, {}, 0.08);
    bars(k, 'x', s * 11.9, 0, -14, 14, YEL, STEEL2);
  }
  for (const i of [-3, -2, -1, 1, 2, 3]) k.deco(0.4, 0.8, 23.4, DECK2, i * 3.6, -1.25, 0);
  bars(k, 'z', 13.9, 0, -12, 12, YEL, STEEL2);
  bars(k, 'z', -13.9, 0, -12, 4.2, YEL, STEEL2);
  bars(k, 'z', -13.9, 0, 9.8, 12, YEL, STEEL2);
  // Round the hole for the stairs, and beside the ladder's.
  bars(k, 'x', 5.53, 0, -1.6, 2.3, YEL, STEEL2);
  bars(k, 'x', 7.07, 0, -1.6, 2.3, YEL, STEEL2);
  bars(k, 'z', -1.67, 0, 5.5, 7.1, YEL, STEEL2);
  bars(k, 'z', -3.77, 0, -8.7, -7.5, YEL, STEEL2);
  bars(k, 'z', -2.23, 0, -8.7, -7.5, YEL, STEEL2);
  bars(k, 'x', -7.43, 0, -3.7, -2.3, YEL, STEEL2);
  // The lifeboat, hung over the side.
  const X = -14.7;
  k.off(1.7, 1.1, 5.2, ORANGE, X, 0.2, 7);
  k.deco(1.3, 0.35, 5.6, '#e4631a', X, -0.1, 7);
  k.off(1.4, 0.8, 3.8, ORANGE, X, 1.3, 7);
  k.deco(1.74, 0.16, 5.3, CREAM, X, 0.9, 7);
  k.deco(1.46, 0.36, 3, GLASS, X, 1.55, 7);
  k.deco(0.9, 0.5, 1, ORANGE, X, 2.1, 6.2);
  k.deco(0.94, 0.24, 0.8, GLASS, X, 2.22, 6.2);
  for (const q of both) {
    k.off(0.3, 3.4, 0.3, YEL, -13.5, 0, 7 + q * 2);
    beam(k, [-13.5, 3.3, 7 + q * 2], [X, 3.5, 7 + q * 2], 0.24, 0.24, YEL);
    k.deco(0.05, 1.5, 0.05, INK, X, 2, 7 + q * 2);
  }
  // A raft, blown up by somebody and never let down.
  k.mark('bounce', 6, 0.62, 9, { n: 11, is: 'raft' });
  for (const [r, y0, y1] of [
    [2, 0, 0.5],
    [1.5, 0.5, 0.62],
  ]) {
    for (const [w, d] of [
      [2 * r, 0.84 * r],
      [0.84 * r, 2 * r],
      [1.5 * r, 1.5 * r],
    ])
      k.box(w, y1 - y0, d, '#fff', 6, y0, 9, { hide: true, see: true });
  }
}

function quarters(k: Kit) {
  const X = -9;
  const Z = -4.5;
  const W = 9;
  const D = 12;
  const E = X + W / 2;
  const S = Z + D / 2;
  const top = k.house(X, Z, W, D, {
    fl: 2,
    r: 'flat',
    c: CREAM,
    deck: '#5f7f77',
    floor: '#8a7a66',
    parapet: 0.3,
    stair: 'w',
    inner: false,
    s: [
      [1.8, 1.7, 0, 2.3],
      [-2, 2.2, 1.1, 2.2],
    ],
    n: [[0, 1.8, 1.1, 2.2]],
    e: [
      [4.4, 1.7, 0, 2.3],
      [0, 1.6, 1.1, 2.2],
      [-4.4, 1.6, 1.1, 2.2],
    ],
    w: [
      [4.4, 1.5, 1.1, 2.2],
      [-4.4, 1.5, 1.1, 2.2],
    ],
    up: {
      s: [[0, 6.4, 0.9, 2.3]],
      n: [
        [-2.4, 1.4, 1.1, 2.2],
        [2.4, 1.4, 1.1, 2.2],
      ],
      e: [
        [4.2, 2.6, 0.9, 2.3],
        [-4.4, 1.4, 1.1, 2.2],
      ],
      w: [
        [4.4, 1.4, 1.1, 2.2],
        [-4.4, 1.4, 1.1, 2.2],
      ],
    },
  });
  // Corrugated, with a red band round it, and rust running down from every corner.
  for (const y0 of [0.02, 3]) {
    k.deco(W + 0.1, 0.3, 0.1, RED, X, y0 + 2.6, S + 0.02);
    k.deco(0.1, 0.3, D + 0.1, RED, E + 0.02, y0 + 2.6, Z);
    k.deco(W + 0.1, 0.3, 0.1, RED, X, y0 + 2.6, Z - D / 2 - 0.02);
    k.deco(0.1, 0.3, D + 0.1, RED, X - W / 2 - 0.02, y0 + 2.6, Z);
  }
  for (let i = 0; i < 16; i++) {
    const e = i % 4;
    const u = hash(i, 1, 63) - 0.5;
    const t = 0.3 + 0.7 * hash(i, 2, 63);
    const w = 0.12 + 0.3 * hash(i, 3, 63);
    const Y = (i % 3 ? 3 : 0) + 2.55 - t;
    if (e < 2) k.deco(w, t, 0.03, RUST, X + u * 8.4, Y, e ? S + 0.01 : Z - D / 2 - 0.01);
    else k.deco(0.03, t, w, RUST, e > 2 ? E + 0.01 : X - W / 2 - 0.01, Y, Z + u * 11.4);
  }
  // Downstairs: the mess, and lockers through at the back.
  k.wall('x', X, -7.4, W - 0.8, 2.8, [[1.5, 1.5, 0, 2.3]], '#d8cdb4', 0, 0.2, INK);
  for (const q of [0, 1]) {
    const T = -10.4 + q * 3;
    k.off(1.5, 0.12, 0.9, '#b98148', T, 0.72, -0.6);
    k.off(0.3, 0.72, 0.3, STEEL2, T, 0, -0.6);
    for (const s of both) k.box(1.5, 0.42, 0.36, RED, T, 0, -0.6 + s * 0.8);
    k.deco(0.2, 0.22, 0.2, [CREAM, YEL][q], T + 0.3, 0.84, -0.5);
    k.deco(0.34, 0.05, 0.34, CREAM, T - 0.3, 0.84, -0.7);
  }
  k.off(0.7, 1, 2.6, STEEL, E - 0.8, 0, -4);
  k.deco(0.72, 0.06, 2.62, CREAM, E - 0.8, 1, -4);
  k.deco(0.4, 0.3, 0.5, INK, E - 0.75, 1.06, -4.6);
  k.deco(0.24, 0.34, 0.24, RED, E - 0.8, 1.06, -3.4);
  k.deco(0.08, 0.9, 1.5, INK, X + 0.4, 1.6, 1.08, { ry: Math.PI / 2 });
  for (let i = 0; i < 6; i++) {
    const L = X - 3.6 + i * 0.75;
    k.off(0.7, 2, 0.6, i % 2 ? TEAL : '#247d80', L, 0, -9.7);
    k.deco(0.06, 0.2, 0.05, YEL, L + 0.2, 1, -9.38);
    for (let j = 0; j < 3; j++) k.deco(0.4, 0.05, 0.03, INK, L, 1.55 + j * 0.12, -9.39);
  }
  for (let i = 0; i < 3; i++) {
    const Y = X + 1.6 + i * 0.75;
    k.deco(0.5, 1.1, 0.16, ORANGE, Y, 0.75, -10);
    k.deco(0.52, 0.1, 0.18, CREAM, Y, 1.1, -10);
    k.deco(0.34, 0.3, 0.2, ORANGE, Y, 1.85, -10);
  }
  k.off(2, 0.9, 0.7, '#8a5b36', X + 2.9, 0, -8);
  k.deco(0.5, 0.2, 0.3, RED, X + 2.6, 0.9, -8);
  k.mark('loot', X - 1, 0, -8.6);
  k.mark('loot', X + 0.6, 0, 0.7);
  k.lamp(X, 2.6, -1.5);
  k.lamp(X, 2.6, -9);
  k.lamp(X, 5.5, -9);
  k.lamp(X, 5.5, 0);
  // Upstairs: bunks at the back, and at the front the room it is all run from.
  k.wall('x', X, -7.4, W - 0.8, 2.7, [[0, 1.5, 0, 2.3]], '#d8cdb4', 3, 0.2, INK);
  k.wall('x', X, -1.9, W - 0.8, 2.7, [[0, 1.6, 0, 2.3]], '#d8cdb4', 3, 0.2, INK);
  for (const s of both) {
    for (const h of [3.3, 4.6]) {
      k.off(1, 0.16, 2, '#8a5b36', X + s * 3.3, h, -9);
      k.deco(0.9, 0.18, 1.9, h < 4 ? '#3f86c9' : RED, X + s * 3.3, h + 0.16, -9);
      k.deco(0.7, 0.16, 0.4, CREAM, X + s * 3.3, h + 0.32, -9.7);
    }
  }
  for (const s of both) {
    for (const e of both) k.off(0.12, 2.3, 0.12, '#74482b', X + s * 2.84, 3, -9 + e * 0.95);
  }
  k.mark('loot', X, 3, -9.2);
  k.off(6, 0.85, 0.8, STEEL2, X, 3, 0.55);
  k.deco(6.1, 0.08, 0.9, INK, X, 3.85, 0.55);
  for (let i = 0; i < 6; i++) {
    k.deco(0.8, 0.5, 0.08, INK, X - 2.5 + i, 3.95, 0.8, { rx: -0.25 });
    k.deco(0.68, 0.38, 0.06, ['#3ad0a0', '#ffb648', '#58b8ff'][i % 3], X - 2.5 + i, 4.01, 0.75, {
      rx: -0.25,
      glow: true,
    });
    for (let j = 0; j < 3; j++)
      k.deco(0.1, 0.06, 0.1, [RED, YEL, '#55e08a'][(i + j) % 3], X - 2.7 + i + j * 0.2, 3.93, 0.35, { glow: true });
  }
  for (const s of both) {
    k.off(0.5, 0.5, 0.5, INK, X + s * 1.6, 3, -0.5);
    k.deco(0.5, 0.6, 0.1, INK, X + s * 1.6, 3.5, -0.72);
  }
  k.mark('loot', X + 3.3, 3, -1);
  // On top, somewhere to come down on.
  const HX = X - 0.75;
  for (const [r, c, t] of [
    [3.5, YEL, 0.02],
    [3.2, '#5f7f77', 0.03],
  ] as const)
    disc(k, 'deco', r, t, c, HX, top, Z);
  for (const s of both) k.deco(0.55, 0.045, 3.2, CREAM, HX + s * 0.95, top, Z);
  k.deco(1.5, 0.045, 0.55, CREAM, HX, top, Z);
  for (const s of both) {
    for (const q of both)
      k.deco(0.2, 0.14, 0.2, '#55e08a', X + s * (W / 2 - 0.5), top, Z + q * (D / 2 - 0.5), { glow: true });
  }
  // Nets round it, for hats.
  for (const q of both) {
    const zz = Z + q * (D / 2 + 0.55);
    k.deco(W, 0.05, 0.05, YEL, X, top - 0.05, zz + q * 0.5);
    for (let i = -4; i <= 4; i++)
      beam(k, [X + i, top - 0.3, zz - q * 0.5], [X + i, top - 0.03, zz + q * 0.5], 0.04, 0.04, CREAM);
  }
  k.deco(0.05, 0.05, D, YEL, X - W / 2 - 1.05, top - 0.05, Z);
  for (let i = -5; i <= 5; i++)
    beam(k, [X - W / 2, top - 0.3, Z + i], [X - W / 2 - 1.05, top - 0.03, Z + i], 0.04, 0.04, CREAM);
  // A wind sock, the mast and its dish.
  k.off(0.14, 3, 0.14, CREAM, X - W / 2 + 0.3, top, S - 0.3);
  for (let i = 0; i < 4; i++)
    k.deco(
      0.5,
      0.5 - i * 0.08,
      0.5 - i * 0.08,
      i % 2 ? CREAM : ORANGE,
      X - W / 2 + 0.65 + i * 0.5,
      top + 2.5 - i * 0.06,
      S - 0.3,
      { breeze: 0.3 + i * 0.2 },
    );
  const MX = E - 0.6;
  const MZ = Z - D / 2 + 0.7;
  k.off(0.6, 0.9, 0.6, STEEL2, MX, top, MZ);
  boom(k, [MX, top + 0.8, MZ], [MX + 0.01, top + 7.5, MZ], 0.28, 0.12, 6, RED, CREAM);
  k.deco(0.3, 0.3, 0.3, '#ff4636', MX, top + 7.5, MZ, { glow: true });
  for (let i = 0; i < 4; i++)
    k.deco(1.3 - i * 0.3, 0.1, 1.3 - i * 0.3, CREAM, MX - 0.55 - i * 0.02, top + 2.4 - i * 0.1, MZ + 0.4, {
      rx: 1.1,
      rz: 0.5,
    });
  k.deco(0.6, 0.3, 0.6, '#fff', MX, top + 6, MZ, { hide: true, emit: 'gulls' });
}

function derrick(k: Kit, zip: P3 | null) {
  // The drill floor on its own four legs, over the hole down to the sea.
  const x0 = DX - 4;
  const x1 = DX + 4;
  const z0 = DZ - 4;
  const z1 = DZ + 4;
  for (const s of both) {
    for (const q of both) {
      k.off(0.6, FLOOR - 0.3, 0.6, OCHRE, DX + s * 3.6, 0, DZ + q * 3.6);
      beam(k, [DX + s * 3.6, 1, DZ + q * 3.6], [DX + s * 2, FLOOR - 0.4, DZ + q * 3.6], 0.2, 0.2, OCHRE2);
    }
  }
  k.box(8, 0.3, 8, DECK2, DX, FLOOR - 0.3, DZ);
  for (const s of both) {
    k.deco(8.1, 0.34, 0.1, OCHRE, DX, FLOOR - 0.33, DZ + s * 4.02);
    k.deco(0.1, 0.34, 8.1, OCHRE, DX + s * 4.02, FLOOR - 0.33, DZ);
  }
  hazard(k, x0 + 0.1, z1 - 0.35, x1 - 0.1, z1 - 0.1, FLOOR);
  k.stairs(2.7, 0, 1.3 + 5 * 0.6, 1.4, 6, 'n', STEEL2);
  for (const s of both) {
    beam(k, [2.7 + s * 0.72, 1, 4.6], [2.7 + s * 0.72, FLOOR + 1, 1.2], 0.08, 0.08, YEL);
    k.deco(0.1, 1, 0.1, STEEL2, 2.7 + s * 0.72, 0.4, 4.4);
  }
  bars(k, 'x', z1 - 0.07, FLOOR, x0, 1.95, YEL, STEEL2);
  bars(k, 'x', z1 - 0.07, FLOOR, 3.45, x1, YEL, STEEL2);
  bars(k, 'x', z0 + 0.07, FLOOR, x0, x1, YEL, STEEL2);
  bars(k, 'z', x0 + 0.07, FLOOR, z0, z1, YEL, STEEL2);
  bars(k, 'z', x1 - 0.07, FLOOR, z0, z1, YEL, STEEL2);
  // What keeps it from blowing, under the floor.
  k.off(1.1, 1.9, 1.1, RED, DX, 0, DZ);
  k.deco(1.5, 0.3, 1.5, YEL, DX, 0.45, DZ);
  k.deco(1.5, 0.3, 1.5, YEL, DX, 1.35, DZ);
  k.deco(0.6, 0.8, 0.6, STEEL, DX, 1.9, DZ);
  for (const s of both) {
    pipe(k, [DX + s * 0.6, 0.9, DZ], [DX + s * 2.6, 0.9, DZ], 0.13, STEEL);
    valve(k, DX + s * 1.5, 1.05, DZ);
  }
  // Four legs that lean together, painted for aeroplanes to see.
  const n = 6;
  const at = (y: number, i: number, j: number): P3 => [DX + i * half(y), y, DZ + j * half(y)];
  for (let b = 0; b < n; b++) {
    const a = FLOOR + b * 3;
    const c = a + 3;
    const col = b % 2 ? CREAM : RED;
    for (const s of both) {
      for (const q of both) beam(k, at(a, s, q), at(c, s, q), 0.34, 0.34, col);
      beam(k, at(c, -1, s), at(c, 1, s), 0.2, 0.2, col);
      beam(k, at(c, s, -1), at(c, s, 1), 0.2, 0.2, col);
      // The first bay is open to walk in at, front and back.
      if (b) {
        beam(k, at(a, -1, s), at(c, 1, s), 0.12, 0.12, col);
        beam(k, at(a, 1, s), at(c, -1, s), 0.12, 0.12, col);
      }
      beam(k, at(a, s, -1), at(c, s, 1), 0.12, 0.12, col);
      beam(k, at(a, s, 1), at(c, s, -1), 0.12, 0.12, col);
    }
  }
  for (const s of both) {
    for (const q of both) k.off(0.5, 1.9, 0.5, STEEL2, DX + s * 2.95, FLOOR, DZ + q * 2.95);
  }
  // The string going down through the turntable, with the block that lifts it.
  disc(k, 'deco', 1, 0.1, STEEL2, DX, FLOOR, DZ);
  disc(k, 'deco', 0.6, 0.18, YEL, DX, FLOOR, DZ);
  k.off(0.3, 14, 0.3, STEEL, DX, FLOOR, DZ);
  k.deco(0.5, 0.6, 0.5, STEEL2, DX, FLOOR + 1.4, DZ);
  k.deco(1.1, 1.5, 0.7, YEL, DX, 16.6, DZ);
  k.deco(0.6, 0.5, 0.5, INK, DX, 16.1, DZ);
  hoop(k, 'z', 0.5, 0.8, INK, DX, 17.4, DZ);
  for (const s of both) {
    for (const q of both) k.deco(0.05, 3.2, 0.05, INK, DX + s * 0.35, 18, DZ + q * 0.2);
  }
  // Lengths of pipe stood up ready.
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++)
      k.deco(0.22, 10.4, 0.22, (i + j) % 3 ? STEEL : RUST, DX - 2.05 + j * 0.27, FLOOR, DZ + 0.4 + i * 0.27, {
        rz: 0.012 * j,
      });
  }
  k.off(0.9, 1.9, 1.1, '#fff', DX - 1.78, FLOOR, DZ + 0.8, { hide: true });
  // The driller's hut.
  k.off(2.6, 0.12, 2.2, RED, 7.6, FLOOR + 2.4, -5.7);
  k.off(0.12, 2.4, 2.2, CREAM, 8.84, FLOOR, -5.7);
  k.off(2.6, 2.4, 0.12, CREAM, 7.6, FLOOR, -6.74);
  k.off(2.6, 1, 0.12, CREAM, 7.6, FLOOR, -4.66);
  k.off(0.12, 2.4, 0.12, CREAM, 6.36, FLOOR, -4.66);
  k.deco(2.7, 0.2, 2.3, YEL, 7.6, FLOOR + 2.3, -5.7);
  k.off(0.6, 1, 1.4, STEEL2, 8.4, FLOOR, -5.8);
  for (let i = 0; i < 3; i++)
    k.deco(0.06, 0.26, 0.26, [RED, YEL, '#55e08a'][i], 8.1, FLOOR + 0.62, -6.2 + i * 0.4, { glow: true });
  k.mark('loot', 7.3, FLOOR, -5.8);
  // Up inside it: to the board halfway, and on to the crown.
  const deckAt = (y: number, r: number, hole: [number, number, number, number]) => {
    k.slab([DX - r, DZ - r, DX + r, DZ + r], y, OCHRE2, [hole], 0.2);
    for (let i = 0; i < 4; i++) {
      for (const s of both) k.deco(2 * r, 0.1, 0.1, INK, DX, y - 0.28, DZ + s * (0.6 + i * 0.5));
    }
  };
  k.ladder(DX, DZ - 1.3, FLOOR, BOARD, 'n', YEL);
  deckAt(BOARD, 2.6, [DX - 0.65, DZ - 2.1, DX + 0.65, DZ - 1.3]);
  k.ladder(DX, DZ + 0.65, BOARD, CROWN, 's', YEL);
  deckAt(CROWN, 1.9, [DX - 0.65, DZ + 0.65, DX + 0.65, DZ + 1.45]);
  for (const s of both) {
    bars(k, 'x', DZ + s * 2.53, BOARD, DX - 2.6, DX + 2.6, YEL, STEEL2);
    bars(k, 'x', DZ + s * 1.83, CROWN, DX - 1.9, DX + 1.9, YEL, STEEL2);
    bars(k, 'z', DX + s * 1.83, CROWN, DZ - 1.9, DZ + 1.9, YEL, STEEL2);
  }
  bars(k, 'z', DX + 2.53, BOARD, DZ - 2.6, DZ + 2.6, YEL, STEEL2);
  bars(k, 'z', DX - 2.53, BOARD, DZ - 2.6, DZ - (zip ? 0.75 : 0), YEL, STEEL2);
  bars(k, 'z', DX - 2.53, BOARD, DZ + (zip ? 0.75 : 0), DZ + 2.6, YEL, STEEL2);
  k.mark('loot', DX + 1.8, BOARD, DZ - 1);
  // The wheels everything hangs from, with a light on top, and what it was all for.
  for (const s of both) {
    k.off(0.24, 1.6, 0.24, RED, DX + s * 0.9, CROWN, DZ);
  }
  k.off(2.1, 0.24, 0.3, RED, DX, CROWN + 1.6, DZ);
  for (const s of both) hoop(k, 'z', 0.55, 0.16, YEL, DX + s * 0.35, CROWN + 2.2, DZ + s * 0.1, 5);
  k.off(0.12, 2, 0.12, CREAM, DX, CROWN + 1.8, DZ);
  k.deco(0.34, 0.34, 0.34, '#ff4636', DX, CROWN + 3.8, DZ, { glow: true });
  for (const [i, c] of [RED, CREAM, RED].entries())
    k.deco(1.5 - i * 0.1, 0.3, 0.05, c, DX + 0.85, CROWN + 3.3 - i * 0.3, DZ, { breeze: 0.7 });
  chestAt(k, DX, CROWN, DZ - 1.15, 'gilded');
  if (!zip) return;
  // A line back to the land, off a board on the west side.
  const ZX = DX - 3.4;
  k.span(ZX - 0.7, BOARD - 0.2, DZ - 0.9, DX - 2.6, BOARD, DZ + 0.9, OCHRE2);
  hazard(k, ZX - 0.7, DZ - 0.9, ZX - 0.45, DZ + 0.9, BOARD);
  for (const s of both) {
    k.off(0.2, 3.3, 0.2, YEL, ZX, BOARD, DZ + s * 1);
    beam(k, [ZX, BOARD - 0.2, DZ + s * 0.9], [DX - 2.3, BOARD - 1.8, DZ + s * 0.9], 0.16, 0.16, YEL);
    beam(k, [ZX, BOARD + 3.2, DZ + s], [DX - 1.9, BOARD + 3.2, DZ + s], 0.14, 0.14, YEL);
    for (const [i, c] of [RED, YEL, TEAL].entries())
      k.deco(0.05, 0.55, 0.5, c, ZX, BOARD + 3.9 + (i - 1) * 0.02, DZ + s * (1.3 + i * 0.48), {
        breeze: 0.5 + i * 0.2,
      });
    k.deco(0.12, 1.2, 0.12, CREAM, ZX, BOARD + 3.3, DZ + s);
  }
  k.off(0.3, 0.3, 2.3, YEL, ZX, BOARD + 2.96, DZ);
  hoop(k, 'z', 0.22, 0.1, RED, ZX, BOARD + 2.64, DZ);
  k.mark('zip', ZX, BOARD, DZ, { to: [...zip] });
}

function crane(k: Kit) {
  const X = 11.3;
  const Z = 8;
  k.off(1.9, 4.5, 1.9, YEL, X, 0, Z);
  for (let i = 0; i < 5; i++) k.deco(1.94, 0.3, 1.94, INK, X, 0.4 + i * 0.85, Z);
  k.deco(2.4, 0.2, 2.4, STEEL2, X, 0, Z);
  k.box(3.6, 0.35, 3.4, STEEL2, X, 4.5, Z);
  k.deco(3.7, 0.12, 3.5, YEL, X, 4.62, Z);
  k.ladder(X + 0.9, Z + 1.7, 0, 4.85, 's', YEL);
  bars(k, 'z', X + 1.73, 4.85, Z - 1.7, Z + 1.7, YEL, STEEL2);
  bars(k, 'x', Z - 1.63, 4.85, X + 0.2, X + 1.8, YEL, STEEL2);
  bars(k, 'x', Z + 1.63, 4.85, X - 1.8, X + 0.25, YEL, STEEL2);
  // The cab, the winch behind it, and the jib out over the deck.
  k.off(1.4, 1, 1.4, RED, X - 0.95, 4.85, Z - 0.85);
  k.off(1.4, 1, 1.4, GLASS, X - 0.95, 5.85, Z - 0.85);
  for (const s of both) {
    for (const q of both) k.deco(0.12, 1, 0.12, RED, X - 0.95 + s * 0.68, 5.85, Z - 0.85 + q * 0.68);
  }
  k.deco(1.6, 0.16, 1.6, CREAM, X - 0.95, 6.85, Z - 0.85);
  k.off(0.9, 0.9, 1, STEEL, X + 1, 4.85, Z - 0.9);
  hoop(k, 'z', 0.42, 1.1, INK, X + 1, 5.5, Z - 0.9);
  const foot: P3 = [X - 0.8, 5.4, Z + 0.9];
  const tip: P3 = [-3.5, 13.6, 9.3];
  const mast: P3 = [X + 1.1, 9.4, Z + 0.6];
  boom(k, foot, tip, 0.55, 0.25, 10, YEL, OCHRE2);
  for (const s of both) {
    beam(k, [X + 0.4, 4.9, Z + 0.6 + s * 0.7], [mast[0], mast[1], mast[2] + s * 0.2], 0.16, 0.16, YEL);
    beam(k, [X + 1.7, 4.9, Z + 0.6 + s * 0.7], [mast[0], mast[1], mast[2] + s * 0.2], 0.16, 0.16, YEL);
    beam(k, [mast[0], mast[1], mast[2] + s * 0.15], [tip[0] + 1.5, tip[1] - 0.6, tip[2] + s * 0.15], 0.05, 0.05, INK);
  }
  k.deco(0.5, 0.5, 0.5, RED, mast[0], mast[1] - 0.1, mast[2]);
  hoop(k, 'z', 0.4, 0.2, INK, tip[0], tip[1], tip[2]);
  k.deco(0.26, 0.26, 0.26, '#ff4636', tip[0], tip[1] + 0.55, tip[2], { glow: true });
  // Something it has been holding up for years.
  k.moving({ kind: 'rock', x: tip[0], y: tip[1], z: tip[2], yaw: 0, axis: 'across', swing: 0.035, rate: 0.5 }, () => {
    k.deco(0.06, 6.8, 0.06, INK, tip[0], 6.8, tip[2]);
    k.deco(0.5, 0.7, 0.5, YEL, tip[0], 6.3, tip[2]);
    k.deco(0.2, 0.4, 0.2, INK, tip[0], 5.9, tip[2]);
    k.deco(1.5, 1.2, 1.5, '#b98148', tip[0], 3.7, tip[2]);
    for (const s of both) {
      k.deco(1.56, 0.16, 1.56, '#74482b', tip[0], 4.2 + s * 0.45, tip[2]);
      beam(k, [tip[0] + s * 0.7, 4.9, tip[2] + 0.7], [tip[0], 5.95, tip[2]], 0.04, 0.04, INK);
      beam(k, [tip[0] + s * 0.7, 4.9, tip[2] - 0.7], [tip[0], 5.95, tip[2]], 0.04, 0.04, INK);
    }
  });
  k.mark('loot', X + 0.9, 4.85, Z + 0.3);
}

/** What it keeps on deck: mud in tall tanks, pipe in racks, and gas to burn off. */
function stores(k: Kit) {
  const X = 11.9;
  for (const [i, Z] of [-8.9, -6.2, -3.5].entries()) {
    for (const [w, d] of [
      [2.4, 1],
      [1, 2.4],
      [1.8, 1.8],
    ])
      k.off(w, 4.4, d, [CREAM, '#e6dcc5', CREAM][i], X, 0.6, Z);
    disc(k, 'deco', 1.24, 0.24, TEAL, X, 1.2, Z);
    disc(k, 'deco', 1.24, 0.24, TEAL, X, 3.9, Z);
    disc(k, 'deco', 1.28, 0.12, STEEL2, X, 0.55, Z);
    for (const s of both) {
      for (const q of both) k.off(0.2, 0.6, 0.2, STEEL2, X + s * 0.8, 0, Z + q * 0.8);
    }
    k.deco(0.05, 1.6 + i * 0.3, 0.3, RUST, X - 1.21, 1.9, Z + 0.2 - i * 0.15);
    word(k, String(i + 1), X, 2.9, Z + 1.24, 0.16, INK);
  }
  grate(k, X - 1.2, -10.1, X + 1.2, -2.2, 5.15);
  for (const s of both) bars(k, 'z', X + s * 1.13, 5.15, -10.1, -2.2, YEL, STEEL2);
  bars(k, 'x', -10.03, 5.15, X - 1.2, X + 1.2, YEL, STEEL2);
  bars(k, 'x', -2.27, 5.15, X - 1.2, X - 0.65, YEL, STEEL2);
  bars(k, 'x', -2.27, 5.15, X + 0.65, X + 1.2, YEL, STEEL2);
  k.ladder(X, -2.2, 0, 5.15, 's', YEL);
  for (const Z of [-8.9, -6.2, -3.5]) valve(k, X + 0.6, 5.15, Z);
  k.mark('loot', X, 5.15, -9.2);
  pipe(k, [X - 1.6, 0.35, -10.4], [X - 1.6, 0.35, -1], 0.16, RED);
  pipe(k, [X - 1.6, 0.35, -1], [X - 1.6, 1.8, -1], 0.16, RED);
  valve(k, X - 1.6, 0.5, -2.2, YEL);
  // Drill pipe in racks, high enough to duck behind and low enough to walk over by the ends.
  for (const [Z, m] of [
    [8.3, 3],
    [10.4, 2],
  ]) {
    for (const u of [-12, -8.8, -5.6]) {
      for (const s of both) k.off(0.2, m * 0.45 + 0.5, 0.2, OCHRE2, u, 0, Z + s * 0.72);
    }
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < 3 - (j % 2); i++) {
        const v = Z + (i - (2 - (j % 2)) / 2) * 0.46;
        k.off(8, 0.42, 0.42, (i + j) % 3 ? STEEL : RUST, -8.8, j * 0.43 + 0.05, v);
        for (const s of both) {
          k.deco(0.05, 0.3, 0.3, INK, -8.8 + s * 4.01, j * 0.43 + 0.11, v);
          k.deco(0.3, 0.5, 0.5, YEL, -8.8 + s * 3.6, j * 0.43 + 0.01, v);
        }
      }
    }
  }
  // Drums, crates and a coil of rope left about.
  for (const [i, [a, b]] of [
    [0.2, 10.9],
    [1.1, 11],
    [0.6, 10.1],
    [-3.4, 3.6],
    [-2.6, 3.9],
  ].entries()) {
    k.off(0.72, 1, 0.72, [TEAL, RED, OCHRE, TEAL, RED][i], a, 0, b);
    for (const h of [0.3, 0.64]) k.deco(0.78, 0.07, 0.78, INK, a, h, b);
  }
  k.crate(12.6, 1.2, 1.4, 0);
  k.crate(12.4, 2.7, 1.1, 0);
  k.crate(-0.6, -10.6, 1.3, 0);
  k.crate(0.9, -10.8, 1, 0);
  disc(k, 'deco', 0.7, 0.3, '#d6b475', 3.2, 0, -10.6);
  disc(k, 'deco', 0.36, 0.34, '#a8844a', 3.2, 0, -10.6);
  bunting(k, [-4.5, 5.4, 1.4], [1.1, 4.1, 1], 0.5);
  bunting(k, [9, 4, 1], [10.4, 4.6, 6.4], 0.4);
  // The flare, leaning out over the sea.
  const a: P3 = [12.9, 0.4, -11];
  const b: P3 = [14.8, 15.5, -13.6];
  k.off(1.4, 0.5, 1.4, STEEL2, a[0], 0, a[2]);
  boom(k, a, b, 0.5, 0.26, 9, RED, CREAM);
  beam(k, a, [b[0], b[1] + 0.6, b[2]], 0.22, 0.22, STEEL2);
  k.deco(0.6, 0.5, 0.6, STEEL2, b[0], b[1] + 0.4, b[2]);
  for (const [i, [w, h, y, c]] of (
    [
      [0.9, 1.1, 0, '#ff8a24'],
      [0.62, 1.5, 0.3, '#ffb52e'],
      [0.34, 1.9, 0.5, '#fff0a0'],
    ] as const
  ).entries())
    k.moving(
      {
        kind: 'rock',
        x: b[0],
        y: b[1] + 0.8,
        z: b[2],
        yaw: 0,
        axis: i % 2 ? 'across' : 'along',
        swing: 0.14,
        rate: 2.2 + i,
      },
      () => {
        k.deco(w, h, w, c, b[0], b[1] + 0.8 + y, b[2], { glow: true, ry: i * 0.5 });
        k.deco(w * 0.55, h * 0.6, w * 0.55, c, b[0] + 0.15, b[1] + 0.8 + y + h * 0.85, b[2], {
          glow: true,
          ry: i * 0.5 + 0.4,
        });
      },
    );
  k.deco(0.6, 0.3, 0.6, '#fff', b[0], b[1] + 2.4, b[2], { hide: true, emit: 'embers' });
  k.lamps.push({ x: b[0] - 0.6, y: b[1] + 1.4, z: b[2] + 0.8, i: 12 });
  k.bracket(1.4, 2.2, 0.98, 's');
  k.bracket(8.6, 2.2, 0.98, 's');
}
