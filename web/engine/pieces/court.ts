// Castle Creek's castle, dressed for the Duck Fair: the great keep, and the banners, well, tables and braziers of its
// yard and walls.
import type { Kit } from '../kit.ts';
import { both } from './parts.ts';
import { num, piece } from './piece.ts';

/** The castle's livery, a gold duck on green: neither team's. */
export const GREEN = '#2f6b46';
export const GOLD = '#ffca29';
export const GILT = '#d9a01a';
export const BILL = '#f0892a';
export const INK = '#2d2a2e';
export const STONE = '#e6d9bc';
export const STONE2 = '#cdbd9b';
export const TRIM = '#f6eedb';
export const IRON = '#55595f';
export const OAK = '#8a5a36';
export const BOARD = '#b98352';
export const BRONZE = '#d9a441';
export const VELVET = '#8e2f4f';
export const FLAME = '#ff7a2b';
export const BLAZE = '#ffc94a';
export const FLOOR = '#c19a6b';
export const CLOTH = '#f7f0de';

/** A trestle table along x laid for the fair, with a bench each side: waist-high cover. Its food is only drawn. */
export function feast(k: Kit, x: number, y: number, z: number, l: number) {
  k.off(l, 0.1, 1, BOARD, x, y + 0.78, z);
  // Boards under the top stop paint low down, and nobody wedges in.
  k.off(l - 0.5, 0.78, 0.5, OAK, x, y, z);
  k.deco(l + 0.04, 0.02, 1.04, CLOTH, x, y + 0.88, z);
  k.deco(l - 0.2, 0.02, 0.38, GREEN, x, y + 0.9, z);
  for (const e of both) {
    k.box(l - 0.3, 0.45, 0.35, OAK, x, y, z + e * 0.85);
    k.deco(0.12, 0.78, 0.9, OAK, x + e * (l / 2 - 0.35), y, z);
    k.deco(l + 0.04, 0.3, 0.03, CLOTH, x, y + 0.6, z + e * 0.52);
    k.deco(l - 0.2, 0.022, 0.04, GOLD, x, y + 0.9, z + e * 0.19);
  }
  const n = Math.max(2, Math.round((l - 0.4) / 1.1));
  const t = y + 0.92;
  for (let i = 0; i < n; i++) {
    const u = x + ((i - (n - 1) / 2) * (l - 1)) / (n - 1);
    const d = (i % 2 ? 1 : -1) * 0.32;
    // Something for every place: tankards by the edge, and down the runner a loaf, a pie, the roast, fruit and cheese.
    k.deco(0.12, 0.2, 0.12, '#aeb4bd', u + 0.3, t - 0.02, z - d);
    if (i % 5 === 0) {
      k.deco(0.38, 0.15, 0.22, '#d39a52', u, t, z);
      k.deco(0.3, 0.06, 0.15, '#b97a3a', u, t + 0.15, z);
    } else if (i % 5 === 1) {
      k.deco(0.44, 0.09, 0.44, '#e2ad5f', u, t, z);
      k.deco(0.3, 0.03, 0.3, '#a33a55', u, t + 0.09, z);
      k.deco(0.06, 0.04, 0.3, '#e2ad5f', u, t + 0.1, z);
    } else if (i % 5 === 2) {
      k.deco(0.64, 0.03, 0.42, '#c9ced6', u, t, z);
      k.deco(0.42, 0.22, 0.28, '#9a4c28', u, t + 0.03, z);
      k.deco(0.1, 0.08, 0.08, CLOTH, u + 0.26, t + 0.12, z);
    } else if (i % 5 === 3) {
      k.deco(0.42, 0.08, 0.42, OAK, u, t, z);
      k.deco(0.13, 0.13, 0.13, '#d83a3a', u - 0.08, t + 0.08, z - 0.06);
      k.deco(0.13, 0.13, 0.13, '#f2cf3a', u + 0.08, t + 0.08, z + 0.05);
      k.deco(0.12, 0.12, 0.12, '#7cc24a', u, t + 0.19, z);
    } else {
      k.deco(0.32, 0.17, 0.24, '#f3cf55', u, t, z);
      k.deco(0.1, 0.06, 0.1, '#e8b53e', u - 0.08, t + 0.08, z + 0.13);
    }
  }
}

// The same carved bird on the high weather vane and the little roofs over the wells.
export function carvedDuck(k: Kit, x: number, y: number, z: number, scale: number) {
  const part = (w: number, h: number, d: number, c: string, u: number, v: number, side = 0, rz = 0) =>
    k.deco(w * scale, h * scale, d * scale, c, x + u * scale, y + v * scale, z + side * scale, { rz });
  part(1.72, 0.29, 1.06, GILT, -0.22, 0);
  part(2.23, 0.94, 1.42, GOLD, -0.2, 0.24);
  part(0.66, 0.48, 0.91, GOLD, -1.32, 0.8, 0, -0.45);
  part(1.22, 1.17, 1.26, GOLD, 0.65, 1.1);
  part(0.75, 0.31, 0.94, BILL, 1.56, 1.29);
  for (const s of both) {
    part(0.27, 0.28, 0.1, INK, 0.88, 1.77, 0.65 * s);
    part(0.09, 0.09, 0.05, TRIM, 0.94, 1.91, 0.71 * s);
    part(1.11, 0.51, 0.2, GILT, -0.39, 0.47, 0.76 * s, -0.18);
  }
}

piece('Furniture', 'ground', 'Feast table', { l: num(4, 2.5, 8) }, (k, v) => feast(k, 0, 0, 0, v.l));

/**
 * The spring the golden duck led the settlers to: a stone kerb round the water to crouch behind, and a bucket swinging
 * under a little roof.
 */
piece('Landmarks', 'ground', 'Castle well', {}, k => {
  for (const e of both) {
    k.off(2.2, 1, 0.35, STONE, 0, 0, e * 0.925, { hide: true });
    k.off(0.35, 1, 1.5, STONE, e * 0.925, 0, 0, { hide: true });
  }
  k.barrier(1.5, 2.4, 1.5, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    k.deco(0.34, i % 2 ? 0.9 : 0.92, 0.94, i % 2 ? STONE : STONE2, c * 0.94, 0, s * 0.94, { ry: -a });
    k.deco(0.44, 0.12, 0.99, TRIM, c * 0.96, 0.9, s * 0.96, { ry: -a });
  }
  k.deco(1.45, 0.04, 1.45, '#4fc3d6', 0, 0.62, 0);
  k.deco(1.45, 0.04, 1.45, '#4fc3d6', 0, 0.62, 0, { ry: Math.PI / 4 });
  k.deco(0.3, 0.02, 0.12, '#c8f6ff', 0.2, 0.66, -0.2);
  for (const e of both) k.off(0.2, 1.6, 0.2, OAK, e * 0.95, 1, 0);
  k.deco(1.7, 0.2, 0.2, BOARD, 0, 1.7, 0);
  k.deco(0.3, 0.08, 0.08, IRON, 0.98, 1.76, 0);
  k.deco(0.06, 0.34, 0.06, IRON, 1.12, 1.6, 0);
  k.deco(0.06, 0.06, 0.24, IRON, 1.12, 1.56, 0.12);
  k.off(2.7, 0.18, 2, GREEN, 0, 2.6, 0);
  k.off(2.7, 0.2, 1.3, '#3d7f55', 0, 2.78, 0);
  k.off(2.7, 0.2, 0.6, GREEN, 0, 2.98, 0);
  for (const e of both) k.deco(2.8, 0.08, 0.08, GOLD, 0, 2.58, e * 1.02);
  carvedDuck(k, 0, 3.18, 0, 0.24);
  k.moving({ kind: 'rock', x: 0, y: 1.8, z: 0, yaw: 0, axis: 'across', swing: 0.12, rate: 1.3 }, () => {
    k.deco(0.03, 0.6, 0.03, '#cbb98e', 0.25, 1.2, 0);
    k.deco(0.3, 0.28, 0.3, OAK, 0.25, 0.92, 0);
    k.deco(0.32, 0.05, 0.32, IRON, 0.25, 1.1, 0);
  });
});
