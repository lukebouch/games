// The rig's paint, pipes and gratings, and how high each thing to stand on is.
import type { Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { beam, disc, type P3 } from '../thrills/timber.ts';

export const OCHRE = '#e39a31';
export const OCHRE2 = '#c47f24';
export const RUST = '#a5532c';
export const DECK2 = '#69727e';
export const STEEL = '#98a2b0';
export const STEEL2 = '#5d6673';
export const INK = '#2a2f3a';
export const CREAM = '#f3ead6';
export const RED = '#d9452f';
export const YEL = '#f6c531';
export const TEAL = '#2b9294';
export const ORANGE = '#ff7a29';
/** The middle of the derrick, and half its width at a height. */
export const DX = 5;
export const DZ = -3;

/** Yellow and black along an edge. */
export function hazard(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number) {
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
export function grate(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, c = STEEL2) {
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
export function pipe(k: Kit, a: P3, b: P3, r: number, c: string, solid = false) {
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
export function valve(k: Kit, x: number, y: number, z: number, c = RED) {
  k.deco(0.1, 0.4, 0.1, STEEL2, x, y, z);
  disc(k, 'deco', 0.26, 0.06, c, x, y + 0.4, z);
  k.deco(0.12, 0.1, 0.12, YEL, x, y + 0.4, z);
}

/** Lattice from a to b, tapering from `r` to `s` either side of the middle, with `n` bays. */
export function boom(k: Kit, a: P3, b: P3, r: number, s: number, n: number, c: string, c2: string) {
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
      for (const j of both) beam(k, at(u, i, j), at(v, i, j), 0.14, 0.14, col, 0);
    }
    for (const j of both) beam(k, at(u, q % 2 ? 1 : -1, j), at(v, q % 2 ? -1 : 1, j), 0.08, 0.08, col);
    for (const i of both) beam(k, at(u, i, q % 2 ? 1 : -1), at(v, i, q % 2 ? -1 : 1), 0.08, 0.08, col);
  }
}
