// The bed of the sea beyond the fence: nobody can swim there, but anyone near the fence looks out over it until the
// water hides it.
import { BufferAttribute, BufferGeometry } from 'three';
import { rgb } from '../kit/three/color.ts';
import type { World } from './world.ts';

/** How far out it goes, in rows that lengthen, and how long a stretch of the fence each step along it is. */
const ROWS = [0, 1.5, 4, 8, 14, 23, 36, 54, 80];
const STEP = 2;

/** A skirt all round the map that starts as the bed is at the fence and evens out as it goes down. */
export function seabed(w: World, level: number) {
  const { h, cap } = w.terrain;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const along: [number, number][] = [];
  for (let x = -hw; x < hw; x += STEP) along.push([x, -hd]);
  for (let z = -hd; z < hd; z += STEP) along.push([hw, z]);
  for (let x = hw; x > -hw; x -= STEP) along.push([x, hd]);
  for (let z = hd; z > -hd; z -= STEP) along.push([-hw, z]);
  const n = along.length;
  const m = ROWS.length;
  const edge = along.map(([x, z]) => {
    const c =
      Math.max(0, Math.min(w.d - 1, Math.floor(z + hd))) * w.w + Math.max(0, Math.min(w.w - 1, Math.floor(x + hw)));
    return { y: Math.min(h[c], level - 1.5), c: rgb(cap[c]) };
  });
  const pos = new Float32Array(n * m * 3);
  const col = new Float32Array(n * m * 3);
  const light = new Uint8Array(n * m * 4);
  const idx: number[] = [];
  const sand = rgb('#b9b48f');
  const deepest = Math.min(level - 14, ...edge.map(e => e.y));
  ROWS.forEach((far, j) =>
    along.forEach(([x, z], i) => {
      // Out from the fence each stretch takes after more of its neighbours, and all of them after the open sea.
      const span = Math.round(far / 3);
      const t = Math.min(1, far / 50);
      const v = j * n + i;
      let y = 0;
      for (let k = -span; k <= span; k++) y += edge[(i + k + n) % n].y;
      y /= 2 * span + 1;
      pos[v * 3] = (x * (hw + far)) / hw;
      pos[v * 3 + 2] = (z * (hd + far)) / hd;
      pos[v * 3 + 1] =
        y + (deepest - y) * t * t * (3 - 2 * t) + (j ? 0.5 * Math.sin(i * 0.71 + j * 2.3) * Math.min(1, far / 8) : 0);
      for (let k = 0; k < 3; k++) col[v * 3 + k] = edge[i].c[k] + (sand[k] - edge[i].c[k]) * Math.min(1, far / 14);
      light[v * 4 + 3] = 255;
      if (j) {
        const a = (j - 1) * n + i;
        const b = (j - 1) * n + ((i + 1) % n);
        const c = j * n + ((i + 1) % n);
        idx.push(a, b, c, a, c, v);
      }
    }),
  );
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('light', new BufferAttribute(light, 4, true));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
