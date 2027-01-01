// The bed of the sea beyond the fence: nobody can swim there, but anyone near the fence looks out over it until the
// water hides it.
import { BufferAttribute, BufferGeometry } from 'three';
import { rgb } from '../kit/three/color.ts';
import type { World } from './world.ts';

/** How far out it goes, in rows that lengthen, and the longest stretch along the fence. */
const ROWS = [0, 1.5, 4, 8, 14, 23, 36, 54, 80];
const STEP = 2;

/** A skirt all round the map that starts as the bed is at the fence and evens out as it goes down. */
export function seabed(w: World, level: number) {
  const { h, cap } = w.terrain;
  const hw = w.w / 2;
  const hd = w.d / 2;
  // Walk the inside cells clockwise. On the south and west sides the cell starts one metre before its
  // corner. Keep every height change, even where a single metre dips between two higher neighbours.
  const edge: { x: number; z: number; y: number; c: ReturnType<typeof rgb> }[] = [];
  const add = (x: number, z: number, c: number, i: number) => {
    const y = Math.min(h[c], level - 1.5);
    if (i % STEP === 0 || edge.at(-1)?.y !== y) edge.push({ x, z, y, c: rgb(cap[c]) });
  };
  for (let i = 0; i < w.w; i++) add(i - hw, -hd, i, i);
  for (let i = 0; i < w.d; i++) add(hw, i - hd, (i + 1) * w.w - 1, i);
  for (let i = 0; i < w.w; i++) add(hw - i, hd, w.w * w.d - 1 - i, i);
  for (let i = 0; i < w.d; i++) add(-hw, hd - i, (w.d - 1 - i) * w.w, i);
  const n = edge.length;
  let next = n * ROWS.length;
  const count = next + edge.filter((e, i) => e.y !== edge[(i + 1) % n].y).length;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const light = new Uint8Array(count * 4);
  const idx: number[] = [];
  const sand = rgb('#b9b48f');
  const deepest = Math.min(level - 14, ...edge.map(e => e.y));
  ROWS.forEach((far, j) =>
    edge.forEach(({ x, z }, i) => {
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
        if (j === 1 && edge[a].y !== edge[b].y) {
          // The terrain steps vertically here. Carry the flat ledge to its end and close the riser.
          const end = next++;
          pos.set([edge[b].x, edge[a].y, edge[b].z], end * 3);
          col.set(edge[a].c, end * 3);
          light[end * 4 + 3] = 255;
          idx.push(a, end, c, end, b, c);
        } else idx.push(a, b, c);
        idx.push(a, c, v);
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
