// Gold Rush Gulch: the red-rock ravine, the landmarks at its two ends and on its bridge, and what lives along it.
import type { Axis, Kit } from '../kit.ts';
import { BOARD, BRASS, DARK, GOLD, INK, IRON, K1, K2, K3, SEAM, TIMBER, WHITE, both, write } from './parts.ts';
import { choice, colour, num, piece } from './piece.ts';
import type { TrackPoint } from '../world.ts';

export type Flags = Parameters<Kit['deco']>[7];
export const ROCK = '#c9683c';
export const SAGE = '#9fb08a';
export const FERN = '#7cc267';
export const CANVAS = '#efe3c2';
export const TRIM = '#cbb98e';
export const SNAG = '#8a7a68';
export const WATER = '#52dfe0';
export const FOAM = '#f2ffff';
export const SPRAY = '#f4fdff';
export const BARN = '#c8402f';
export const DIRT = '#a8603c';
export const TIN = '#d5dae0';
export const STRATA = [K1, '#a8553a', K3, K2, '#f0bd8c', SEAM, ROCK];
export const BEDS = STRATA.length;
export const TAU = Math.PI * 2;
export const lit = { glow: true };
// Chance here is `hash`, never `k.rnd()`: these pieces have twins.

/**
 * A timber from a to b: along an axis, or leaning in one upright plane, so that it still fits when its piece is turned.
 */
export function beam(
  k: Kit,
  [x0, y0, z0]: TrackPoint,
  [x1, y1, z1]: TrackPoint,
  t: number,
  c: string,
  f: Flags = {},
  w = t,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const l = Math.hypot(dx, dy, dz) + t / 2;
  const x = (x0 + x1) / 2;
  const y = (y0 + y1 - t) / 2;
  const z = (z0 + z1) / 2;
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { ...(dy ? { rz: Math.atan2(dy, dx) } : { ry: Math.atan2(-dz, dx) }), ...f });
}
/** A rim of `n` timbers with spokes, standing across the axis its axle lies along. */
export function hoop(
  k: Kit,
  ax: Axis,
  x: number,
  y: number,
  z: number,
  r: number,
  n: number,
  t: number,
  c: string,
  spokes = 2,
  w = t,
) {
  const at = (a: number, q = r): TrackPoint =>
    ax === 'x' ? [x, y + q * Math.sin(a), z + q * Math.cos(a)] : [x + q * Math.cos(a), y + q * Math.sin(a), z];
  for (let i = 0; i < n; i++) beam(k, at((i * TAU) / n), at(((i + 1) * TAU) / n), t, c, {}, w);
  for (let i = 0; i < spokes; i++)
    beam(k, at((i * Math.PI) / spokes, -r), at((i * Math.PI) / spokes), t * 0.7, c, {}, w * 0.7);
}

/**
 * Dressing for the ladder shaft on Boot Hill: its four solid things stand where a mine lift's posts do. Somebody
 * climbed out.
 */
piece('Cover and props', 'ground', 'Open grave', {}, k => {
  k.off(0.35, 1.6, 0.35, TIMBER, -1.4, 0, -1.5);
  k.off(0.35, 2.7, 0.35, TIMBER, -1.4, 0, 1.5);
  for (const z of [-1.5, 1.5]) {
    k.off(0.35, 0.5, 0.35, DIRT, 1.4, 0, z);
    k.deco(1.1, 0.4, 1, DIRT, 1.7, 0, z);
  }
  k.deco(0.9, 0.3, 3, DIRT, 1.85, 0, 0);
  k.deco(0.6, 0.26, 2.2, '#bd7447', 1.9, 0.3, 0.1);
  k.deco(0.36, 0.2, 1.2, DIRT, 1.95, 0.56, -0.1);
  k.deco(0.5, 0.22, 0.5, K2, 2.5, 0, 1.1);
  beam(k, [1.9, 0.5, -0.5], [2.25, 1.75, -0.5], 0.07, BOARD);
  k.deco(0.3, 0.07, 0.07, BOARD, 2.27, 1.74, -0.5, { rz: -0.27 });
  k.deco(0.3, 0.4, 0.05, IRON, 1.84, 0.34, -0.5, { rz: -0.27 });
  // The board, lettered on both sides, with his hat left on it.
  for (const s of both) {
    k.deco(1.5, 0.85, 0.05, WHITE, -1.4, 0.95, -1.5 + s * 0.2);
    k.deco(1, 0.14, 0.05, WHITE, -1.4, 1.8, -1.5 + s * 0.2);
  }
  for (const s of both)
    write(
      k,
      [
        [3, [6, 5, 6, 5, 5]],
        [3, [7, 2, 2, 2, 7]],
        [3, [6, 5, 6, 4, 4]],
      ],
      -1.4,
      1.08,
      -1.5 + s * 0.235,
      0.11,
      s,
    );
  k.deco(0.62, 0.05, 0.55, '#8a5a36', -1.9, 1.94, -1.5, { rz: 0.3 });
  k.deco(0.3, 0.2, 0.3, '#8a5a36', -1.93, 1.96, -1.5, { rz: 0.3 });
  k.deco(0.32, 0.06, 0.32, BARN, -1.92, 1.98, -1.5, { rz: 0.3 });
  for (const [x, c] of [
    [-0.9, '#f08ab0'],
    [-0.7, '#fff06b'],
    [-0.8, WHITE],
  ] as const) {
    k.deco(0.05, 0.3, 0.05, FERN, x, 0, -1.9, { breeze: 0.5 });
    k.deco(0.14, 0.12, 0.14, c, x, 0.3, -1.9, { breeze: 0.5 });
  }
  k.bracket(-1.23, 2.3, 1.5, 'e');
});

/**
 * A lookout on four legs, its ladder to the south: a ranch's wind pump, or a prospector's claim. The two play the same.
 */
piece(
  'Landmarks',
  'ground',
  'Windmill pump',
  { h: num(5, 4, 8, 0.5), look: choice('windmill', 'windmill', 'claim') },
  (k, { h, look }) => {
    for (const i of both) {
      for (const j of both) k.off(0.3, h + 2.4, 0.3, TIMBER, i * 1.66, 0, j * 1.66);
    }
    k.box(3.6, 0.3, 3.6, BOARD, 0, h, 0);
    k.railing([-1.8, -1.8, 1.8, 1.8], h + 0.3, [['s', 0, 1.4]], 0.7, TIMBER);
    k.ladder(0, 1.8, 0, h + 0.3, 's');
    for (const s of both) {
      beam(k, [s * 1.66, 2.1, -1.66], [s * 1.66, h, 1.66], 0.14, DARK);
      beam(k, [s * 1.66, h, -1.66], [s * 1.66, 2.1, 1.66], 0.14, DARK);
      k.deco(3.5, 0.2, 0.2, DARK, 0, h + 2.2, s * 1.66);
    }
    k.deco(0.2, 0.2, 3.5, DARK, 0, h + 2.2, 0);
    k.hang(0, h + 2.2, 0, 0.4);
    if (look === 'claim') {
      // A patched awning, the claim's pennant, and the day's pan and pick left on the rail.
      for (let i = -3; i <= 3; i++) {
        k.deco(0.64, 0.12, 4.5, i % 2 ? CANVAS : TRIM, i * 0.64, h + 2.4, 0);
        k.deco(0.64, 0.3, 0.06, i % 2 ? CANVAS : TRIM, i * 0.64, h + 2.12, 2.25, { breeze: 0.5 });
      }
      k.deco(0.1, 2, 0.1, DARK, 1.66, h + 2.4, -1.66);
      k.deco(1.2, 0.6, 0.05, GOLD, 2.3, h + 3.7, -1.66, { breeze: 0.7 });
      k.deco(0.5, 0.3, 0.06, WHITE, 2.1, h + 3.85, -1.66, { breeze: 0.7 });
      k.deco(0.5, 0.06, 0.5, IRON, -1.1, h + 1, -1.76);
      beam(k, [1.76, h + 0.3, -1], [1.76, h + 1.2, -0.3], 0.06, BOARD);
      k.deco(0.09, 0.1, 0.5, IRON, 1.76, h + 1.15, -0.3);
      return;
    }
    // The fan looks east, down the wind, and the rod under it works the pump.
    const y = h + 3.95;
    k.deco(0.2, 1.7, 0.2, DARK, 0, h + 2.4, 0);
    for (const s of both) beam(k, [0, h + 2.4, s * 1.3], [0, h + 3.5, 0], 0.12, DARK);
    k.deco(0.72, 0.36, 0.36, IRON, 0.19, y - 0.18, 0);
    k.deco(2.3, 0.08, 0.08, DARK, -1.3, y - 0.04, 0);
    k.deco(1.1, 0.8, 0.06, BARN, -2.6, y - 0.4, 0);
    k.deco(0.3, 0.8, 0.07, WHITE, -2.25, y - 0.4, 0);
    k.moving({ kind: 'wheel', x: 0.62, y, z: 0, yaw: 0, r: 1.6 }, () => {
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        k.deco(0.05, 1.05, 0.26, i % 3 ? TIN : WHITE, 0.62, y + Math.sin(a) * 1.02 - 0.525, Math.cos(a) * 1.02, {
          rx: Math.PI / 2 - a,
        });
      }
      hoop(k, 'x', 0.66, y, 0, 1.52, 12, 0.07, IRON, 0);
      hoop(k, 'x', 0.66, y, 0, 0.6, 8, 0.07, IRON);
      k.deco(0.2, 0.3, 0.3, BARN, 0.62, y - 0.15, 0);
    });
    k.moving({ kind: 'rock', x: 0, y: 0, z: 0, yaw: 0, axis: 'lift', swing: 0.3, rate: 1.9 }, () =>
      k.deco(0.07, h - 1.1, 0.07, IRON, 0, 0.9, 0),
    );
    k.deco(0.34, 1, 0.34, IRON, 0, 0, 0);
    k.deco(0.5, 0.1, 0.12, IRON, 0.4, 0.7, 0);
    k.deco(0.08, 0.1, 0.6, IRON, 0, 0.9, 0.3, { rx: 0.4 });
  },
);

/**
 * A wagon along x, its tongue to the east. Tall loads are full cover, low ones are not: put like opposite like across
 * the banks.
 */
piece(
  'Cover and props',
  'ground',
  'Wagon',
  { load: choice('canvas', 'canvas', 'coach', 'hay', 'open', 'ore') },
  (k, { load }) => {
    const coach = load === 'coach';
    const body = coach ? '#2f7f78' : BOARD;
    const gear = coach ? '#f2c14a' : TIMBER;
    k.off(3.4, 1.5, 1.7, '#3d2c22', 0, 0, 0);
    for (const s of both) {
      k.deco(3.5, 0.72, 0.08, body, 0, 0.8, s * 0.86);
      k.deco(0.08, 0.72, 1.8, body, s * 1.72, 0.8, 0);
      k.deco(3.56, 0.1, 0.12, coach ? BRASS : DARK, 0, 1.46, s * 0.88);
      for (const [x, r] of [
        [1.15, 0.56],
        [-1.05, 0.74],
      ]) {
        hoop(k, 'z', x, r, s, r, 8, 0.12, gear, 4, 0.1);
        k.deco(0.24, 0.24, 0.2, DARK, x, r - 0.12, s);
        k.deco(0.15, 0.15, 0.07, GOLD, x, r - 0.075, s * 1.11, { rz: Math.PI / 4 });
      }
      beam(k, [1.7, 0.75, s * 0.3], [3.9, 0.3, s * 0.3], 0.09, gear);
    }
    k.deco(0.1, 0.1, 1.3, gear, 3.5, 0.34, 0);
    if (load === 'open' || load === 'ore') {
      k.deco(3.3, 0.06, 1.6, DARK, 0, 1.5, 0);
      k.deco(0.5, 0.1, 1.5, BOARD, 1.4, 1.75, 0);
      for (const s of both) k.deco(0.34, 0.19, 0.1, TIMBER, 1.4, 1.56, s * 0.6);
      if (load === 'open') {
        k.deco(0.8, 0.5, 0.7, '#e2d3ae', -1, 1.56, 0.2);
        k.deco(0.6, 0.6, 0.6, '#b07a44', 0, 1.56, -0.3);
        k.deco(0.7, 0.4, 0.6, '#e2d3ae', -0.3, 1.56, 0.4);
      } else {
        for (let i = 0; i < 7; i++) {
          const x = -1.2 + i * 0.36;
          const z = ((i % 3) - 1) * 0.3;
          const h = 0.3 + (i % 2) * 0.2 + (i % 3 === 1 ? 0.2 : 0);
          k.deco(0.9 - (i % 3) * 0.2, h, 0.8, STRATA[i % 5], x, 1.56, z);
          if (i % 2) k.deco(0.16, 0.14, 0.16, GOLD, x, 1.56 + h, z, lit);
        }
      }
      return;
    }
    const top = load === 'canvas' ? CANVAS : coach ? body : '#e3b94a';
    k.off(3, 1.3, 1.6, top, 0, 1.5, 0);
    if (load === 'canvas') {
      // A prairie schooner: hoops under a bonnet, puckered round a dark opening at each end.
      k.deco(3.1, 0.26, 1.1, CANVAS, 0, 2.8, 0);
      for (let x = -1.4; x < 1.5; x += 0.7) {
        k.deco(0.1, 1.34, 1.66, TRIM, x, 1.5, 0);
        k.deco(0.1, 0.3, 1.16, TRIM, x, 2.8, 0);
      }
      // An enamel sunset over two mesas, the mark of the stage line.
      for (const s of both) {
        const blue = '#226474';
        k.deco(3.01, 0.16, 0.079, BARN, 0, 1.62, s * 0.816);
        k.deco(2.19, 0.89, 0.07, blue, 0, 1.84, s * 0.834);
        k.deco(2.05, 0.74, 0.06, '#ffbe42', 0, 1.915, s * 0.86);
        k.deco(0.44, 0.44, 0.05, '#fff6cf', s * 0.375, 2.146, s * 0.887, { rz: Math.PI / 4 });
        k.deco(2.08, 0.2, 0.052, BARN, 0, 1.89, s * 0.91);
        k.deco(0.87, 0.23, 0.051, BARN, s * -0.31, 2.071, s * 0.918);
        k.deco(0.49, 0.22, 0.048, BARN, s * -0.37, 2.258, s * 0.923);
        k.deco(0.19, 0.37, 0.05, BARN, s * 0.72, 2.057, s * 0.924);
      }
      for (const s of both) {
        k.deco(0.05, 0.95, 1, INK, s * 1.5, 1.6, 0);
        k.deco(0.12, 0.36, 0.5, CANVAS, s * 1.56, 2.4, 0, { breeze: 0.4 });
      }
      k.deco(0.5, 0.1, 1.5, BOARD, 1.75, 1.55, 0);
    } else if (coach) {
      // A stagecoach: doors and windows, the driver's box, trunks on the roof and a lamp each side.
      k.deco(3.2, 0.12, 1.8, BRASS, 0, 2.8, 0);
      for (const s of both) {
        for (const x of [-0.95, 0, 0.95]) {
          k.deco(0.6, 0.5, 0.05, x ? '#fffaf0' : BRASS, x, 2.05, s * 0.8);
          k.deco(0.46, 0.38, 0.06, INK, x, 2.11, s * 0.81);
        }
        k.deco(0.8, 1.4, 0.04, BARN, 0, 0.9, s * 0.9);
        k.lantern(1.3, 2.3, s * 0.95, 3);
        k.deco(3.2, 0.2, 0.06, DARK, 0, 3, s * 0.85);
      }
      k.deco(0.7, 0.5, 1.5, DARK, 1.85, 1.5, 0);
      k.deco(0.5, 0.12, 1.4, BARN, 1.9, 2, 0);
      k.deco(0.6, 0.9, 1.5, DARK, -1.95, 0.9, 0);
      k.deco(1, 0.45, 0.7, '#8a5a36', -0.6, 2.92, 0.2);
      k.deco(0.7, 0.35, 0.6, BARN, 0.5, 2.92, -0.25);
      k.deco(0.5, 0.3, 0.5, TRIM, -0.5, 3.37, 0.1);
    } else {
      // Bundles of straw, held by two turns of twine per bale.
      k.deco(3.035, 0.064, 1.64, '#ba7b2a', 0, 2.055, 0);
      k.deco(0.048, 1.2, 1.62, '#ba7b2a', 0, 1.51, 0);
      for (const side of both) {
        for (const x of [0.38, 1.1]) k.deco(0.064, 1.31, 1.67, '#936132', x * side, 1.5, 0);
        for (let i = 0; i < 12; i++) {
          const x = (((i * 7) % 12) - 5.5) * 0.242;
          const y = 1.62 + 0.22 * (i % 5);
          k.deco(0.13 + 0.073 * (i % 3), 0.058, 0.039, i % 3 ? '#ffdd71' : '#ce9034', x, y, side * 0.804);
        }
      }
      for (let i = 0; i < 6; i++)
        k.deco(1.1, 0.3, 1.7 - (i % 2) * 0.3, i % 2 ? '#f0cf6a' : '#d9a93e', -1.2 + i * 0.5, 2.7 + (i % 3) * 0.12, 0, {
          breeze: 0.15,
        });
      for (const x of both) {
        for (const z of both) k.deco(0.1, 1.5, 0.1, DARK, x * 1.5, 1.5, z * 0.82);
      }
      beam(k, [0.4, 2.6, 0], [0.9, 3.9, 0], 0.06, BOARD);
      k.deco(0.06, 0.3, 0.4, IRON, 0.36, 2.5, 0, { rz: -0.37 });
    }
  },
);

/** Canvas over a ridge pole, open at both ends: walk through it from south to north. A lantern hangs inside. */
piece('Buildings', 'ground', 'Prospector tent', { c: colour(CANVAS) }, (k, { c }) => {
  for (const s of both) {
    k.off(0.3, 0.9, 3.4, c, s * 1.35, 0, 0);
    k.off(0.35, 0.9, 3.4, c, s * 1.025, 0.9, 0);
    k.off(0.4, 0.5, 3.4, c, s * 0.65, 1.8, 0);
    for (const y of [0.88, 1.78]) k.deco(0.05, 0.06, 3.44, TRIM, s * (y < 1 ? 1.22 : 0.87), y, 0);
    beam(k, [-1.7, 0, s * 1.76], [0.2, 2.85, s * 1.76], 0.1, DARK);
    beam(k, [1.7, 0, s * 1.76], [-0.2, 2.85, s * 1.76], 0.1, DARK);
    for (const t of both) {
      k.deco(0.26, 1.7, 0.04, c, t * 1.02, 0, s * 1.72, { breeze: 0.3 });
      k.deco(0.1, 0.2, 0.1, DARK, t * 1.9, 0, s * 1.2);
    }
  }
  k.off(0.9, 0.3, 3.4, c, 0, 2.3, 0);
  k.deco(0.12, 0.12, 4, DARK, 0, 2.6, 0);
  k.deco(0.04, 0.4, 0.5, TRIM, 1.5, 0.3, 0.5);
  k.deco(0.04, 0.3, 0.3, BARN, -1.2, 1.2, -0.8);
  k.hang(0, 2.3, 0, 0.32);
});

/** A long trough on legs where the creek's gravel is washed. Low cover. */
piece('Cover and props', 'ground', 'Sluice box', {}, k => {
  k.off(4, 0.8, 0.9, TIMBER, 0, 0, 0);
  for (const s of both) {
    k.deco(4.1, 0.3, 0.1, BOARD, 0, 0.7, s * 0.45);
    for (const x of [-1.8, 0, 1.8]) k.deco(0.16, 0.86, 0.16, DARK, x, 0, s * 0.46);
  }
  k.deco(3.9, 0.05, 0.76, WATER, 0, 0.82, 0);
  for (let x = -1.6; x < 1.9; x += 0.5) {
    k.deco(0.07, 0.1, 0.78, DARK, x, 0.8, 0);
    if ((x * 4) % 3) k.deco(0.07, 0.05, 0.07, GOLD, x + 0.12, 0.84, x % 0.3, lit);
  }
  k.deco(0.9, 0.3, 0.8, '#b9a48e', 2.5, 0, 0.1);
  k.deco(0.5, 0.2, 0.5, '#9a8a78', 2.6, 0.3, 0);
  k.deco(0.5, 0.08, 0.5, IRON, -2.5, 0, 0.3);
  k.deco(0.24, 0.05, 0.24, GOLD, -2.5, 0.08, 0.3, lit);
});

piece('Furniture', 'ground', 'Bedroll', {}, k => {
  k.deco(0.8, 0.08, 1.8, '#b5553a', 0, 0, 0);
  for (const z of [-0.5, 0, 0.5]) k.deco(0.82, 0.09, 0.12, CANVAS, 0, 0, z);
  k.deco(0.8, 0.22, 0.3, '#8a5a36', 0, 0, -0.95);
  k.deco(0.84, 0.24, 0.06, INK, 0, 0, -0.95);
  k.deco(0.22, 0.28, 0.22, '#3d6ea8', 0.8, 0, -0.3);
  k.deco(0.26, 0.04, 0.26, '#2c4f7c', 0.8, 0.28, -0.3);
  k.deco(0.06, 0.12, 0.14, '#3d6ea8', 0.8, 0.14, -0.13, { rx: -0.6 });
  k.deco(0.07, 0.07, 0.07, INK, 0.8, 0.32, -0.3);
  k.deco(0.12, 0.11, 0.12, TIN, 0.6, 0, 0.1);
  k.deco(0.34, 0.03, 0.34, TIN, 0.9, 0, 0.3);
});

piece('Nature and rock', 'ground', 'Sagebrush', { k: num(1, 0.5, 2) }, (k, { k: s }) => {
  k.off(1.5 * s, 0.6 * s, 1.2 * s, SAGE, 0, 0, 0, { breeze: 0.06 });
  k.off(0.9 * s, 0.3 * s, 0.8 * s, '#b4c49c', 0.1 * s, 0.6 * s, -0.05 * s, { breeze: 0.24 });
  for (const [x, z] of [
    [-0.5, 0.3],
    [0.45, -0.3],
    [0.1, 0.4],
  ])
    k.deco(0.3 * s, 0.26 * s, 0.3 * s, x > 0.2 ? '#e6d36a' : '#8a9c78', x * s, 0.56 * s, z * s, { breeze: 0.4 });
});
/** Pale and broad, for the creek's banks. It sheds leaves by day, and at night there are fireflies under it. */
piece('Nature and rock', 'ground', 'Cottonwood', { k: num(1.2, 0.6, 2) }, (k, { k: s }) => {
  k.off(0.6 * s, 2.6 * s, 0.6 * s, '#a58a6a', 0, 0, 0);
  beam(k, [0, 1.6 * s, 0], [1.3 * s, 2.9 * s, 0], 0.3 * s, '#a58a6a');
  k.off(3.4 * s, 1.4 * s, 3 * s, '#b5cc5a', 0.2 * s, 2.2 * s, 0, { breeze: 0.16 });
  k.off(2.4 * s, 1.2 * s, 2.2 * s, '#c9d86a', -0.2 * s, 3.5 * s, 0.1 * s, { breeze: 0.48 });
  k.off(1.1 * s, 0.8 * s, 1.1 * s, '#dbe37c', -0.1 * s, 4.6 * s, 0, { breeze: 1, emit: 'leaves' });
  k.deco(1.6 * s, 1 * s, 1.5 * s, '#c9d86a', 1.6 * s, 2.7 * s, 0.3 * s, { breeze: 0.4 });
});

/** Still rocking, with a hat on the seat. Its front is to the south. Nothing stops you walking through it. */
piece('Furniture', 'ground', 'Rocking chair', {}, k => {
  const c = '#8a5a36';
  k.moving({ kind: 'rock', x: 0, y: 0.04, z: 0, yaw: Math.PI / 2, axis: 'across', swing: 0.12, rate: 1.6 }, () => {
    for (const s of both) {
      k.deco(0.05, 0.05, 0.84, c, s * 0.27, 0, 0);
      for (const t of both) k.deco(0.05, 0.05, 0.22, c, s * 0.27, 0.035, t * 0.5, { rx: -t * 0.4 });
      for (const z of [-0.24, 0.22]) k.deco(0.05, z < 0 ? 1.1 : 0.62, 0.05, c, s * 0.27, 0.05, z);
      k.deco(0.07, 0.04, 0.56, c, s * 0.27, 0.66, 0);
    }
    k.deco(0.6, 0.06, 0.54, BOARD, 0, 0.4, 0);
    k.deco(0.6, 0.12, 0.05, c, 0, 1.08, -0.24);
    for (const x of [-0.14, 0, 0.14]) k.deco(0.08, 0.62, 0.03, BOARD, x, 0.46, -0.24);
    k.deco(0.36, 0.04, 0.36, INK, 0.03, 0.46, 0.04);
    k.deco(0.2, 0.12, 0.2, INK, 0.03, 0.5, 0.04);
  });
});
