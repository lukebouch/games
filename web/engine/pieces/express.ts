// Lantern Express. A mountain station at golden hour on the eve of the fox lantern festival: ink-blue tiled roofs with
// lifted corners, vermilion timber, warm plaster and paper lanterns.
import type { Kit } from '../kit.ts';
import { piece } from './piece.ts';

export const paper = '#ffc46b';
export const paperRib = '#e48a3c';
export const tassel = '#d83a2a';
export const stone = '#c2b8a6';
export const stoneDark = '#9d927f';
export const white = '#fbf6ea';
export const both = [-1, 1] as const;
export const glow = { glow: true };
export const Q = Math.PI / 4;
export type Look = { glow?: boolean; breeze?: number; rx?: number; ry?: number; rz?: number };
export type P3 = [number, number, number];

/** Decoration from one point to another, `w` across and `h` thick. */
export function link(k: Kit, a: P3, b: P3, w: number, h: number, c: string, f: Look = {}) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz), h, w, c, a[0] + dx / 2, a[1] + dy / 2 - h / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
    ...f,
  });
}

piece('Nature and rock', 'ground', 'Sakura', {}, k => {
  const bark = '#5b3a33';
  const pinks = ['#f6b3c6', '#f9c8d6', '#ee93b0', '#fde4ec'];
  k.footing(0.6, 2.7, 0.6, bark);
  k.deco(0.72, 0.3, 0.72, '#4a2e28', 0, 0, 0);
  for (const y of [0.7, 1.5, 2.2]) k.deco(0.64, 0.05, 0.64, '#6e4a40', 0, y, 0);
  const ends: P3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    const r = i % 2 ? 2.1 : 2.6;
    const y = 3.6 + (i % 3) * 0.35;
    const mid: P3 = [Math.sin(a) * r * 0.45, 2.9 + (i % 2) * 0.2, Math.cos(a) * r * 0.45];
    const end: P3 = [Math.sin(a) * r, y, Math.cos(a) * r];
    link(k, [0, 2.4, 0], mid, 0.3, 0.3, bark);
    link(k, mid, end, 0.2, 0.2, bark);
    ends.push(end);
  }
  ends.push([0, 4.9, 0]);
  link(k, [0, 2.6, 0], [0.2, 4.5, -0.1], 0.32, 0.32, bark);
  ends.forEach(([x, y, z], i) => {
    k.off(1.7, 1.0, 1.7, pinks[i % 2], x, y - 0.35, z, { breeze: 0.12, emit: i === 6 ? 'petals' : 'blossom' });
    for (let j = 0; j < 3; j++) {
      const a = i * 2.1 + j * 2.1;
      const d = k.rnd(0.6, 1.0);
      k.deco(
        k.rnd(0.7, 1.1),
        k.rnd(0.5, 0.8),
        k.rnd(0.7, 1.1),
        pinks[(i + j) % 4],
        x + Math.sin(a) * d,
        y - 0.3 + k.rnd(-0.1, 0.55),
        z + Math.cos(a) * d,
        { breeze: 0.3 + j * 0.1 },
      );
    }
    k.deco(0.5, 0.4, 0.5, white, x + 0.2, y + 0.45, z - 0.15, { breeze: 0.4 });
    k.deco(0.18, 0.66, 0.18, pinks[2], x + 0.6, y - 0.95, z + 0.4, { breeze: 0.8 });
  });
  for (let i = 0; i < 6; i++) {
    const a = ((i + k.rnd(0.15, 0.85)) * Math.PI) / 3;
    const d = k.rnd(0.6, 2.2);
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d;
    k.deco(0.12, 0.015, 0.09, pinks[i % 4], x, k.surface(x, z, 'point') + 0.005, z, { ry: a });
  }
});
