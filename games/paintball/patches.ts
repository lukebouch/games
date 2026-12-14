// What was baked, made ready for the graphics card: deduplicated, with tight bounds, and in squares that can be left undrawn.
import { BufferAttribute, BufferGeometry, Box3, Sphere, Vector3 } from 'three';
import type { Baked } from './bake.ts';

/** Builds a compact, deduplicated, cache-local BufferGeometry from a subset of triangles, using Uint16 indices when it fits. */
function compact(b: Baked, indices: ArrayLike<number>) {
  const { pos: bp, nor: bn, col: bc, light: bl, bounce: bo } = b;
  const remap = new Map<string, number>();
  const uniq: number[] = [];
  const count = indices.length;
  const outIdx = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const s = indices[i], s3 = s * 3, s4 = s * 4;
    const key = `${Math.round(bp[s3] * 1000)},${Math.round(bp[s3 + 1] * 1000)},${Math.round(bp[s3 + 2] * 1000)},${bn[s4]},${bn[s4 + 1]},${bn[s4 + 2]},${bc[s4]},${bc[s4 + 1]},${bc[s4 + 2]},${bc[s4 + 3]},${bl[s4]},${bl[s4 + 1]},${bl[s4 + 2]},${bl[s4 + 3]}${bo ? `,${bo[s4]},${bo[s4 + 1]},${bo[s4 + 2]}` : ''}`;
    let dst = remap.get(key);
    if (dst === undefined) { dst = uniq.length; remap.set(key, dst); uniq.push(s); }
    outIdx[i] = dst;
  }
  const n = uniq.length;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), light = new Uint8Array(n * 4);
  const bounce = bo ? new Uint8Array(n * 4) : null;
  const box = new Box3(), at = new Vector3();
  for (let i = 0; i < n; i++) {
    const s = uniq[i], s3 = s * 3, d3 = i * 3, s4 = s * 4, d4 = i * 4;
    const x = bp[s3], y = bp[s3 + 1], z = bp[s3 + 2];
    pos[d3] = x; pos[d3 + 1] = y; pos[d3 + 2] = z;
    box.expandByPoint(at.set(x, y, z));
    nor[d4] = bn[s4]; nor[d4 + 1] = bn[s4 + 1]; nor[d4 + 2] = bn[s4 + 2]; nor[d4 + 3] = bn[s4 + 3];
    col[d4] = bc[s4]; col[d4 + 1] = bc[s4 + 1]; col[d4 + 2] = bc[s4 + 2]; col[d4 + 3] = bc[s4 + 3];
    light[d4] = bl[s4]; light[d4 + 1] = bl[s4 + 1]; light[d4 + 2] = bl[s4 + 2]; light[d4 + 3] = bl[s4 + 3];
    if (bounce && bo) { bounce[d4] = bo[s4]; bounce[d4 + 1] = bo[s4 + 1]; bounce[d4 + 2] = bo[s4 + 2]; bounce[d4 + 3] = bo[s4 + 3]; }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 4, true));
  g.setAttribute('color', new BufferAttribute(col, 4, true));
  g.setAttribute('light', new BufferAttribute(light, 4, true));
  if (bounce) g.setAttribute('bounce', new BufferAttribute(bounce, 4, true));
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(outIdx) : outIdx, 1));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}
/** Position-only BufferGeometry for smooth ground plateaus whose colour, light, and bounce come from textures. */
function compactGround(b: Baked, indices: ArrayLike<number>) {
  const { pos: bp } = b;
  const remap = new Map<string, number>();
  const uniq: number[] = [];
  const count = indices.length;
  const outIdx = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const s = indices[i], s3 = s * 3;
    const key = `${Math.round(bp[s3] * 1000)},${Math.round(bp[s3 + 1] * 1000)},${Math.round(bp[s3 + 2] * 1000)}`;
    let dst = remap.get(key);
    if (dst === undefined) { dst = uniq.length; remap.set(key, dst); uniq.push(s); }
    outIdx[i] = dst;
  }
  const n = uniq.length;
  const pos = new Float32Array(n * 3);
  const box = new Box3(), at = new Vector3();
  for (let i = 0; i < n; i++) {
    const s3 = uniq[i] * 3, d3 = i * 3;
    const x = bp[s3], y = bp[s3 + 1], z = bp[s3 + 2];
    pos[d3] = x; pos[d3 + 1] = y; pos[d3 + 2] = z;
    box.expandByPoint(at.set(x, y, z));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(outIdx) : outIdx, 1));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}
/** What was baked, deduplicated for the graphics card, with tight bounds and Uint16 indices when it fits. */
export function shape(b: Baked) {
  return compact(b, b.idx);
}
/** Splits a baked mesh into compact, frustum-cullable squares `step` metres wide. */
export function patches(b: Baked, step: number, posOnly = false) {
  const { pos, idx } = b;
  const lists = new Map<number, number[]>();
  for (let i = 0; i < idx.length; i += 3) {
    const v = idx[i] * 3, k = Math.floor(pos[v] / step) * 1000 + Math.floor(pos[v + 2] / step);
    let l = lists.get(k);
    if (!l) lists.set(k, l = []);
    l.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return [...lists.values()].map(l => posOnly ? compactGround(b, l) : compact(b, l));
}
