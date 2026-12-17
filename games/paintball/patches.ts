// What was baked, made ready for the graphics card: deduplicated, with tight bounds, and in squares that can be left undrawn.
import { BufferAttribute, BufferGeometry, Box3, Sphere, Vector3 } from 'three';
import type { Baked } from './bake.ts';

/** Constant daytime sun and sky lighting, pre-baked into static vertices so the vertex shader skips all per-vertex lighting math. */
export type DayBake = {
  sun: readonly [number, number, number];
  /** Linear directional sun RGB already multiplied by intensity. */
  sunCol: readonly [number, number, number];
  /** Linear hemisphere sky RGB already multiplied by intensity. */
  hemiSky: readonly [number, number, number];
  /** Linear hemisphere ground RGB already multiplied by intensity. */
  hemiGround: readonly [number, number, number];
  bounce: boolean;
  /** When false, indirect + direct are folded into a single attribute and normals are omitted. */
  shadows: boolean;
};

/** Scale used to pack linear HDR static lighting into normalized Uint16 attributes. */
export const DAY_HDR = 4;

const SKY_Y = 0.87621591, SKY_Z = -0.48191875, INV_PI = 1 / Math.PI, BOUNCE = 0.85;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pack16 = (v: number) => Math.max(0, Math.min(65535, Math.round(v / DAY_HDR * 65535)));

/** Builds a compact, deduplicated, cache-local BufferGeometry from a subset of triangles, using Uint16 indices when it fits. */
function compact(b: Baked, indices: ArrayLike<number>, day?: DayBake) {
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
  const pos = new Float32Array(n * 3);
  const box = new Box3(), at = new Vector3();
  const g = new BufferGeometry();
  if (day) {
    const ind = new Uint16Array(n * 4);
    const dir = day.shadows ? new Uint16Array(n * 4) : null;
    const nor = day.shadows ? new Int8Array(n * 4) : null;
    const [sx, sy, sz] = day.sun, [sr, sg, sb] = day.sunCol;
    const [hr, hg, hb] = day.hemiSky, [gr, gg, gb] = day.hemiGround;
    const useBounce = day.bounce;
    for (let i = 0; i < n; i++) {
      const s = uniq[i], s3 = s * 3, d3 = i * 3, s4 = s * 4, d4 = i * 4;
      const x = bp[s3], y = bp[s3 + 1], z = bp[s3 + 2];
      pos[d3] = x; pos[d3 + 1] = y; pos[d3 + 2] = z;
      box.expandByPoint(at.set(x, y, z));
      const nx = bn[s4] / 127, ny = bn[s4 + 1] / 127, nz = bn[s4 + 2] / 127;
      if (nor) { nor[d4] = bn[s4]; nor[d4 + 1] = bn[s4 + 1]; nor[d4 + 2] = bn[s4 + 2]; nor[d4 + 3] = bn[s4 + 3]; }
      const cr = bc[s4] / 65535, cg = bc[s4 + 1] / 65535, cb = bc[s4 + 2] / 65535;
      const lr = bl[s4] / 255, lg = bl[s4 + 1] / 255, lb = bl[s4 + 2] / 255, la = bl[s4 + 3] / 255;
      const hm = 0.5 * (ny * SKY_Y + nz * SKY_Z) + 0.5;
      const amb = useBounce ? Math.min(1, la * 1.3) * (0.75 + 0.25 * smooth(0.15, 0.75, la)) : la;
      const br = useBounce && bo ? bo[s4] / 255 * (2 * BOUNCE) : 0;
      const bg = useBounce && bo ? bo[s4 + 1] / 255 * (2 * BOUNCE) : 0;
      const bb = useBounce && bo ? bo[s4 + 2] / 255 * (2 * BOUNCE) : 0;
      const ir = cr * ((gr + (hr - gr) * hm) * INV_PI * amb + lr * 2 + br);
      const ig = cg * ((gg + (hg - gg) * hm) * INV_PI * amb + lg * 2 + bg);
      const ib = cb * ((gb + (hb - gb) * hm) * INV_PI * amb + lb * 2 + bb);
      const dotNL = Math.max(0, nx * sx + ny * sy + nz * sz);
      const ds = dotNL * INV_PI * (0.8 + 0.2 * Math.min(1, la * 1.15));
      const dr = cr * sr * ds, dg = cg * sg * ds, db = cb * sb * ds;
      if (dir) {
        ind[d4] = pack16(ir); ind[d4 + 1] = pack16(ig); ind[d4 + 2] = pack16(ib); ind[d4 + 3] = bc[s4 + 3];
        dir[d4] = pack16(dr); dir[d4 + 1] = pack16(dg); dir[d4 + 2] = pack16(db); dir[d4 + 3] = dotNL > 0 ? 65535 : 0;
      } else {
        ind[d4] = pack16(ir + dr); ind[d4 + 1] = pack16(ig + dg); ind[d4 + 2] = pack16(ib + db); ind[d4 + 3] = bc[s4 + 3];
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    if (nor) g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('ind', new BufferAttribute(ind, 4, true));
    if (dir) g.setAttribute('dir', new BufferAttribute(dir, 4, true));
  } else {
    const nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), light = new Uint8Array(n * 4);
    const bounce = bo ? new Uint8Array(n * 4) : null;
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
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('color', new BufferAttribute(col, 4, true));
    g.setAttribute('light', new BufferAttribute(light, 4, true));
    if (bounce) g.setAttribute('bounce', new BufferAttribute(bounce, 4, true));
  }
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
export function shape(b: Baked, day?: DayBake) {
  return compact(b, b.idx, day);
}
/** Splits a baked mesh into compact, frustum-cullable squares `step` metres wide. */
export function patches(b: Baked, step: number, posOnly = false, day?: DayBake) {
  const { pos, idx } = b;
  const lists = new Map<number, number[]>();
  for (let i = 0; i < idx.length; i += 3) {
    const v = idx[i] * 3, k = Math.floor(pos[v] / step) * 1000 + Math.floor(pos[v + 2] / step);
    let l = lists.get(k);
    if (!l) lists.set(k, l = []);
    l.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return [...lists.values()].map(l => posOnly ? compactGround(b, l) : compact(b, l, day));
}
