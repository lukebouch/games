// The meshes that the sea of a great wave is drawn with: squares of water in four finenesses for the water round and over
// the island, and one great sheet out to the horizon.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { CELL } from './water.ts';

/** Cells across a patch, and how long that is, in metres. */
export const PATCH = 10;
export const EDGE = PATCH * CELL;

/**
 * A square of patches' worth of water, `step` metres to a square, with a skirt to let down from any of its edges to
 * hide the join with a coarser one. `spot` has where it goes, how big its squares are, and which edges: 1 west, 2 east,
 * 4 north, 8 south.
 */
export function square(step: number, most: number) {
  const size = PATCH * CELL;
  const n = size / step;
  const pos: number[] = [];
  const idx: number[] = [];
  const g = new InstancedBufferGeometry();
  for (let k = -1; k <= n + 1; k++) {
    for (let i = -1; i <= n + 1; i++) {
      const out = i < 0 || k < 0 || i > n || k > n;
      pos.push(Math.min(n, Math.max(0, i)) * step, out ? -0.8 : 0, Math.min(n, Math.max(0, k)) * step);
    }
  }
  const w = n + 3;
  for (let k = 0; k < n + 2; k++) {
    for (let i = 0; i < n + 2; i++) {
      const a = k * w + i;
      idx.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
    }
  }
  flat(g, pos);
  g.setIndex(idx);
  const spot = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
  g.setAttribute('spot', spot);
  g.instanceCount = 0;
  return { g, spot };
}
function flat(g: BufferGeometry, pos: number[]) {
  const nor = new Int8Array((pos.length / 3) * 4);
  for (let i = 1; i < nor.length; i += 4) nor[i] = 127;
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(nor, 4, true));
}
/**
 * The open sea in rows along the wave, close together about its crest and wide apart elsewhere. x is along the way it
 * goes, from the crest, and z across.
 */
export function ocean() {
  const near: number[] = [];
  const pos: number[] = [];
  const idx: number[] = [];
  const g = new BufferGeometry();
  for (let s = 0, d = 2.5; s < 6000; s += d, d = s < 70 ? 2.5 : d * 1.16) near.push(s);
  const rows = [
    ...near
      .slice(1)
      .reverse()
      .map(s => -s),
    ...near,
  ];
  const cols = [-6000, -2600, -1500, ...Array.from({ length: 41 }, (_, i) => -1000 + i * 50), 1500, 2600, 6000];
  for (const s of rows) {
    for (const c of cols) pos.push(s, 0, c);
  }
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let c = 0; c + 1 < cols.length; c++) {
      const a = r * cols.length + c;
      const b = a + cols.length;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  flat(g, pos);
  g.setIndex(idx);
  return g;
}
