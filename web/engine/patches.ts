// What was baked, made ready for the graphics card: compact, with tight bounds, and in squares that can be left
// undrawn.
import { BufferAttribute, BufferGeometry, Box3, Sphere, Vector3 } from 'three';
import type { Baked } from './bake.ts';

/**
 * Constant daytime sun and sky lighting, pre-baked into static vertices so the vertex shader skips all per-vertex
 * lighting math.
 */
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

const SKY_Y = 0.87621591;
const SKY_Z = -0.48191875;
const INV_PI = 1 / Math.PI;
const BOUNCE = 0.85;
const INV127 = 1 / 127;
const INV65535 = 1 / 65535;
const INV255 = 1 / 255;
const BOUNCE_SCALE = (2 * BOUNCE) / 255;
const SCALE16 = 65535 / DAY_HDR;

/** Reusable generation-stamped scratch buffers for O(1) vertex remapping on general meshes. */
type Scratch = { seenGen: Uint32Array; seenDst: Int32Array; uniq: Int32Array; gen: number };
const makeScratch = (n: number): Scratch => ({
  seenGen: new Uint32Array(n),
  seenDst: new Int32Array(n),
  uniq: new Int32Array(Math.min(n, 1 << 16)),
  gen: 0,
});

/**
 * Builds a BufferGeometry directly from quad indices (4 consecutive verts per quad) without per-vertex remapping
 * tables.
 */
function packQuads(b: Baked, quadIds: Int32Array, start: number, end: number, posOnly: boolean, day?: DayBake) {
  const numQ = end - start;
  const n = numQ * 4;
  const { pos: bp, nor: bn, col: bc, light: bl, bounce: bo, idx: bIdx } = b;
  const pos = new Float32Array(n * 3);
  const use16 = n <= 65535;
  const outIdx = use16 ? new Uint16Array(numQ * 6) : new Uint32Array(numQ * 6);
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  const g = new BufferGeometry();

  if (posOnly) {
    for (let qi = 0; qi < numQ; qi++) {
      const q = quadIds[start + qi];
      const sv = q * 4;
      const dv = qi * 4;
      const s3 = sv * 3;
      const d3 = dv * 3;
      const si = q * 6;
      const di = qi * 6;
      for (let c = 0; c < 12; c += 3) {
        const x = bp[s3 + c];
        const y = bp[s3 + c + 1];
        const z = bp[s3 + c + 2];
        pos[d3 + c] = x;
        pos[d3 + c + 1] = y;
        pos[d3 + c + 2] = z;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      if (bIdx[si] === sv) {
        outIdx[di] = dv;
        outIdx[di + 1] = dv + 1;
        outIdx[di + 2] = dv + 2;
        outIdx[di + 3] = dv;
        outIdx[di + 4] = dv + 2;
        outIdx[di + 5] = dv + 3;
      } else {
        outIdx[di] = dv + 1;
        outIdx[di + 1] = dv + 2;
        outIdx[di + 2] = dv + 3;
        outIdx[di + 3] = dv + 1;
        outIdx[di + 4] = dv + 3;
        outIdx[di + 5] = dv;
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
  } else if (day) {
    const ind = new Uint16Array(n * 4);
    const dir = day.shadows ? new Uint16Array(n * 4) : null;
    const nor = day.shadows ? new Int8Array(n * 4) : null;
    const [sx, sy, sz] = day.sun;
    const [sr, sg, sb] = day.sunCol;
    const [hr, hg, hb] = day.hemiSky;
    const [gr, gg, gb] = day.hemiGround;
    const dhr = hr - gr;
    const dhg = hg - gg;
    const dhb = hb - gb;
    const useBounce = day.bounce && !!bo;
    const doBounceCurve = day.bounce;
    for (let qi = 0; qi < numQ; qi++) {
      const q = quadIds[start + qi];
      const sv = q * 4;
      const dv = qi * 4;
      const si = q * 6;
      const di = qi * 6;
      if (bIdx[si] === sv) {
        outIdx[di] = dv;
        outIdx[di + 1] = dv + 1;
        outIdx[di + 2] = dv + 2;
        outIdx[di + 3] = dv;
        outIdx[di + 4] = dv + 2;
        outIdx[di + 5] = dv + 3;
      } else {
        outIdx[di] = dv + 1;
        outIdx[di + 1] = dv + 2;
        outIdx[di + 2] = dv + 3;
        outIdx[di + 3] = dv + 1;
        outIdx[di + 4] = dv + 3;
        outIdx[di + 5] = dv;
      }
      // All 4 vertices of a quad share the same normal and base RGB colour.
      const s40 = sv * 4;
      const d40 = dv * 4;
      const s30 = sv * 3;
      const d30 = dv * 3;
      const bnx = bn[s40];
      const bny = bn[s40 + 1];
      const bnz = bn[s40 + 2];
      const nx = bnx * INV127;
      const ny = bny * INV127;
      const nz = bnz * INV127;
      const hm = 0.5 * (ny * SKY_Y + nz * SKY_Z) + 0.5;
      const hmr = (gr + dhr * hm) * INV_PI;
      const hmg = (gg + dhg * hm) * INV_PI;
      const hmb = (gb + dhb * hm) * INV_PI;
      const dotNL = nx * sx + ny * sy + nz * sz;
      const nlPos = dotNL > 0;
      const nlPi = nlPos ? dotNL * INV_PI : 0;
      const dirFlag = nlPos ? 65535 : 0;
      const cr = bc[s40] * INV65535;
      const cg = bc[s40 + 1] * INV65535;
      const cb = bc[s40 + 2] * INV65535;
      const bl0 = bl[s40];
      const bl1 = bl[s40 + 1];
      const bl2 = bl[s40 + 2];
      const bl3 = bl[s40 + 3];
      const sameLight =
        bl0 === bl[s40 + 4] &&
        bl1 === bl[s40 + 5] &&
        bl2 === bl[s40 + 6] &&
        bl3 === bl[s40 + 7] &&
        bl0 === bl[s40 + 8] &&
        bl1 === bl[s40 + 9] &&
        bl2 === bl[s40 + 10] &&
        bl3 === bl[s40 + 11] &&
        bl0 === bl[s40 + 12] &&
        bl1 === bl[s40 + 13] &&
        bl2 === bl[s40 + 14] &&
        bl3 === bl[s40 + 15] &&
        (!useBounce ||
          (bo![s40] === bo![s40 + 4] &&
            bo![s40 + 1] === bo![s40 + 5] &&
            bo![s40 + 2] === bo![s40 + 6] &&
            bo![s40] === bo![s40 + 8] &&
            bo![s40 + 1] === bo![s40 + 9] &&
            bo![s40 + 2] === bo![s40 + 10] &&
            bo![s40] === bo![s40 + 12] &&
            bo![s40 + 1] === bo![s40 + 13] &&
            bo![s40 + 2] === bo![s40 + 14]));
      if (sameLight) {
        const lr = bl0 * (2 * INV255);
        const lg = bl1 * (2 * INV255);
        const lb = bl2 * (2 * INV255);
        const la = bl3 * INV255;
        let amb = la;
        if (doBounceCurve) {
          const t = la <= 0.15 ? 0 : la >= 0.75 ? 1 : (la - 0.15) * (1 / 0.6);
          const la13 = la * 1.3;
          amb = (la13 < 1 ? la13 : 1) * (0.75 + 0.25 * t * t * (3 - 2 * t));
        }
        const br = useBounce ? bo![s40] * BOUNCE_SCALE : 0;
        const bg = useBounce ? bo![s40 + 1] * BOUNCE_SCALE : 0;
        const bb = useBounce ? bo![s40 + 2] * BOUNCE_SCALE : 0;
        const ir = cr * (hmr * amb + lr + br);
        const ig = cg * (hmg * amb + lg + bg);
        const ib = cb * (hmb * amb + lb + bb);
        const la115 = la * 1.15;
        const ds = nlPos ? nlPi * (0.8 + 0.2 * (la115 < 1 ? la115 : 1)) : 0;
        const dr = cr * sr * ds;
        const dg = cg * sg * ds;
        const db = cb * sb * ds;
        let qIr = 0;
        let qIg = 0;
        let qIb = 0;
        let qDr = 0;
        let qDg = 0;
        let qDb = 0;
        if (dir) {
          qIr = ir <= 0 ? 0 : ir >= DAY_HDR ? 65535 : (ir * SCALE16 + 0.5) | 0;
          qIg = ig <= 0 ? 0 : ig >= DAY_HDR ? 65535 : (ig * SCALE16 + 0.5) | 0;
          qIb = ib <= 0 ? 0 : ib >= DAY_HDR ? 65535 : (ib * SCALE16 + 0.5) | 0;
          qDr = dr <= 0 ? 0 : dr >= DAY_HDR ? 65535 : (dr * SCALE16 + 0.5) | 0;
          qDg = dg <= 0 ? 0 : dg >= DAY_HDR ? 65535 : (dg * SCALE16 + 0.5) | 0;
          qDb = db <= 0 ? 0 : db >= DAY_HDR ? 65535 : (db * SCALE16 + 0.5) | 0;
        } else {
          const sr0 = ir + dr;
          const sg0 = ig + dg;
          const sb0 = ib + db;
          qIr = sr0 <= 0 ? 0 : sr0 >= DAY_HDR ? 65535 : (sr0 * SCALE16 + 0.5) | 0;
          qIg = sg0 <= 0 ? 0 : sg0 >= DAY_HDR ? 65535 : (sg0 * SCALE16 + 0.5) | 0;
          qIb = sb0 <= 0 ? 0 : sb0 >= DAY_HDR ? 65535 : (sb0 * SCALE16 + 0.5) | 0;
        }
        for (let v = 0; v < 4; v++) {
          const s3 = s30 + v * 3;
          const d3 = d30 + v * 3;
          const d4 = d40 + v * 4;
          const x = bp[s3];
          const y = bp[s3 + 1];
          const z = bp[s3 + 2];
          pos[d3] = x;
          pos[d3 + 1] = y;
          pos[d3 + 2] = z;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
          if (nor) {
            nor[d4] = bnx;
            nor[d4 + 1] = bny;
            nor[d4 + 2] = bnz;
            nor[d4 + 3] = bn[s40 + v * 4 + 3];
          }
          ind[d4] = qIr;
          ind[d4 + 1] = qIg;
          ind[d4 + 2] = qIb;
          ind[d4 + 3] = bc[s40 + v * 4 + 3];
          if (dir) {
            dir[d4] = qDr;
            dir[d4 + 1] = qDg;
            dir[d4 + 2] = qDb;
            dir[d4 + 3] = dirFlag;
          }
        }
      } else {
        for (let v = 0; v < 4; v++) {
          const s3 = s30 + v * 3;
          const d3 = d30 + v * 3;
          const s4 = s40 + v * 4;
          const d4 = d40 + v * 4;
          const x = bp[s3];
          const y = bp[s3 + 1];
          const z = bp[s3 + 2];
          pos[d3] = x;
          pos[d3 + 1] = y;
          pos[d3 + 2] = z;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
          if (nor) {
            nor[d4] = bnx;
            nor[d4 + 1] = bny;
            nor[d4 + 2] = bnz;
            nor[d4 + 3] = bn[s40 + v * 4 + 3];
          }
          const lr = bl[s4] * (2 * INV255);
          const lg = bl[s4 + 1] * (2 * INV255);
          const lb = bl[s4 + 2] * (2 * INV255);
          const la = bl[s4 + 3] * INV255;
          let amb = la;
          if (doBounceCurve) {
            const t = la <= 0.15 ? 0 : la >= 0.75 ? 1 : (la - 0.15) * (1 / 0.6);
            const la13 = la * 1.3;
            amb = (la13 < 1 ? la13 : 1) * (0.75 + 0.25 * t * t * (3 - 2 * t));
          }
          const br = useBounce ? bo![s4] * BOUNCE_SCALE : 0;
          const bg = useBounce ? bo![s4 + 1] * BOUNCE_SCALE : 0;
          const bb = useBounce ? bo![s4 + 2] * BOUNCE_SCALE : 0;
          const ir = cr * (hmr * amb + lr + br);
          const ig = cg * (hmg * amb + lg + bg);
          const ib = cb * (hmb * amb + lb + bb);
          const la115 = la * 1.15;
          const ds = nlPos ? nlPi * (0.8 + 0.2 * (la115 < 1 ? la115 : 1)) : 0;
          const dr = cr * sr * ds;
          const dg = cg * sg * ds;
          const db = cb * sb * ds;
          if (dir) {
            ind[d4] = ir <= 0 ? 0 : ir >= DAY_HDR ? 65535 : (ir * SCALE16 + 0.5) | 0;
            ind[d4 + 1] = ig <= 0 ? 0 : ig >= DAY_HDR ? 65535 : (ig * SCALE16 + 0.5) | 0;
            ind[d4 + 2] = ib <= 0 ? 0 : ib >= DAY_HDR ? 65535 : (ib * SCALE16 + 0.5) | 0;
            ind[d4 + 3] = bc[s4 + 3];
            dir[d4] = dr <= 0 ? 0 : dr >= DAY_HDR ? 65535 : (dr * SCALE16 + 0.5) | 0;
            dir[d4 + 1] = dg <= 0 ? 0 : dg >= DAY_HDR ? 65535 : (dg * SCALE16 + 0.5) | 0;
            dir[d4 + 2] = db <= 0 ? 0 : db >= DAY_HDR ? 65535 : (db * SCALE16 + 0.5) | 0;
            dir[d4 + 3] = dirFlag;
          } else {
            const sr0 = ir + dr;
            const sg0 = ig + dg;
            const sb0 = ib + db;
            ind[d4] = sr0 <= 0 ? 0 : sr0 >= DAY_HDR ? 65535 : (sr0 * SCALE16 + 0.5) | 0;
            ind[d4 + 1] = sg0 <= 0 ? 0 : sg0 >= DAY_HDR ? 65535 : (sg0 * SCALE16 + 0.5) | 0;
            ind[d4 + 2] = sb0 <= 0 ? 0 : sb0 >= DAY_HDR ? 65535 : (sb0 * SCALE16 + 0.5) | 0;
            ind[d4 + 3] = bc[s4 + 3];
          }
        }
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    if (nor) g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('ind', new BufferAttribute(ind, 4, true));
    if (dir) g.setAttribute('dir', new BufferAttribute(dir, 4, true));
  } else {
    const nor = new Int8Array(n * 4);
    const col = new Uint16Array(n * 4);
    const light = new Uint8Array(n * 4);
    const bounce = bo ? new Uint8Array(n * 4) : null;
    for (let qi = 0; qi < numQ; qi++) {
      const q = quadIds[start + qi];
      const sv = q * 4;
      const dv = qi * 4;
      const si = q * 6;
      const di = qi * 6;
      if (bIdx[si] === sv) {
        outIdx[di] = dv;
        outIdx[di + 1] = dv + 1;
        outIdx[di + 2] = dv + 2;
        outIdx[di + 3] = dv;
        outIdx[di + 4] = dv + 2;
        outIdx[di + 5] = dv + 3;
      } else {
        outIdx[di] = dv + 1;
        outIdx[di + 1] = dv + 2;
        outIdx[di + 2] = dv + 3;
        outIdx[di + 3] = dv + 1;
        outIdx[di + 4] = dv + 3;
        outIdx[di + 5] = dv;
      }
      const s3 = sv * 3;
      const d3 = dv * 3;
      const s4 = sv * 4;
      const d4 = dv * 4;
      for (let c = 0; c < 12; c += 3) {
        const x = bp[s3 + c];
        const y = bp[s3 + c + 1];
        const z = bp[s3 + c + 2];
        pos[d3 + c] = x;
        pos[d3 + c + 1] = y;
        pos[d3 + c + 2] = z;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      for (let c = 0; c < 16; c++) {
        nor[d4 + c] = bn[s4 + c];
        col[d4 + c] = bc[s4 + c];
        light[d4 + c] = bl[s4 + c];
      }
      if (bounce && bo) {
        for (let c = 0; c < 16; c++) bounce[d4 + c] = bo[s4 + c];
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('color', new BufferAttribute(col, 4, true));
    g.setAttribute('light', new BufferAttribute(light, 4, true));
    if (bounce) g.setAttribute('bounce', new BufferAttribute(bounce, 4, true));
  }
  g.setIndex(new BufferAttribute(outIdx, 1));
  const box = new Box3(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}

/** General fallback for non-quad subsets. */
function compact(b: Baked, indices: ArrayLike<number>, posOnly: boolean, day?: DayBake, sc?: Scratch) {
  const { pos: bp, nor: bn, col: bc, light: bl, bounce: bo } = b;
  const vertCount = bp.length / 3;
  const sctx = sc ?? makeScratch(vertCount);
  if (sctx.seenGen.length < vertCount) {
    sctx.seenGen = new Uint32Array(vertCount);
    sctx.seenDst = new Int32Array(vertCount);
    sctx.gen = 0;
  }
  const gen = ++sctx.gen;
  const seenGen = sctx.seenGen;
  const seenDst = sctx.seenDst;
  const count = indices.length;
  const outIdx = new Uint32Array(count);
  const maxUniq = vertCount < count ? vertCount : count;
  if (sctx.uniq.length < maxUniq) sctx.uniq = new Int32Array(maxUniq);
  const uniq = sctx.uniq;
  let n = 0;
  for (let i = 0; i < count; i++) {
    const s = indices[i];
    if (seenGen[s] === gen) {
      outIdx[i] = seenDst[s];
    } else {
      const dst = n++;
      seenGen[s] = gen;
      seenDst[s] = dst;
      uniq[dst] = s;
      outIdx[i] = dst;
    }
  }
  const pos = new Float32Array(n * 3);
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  const g = new BufferGeometry();
  if (posOnly) {
    for (let i = 0; i < n; i++) {
      const s3 = uniq[i] * 3;
      const d3 = i * 3;
      const x = bp[s3];
      const y = bp[s3 + 1];
      const z = bp[s3 + 2];
      pos[d3] = x;
      pos[d3 + 1] = y;
      pos[d3 + 2] = z;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
  } else if (day) {
    const ind = new Uint16Array(n * 4);
    const dir = day.shadows ? new Uint16Array(n * 4) : null;
    const nor = day.shadows ? new Int8Array(n * 4) : null;
    const [sx, sy, sz] = day.sun;
    const [sr, sg, sb] = day.sunCol;
    const [hr, hg, hb] = day.hemiSky;
    const [gr, gg, gb] = day.hemiGround;
    const dhr = hr - gr;
    const dhg = hg - gg;
    const dhb = hb - gb;
    const useBounce = day.bounce && !!bo;
    for (let i = 0; i < n; i++) {
      const s = uniq[i];
      const s3 = s * 3;
      const d3 = i * 3;
      const s4 = s * 4;
      const d4 = i * 4;
      const x = bp[s3];
      const y = bp[s3 + 1];
      const z = bp[s3 + 2];
      pos[d3] = x;
      pos[d3 + 1] = y;
      pos[d3 + 2] = z;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      const bnx = bn[s4];
      const bny = bn[s4 + 1];
      const bnz = bn[s4 + 2];
      const nx = bnx * INV127;
      const ny = bny * INV127;
      const nz = bnz * INV127;
      if (nor) {
        nor[d4] = bnx;
        nor[d4 + 1] = bny;
        nor[d4 + 2] = bnz;
        nor[d4 + 3] = bn[s4 + 3];
      }
      const cr = bc[s4] * INV65535;
      const cg = bc[s4 + 1] * INV65535;
      const cb = bc[s4 + 2] * INV65535;
      const lr = bl[s4] * (2 * INV255);
      const lg = bl[s4 + 1] * (2 * INV255);
      const lb = bl[s4 + 2] * (2 * INV255);
      const la = bl[s4 + 3] * INV255;
      const hm = 0.5 * (ny * SKY_Y + nz * SKY_Z) + 0.5;
      let amb = la;
      if (day.bounce) {
        const t = la <= 0.15 ? 0 : la >= 0.75 ? 1 : (la - 0.15) * (1 / 0.6);
        const la13 = la * 1.3;
        amb = (la13 < 1 ? la13 : 1) * (0.75 + 0.25 * t * t * (3 - 2 * t));
      }
      const ambPi = amb * INV_PI;
      const br = useBounce ? bo![s4] * BOUNCE_SCALE : 0;
      const bg = useBounce ? bo![s4 + 1] * BOUNCE_SCALE : 0;
      const bb = useBounce ? bo![s4 + 2] * BOUNCE_SCALE : 0;
      const ir = cr * ((gr + dhr * hm) * ambPi + lr + br);
      const ig = cg * ((gg + dhg * hm) * ambPi + lg + bg);
      const ib = cb * ((gb + dhb * hm) * ambPi + lb + bb);
      const dotNL = nx * sx + ny * sy + nz * sz;
      const la115 = la * 1.15;
      const ds = dotNL > 0 ? dotNL * INV_PI * (0.8 + 0.2 * (la115 < 1 ? la115 : 1)) : 0;
      const dr = cr * sr * ds;
      const dg = cg * sg * ds;
      const db = cb * sb * ds;
      if (dir) {
        ind[d4] = ir <= 0 ? 0 : ir >= DAY_HDR ? 65535 : (ir * SCALE16 + 0.5) | 0;
        ind[d4 + 1] = ig <= 0 ? 0 : ig >= DAY_HDR ? 65535 : (ig * SCALE16 + 0.5) | 0;
        ind[d4 + 2] = ib <= 0 ? 0 : ib >= DAY_HDR ? 65535 : (ib * SCALE16 + 0.5) | 0;
        ind[d4 + 3] = bc[s4 + 3];
        dir[d4] = dr <= 0 ? 0 : dr >= DAY_HDR ? 65535 : (dr * SCALE16 + 0.5) | 0;
        dir[d4 + 1] = dg <= 0 ? 0 : dg >= DAY_HDR ? 65535 : (dg * SCALE16 + 0.5) | 0;
        dir[d4 + 2] = db <= 0 ? 0 : db >= DAY_HDR ? 65535 : (db * SCALE16 + 0.5) | 0;
        dir[d4 + 3] = dotNL > 0 ? 65535 : 0;
      } else {
        const sr0 = ir + dr;
        const sg0 = ig + dg;
        const sb0 = ib + db;
        ind[d4] = sr0 <= 0 ? 0 : sr0 >= DAY_HDR ? 65535 : (sr0 * SCALE16 + 0.5) | 0;
        ind[d4 + 1] = sg0 <= 0 ? 0 : sg0 >= DAY_HDR ? 65535 : (sg0 * SCALE16 + 0.5) | 0;
        ind[d4 + 2] = sb0 <= 0 ? 0 : sb0 >= DAY_HDR ? 65535 : (sb0 * SCALE16 + 0.5) | 0;
        ind[d4 + 3] = bc[s4 + 3];
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    if (nor) g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('ind', new BufferAttribute(ind, 4, true));
    if (dir) g.setAttribute('dir', new BufferAttribute(dir, 4, true));
  } else {
    const nor = new Int8Array(n * 4);
    const col = new Uint16Array(n * 4);
    const light = new Uint8Array(n * 4);
    const bounce = bo ? new Uint8Array(n * 4) : null;
    for (let i = 0; i < n; i++) {
      const s = uniq[i];
      const s3 = s * 3;
      const d3 = i * 3;
      const s4 = s * 4;
      const d4 = i * 4;
      const x = bp[s3];
      const y = bp[s3 + 1];
      const z = bp[s3 + 2];
      pos[d3] = x;
      pos[d3 + 1] = y;
      pos[d3 + 2] = z;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      nor[d4] = bn[s4];
      nor[d4 + 1] = bn[s4 + 1];
      nor[d4 + 2] = bn[s4 + 2];
      nor[d4 + 3] = bn[s4 + 3];
      col[d4] = bc[s4];
      col[d4 + 1] = bc[s4 + 1];
      col[d4 + 2] = bc[s4 + 2];
      col[d4 + 3] = bc[s4 + 3];
      light[d4] = bl[s4];
      light[d4 + 1] = bl[s4 + 1];
      light[d4 + 2] = bl[s4 + 2];
      light[d4 + 3] = bl[s4 + 3];
      if (bounce && bo) {
        bounce[d4] = bo[s4];
        bounce[d4 + 1] = bo[s4 + 1];
        bounce[d4 + 2] = bo[s4 + 2];
        bounce[d4 + 3] = bo[s4 + 3];
      }
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('color', new BufferAttribute(col, 4, true));
    g.setAttribute('light', new BufferAttribute(light, 4, true));
    if (bounce) g.setAttribute('bounce', new BufferAttribute(bounce, 4, true));
  }
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(outIdx) : outIdx, 1));
  const box = new Box3(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}

/** Direct single-pass conversion of a whole Baked mesh to BufferGeometry without re-indexing or copying positions. */
export function shape(b: Baked, day?: DayBake) {
  const { pos: bp, nor: bn, col: bc, light: bl, bounce: bo, idx } = b;
  const n = bp.length / 3;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  const g = new BufferGeometry();
  if (day) {
    const ind = new Uint16Array(n * 4);
    const dir = day.shadows ? new Uint16Array(n * 4) : null;
    const [sx, sy, sz] = day.sun;
    const [sr, sg, sb] = day.sunCol;
    const [hr, hg, hb] = day.hemiSky;
    const [gr, gg, gb] = day.hemiGround;
    const dhr = hr - gr;
    const dhg = hg - gg;
    const dhb = hb - gb;
    const useBounce = day.bounce && !!bo;
    const doBounceCurve = day.bounce;
    const isQuads = (n & 3) === 0 && idx.length * 2 === n * 3;
    if (isQuads && !useBounce && !doBounceCurve) {
      // Fast path for vista/tree rings: no bounce, 4 vertices per quad share normal and base colour.
      for (let q = 0; q < n; q += 4) {
        const q3 = q * 3;
        const q4 = q * 4;
        const nx = bn[q4] * INV127;
        const ny = bn[q4 + 1] * INV127;
        const nz = bn[q4 + 2] * INV127;
        const hm = 0.5 * (ny * SKY_Y + nz * SKY_Z) + 0.5;
        const hmr = (gr + dhr * hm) * INV_PI;
        const hmg = (gg + dhg * hm) * INV_PI;
        const hmb = (gb + dhb * hm) * INV_PI;
        const dotNL = nx * sx + ny * sy + nz * sz;
        const dBase = dotNL > 0 ? dotNL * INV_PI : 0;
        const dirFlag = dotNL > 0 ? 65535 : 0;
        const cr = bc[q4] * INV65535;
        const cg = bc[q4 + 1] * INV65535;
        const cb = bc[q4 + 2] * INV65535;
        const crS = cr * sr * dBase;
        const cgS = cg * sg * dBase;
        const cbS = cb * sb * dBase;
        for (let k = 0; k < 4; k++) {
          const s3 = q3 + k * 3;
          const s4 = q4 + k * 4;
          const x = bp[s3];
          const y = bp[s3 + 1];
          const z = bp[s3 + 2];
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
          const lr = bl[s4] * (2 * INV255);
          const lg = bl[s4 + 1] * (2 * INV255);
          const lb = bl[s4 + 2] * (2 * INV255);
          const la = bl[s4 + 3] * INV255;
          const la115 = la * 1.15;
          const dScale = 0.8 + 0.2 * (la115 < 1 ? la115 : 1);
          const ir = cr * (hmr * la + lr);
          const ig = cg * (hmg * la + lg);
          const ib = cb * (hmb * la + lb);
          const dr = crS * dScale;
          const dg = cgS * dScale;
          const db = cbS * dScale;
          if (dir) {
            ind[s4] = ir <= 0 ? 0 : ir >= DAY_HDR ? 65535 : (ir * SCALE16 + 0.5) | 0;
            ind[s4 + 1] = ig <= 0 ? 0 : ig >= DAY_HDR ? 65535 : (ig * SCALE16 + 0.5) | 0;
            ind[s4 + 2] = ib <= 0 ? 0 : ib >= DAY_HDR ? 65535 : (ib * SCALE16 + 0.5) | 0;
            ind[s4 + 3] = bc[s4 + 3];
            dir[s4] = dr <= 0 ? 0 : dr >= DAY_HDR ? 65535 : (dr * SCALE16 + 0.5) | 0;
            dir[s4 + 1] = dg <= 0 ? 0 : dg >= DAY_HDR ? 65535 : (dg * SCALE16 + 0.5) | 0;
            dir[s4 + 2] = db <= 0 ? 0 : db >= DAY_HDR ? 65535 : (db * SCALE16 + 0.5) | 0;
            dir[s4 + 3] = dirFlag;
          } else {
            const sr0 = ir + dr;
            const sg0 = ig + dg;
            const sb0 = ib + db;
            ind[s4] = sr0 <= 0 ? 0 : sr0 >= DAY_HDR ? 65535 : (sr0 * SCALE16 + 0.5) | 0;
            ind[s4 + 1] = sg0 <= 0 ? 0 : sg0 >= DAY_HDR ? 65535 : (sg0 * SCALE16 + 0.5) | 0;
            ind[s4 + 2] = sb0 <= 0 ? 0 : sb0 >= DAY_HDR ? 65535 : (sb0 * SCALE16 + 0.5) | 0;
            ind[s4 + 3] = bc[s4 + 3];
          }
        }
      }
    } else {
      for (let i = 0; i < n; i++) {
        const s3 = i * 3;
        const s4 = i * 4;
        const x = bp[s3];
        const y = bp[s3 + 1];
        const z = bp[s3 + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
        const nx = bn[s4] * INV127;
        const ny = bn[s4 + 1] * INV127;
        const nz = bn[s4 + 2] * INV127;
        const cr = bc[s4] * INV65535;
        const cg = bc[s4 + 1] * INV65535;
        const cb = bc[s4 + 2] * INV65535;
        const lr = bl[s4] * (2 * INV255);
        const lg = bl[s4 + 1] * (2 * INV255);
        const lb = bl[s4 + 2] * (2 * INV255);
        const la = bl[s4 + 3] * INV255;
        const hm = 0.5 * (ny * SKY_Y + nz * SKY_Z) + 0.5;
        let amb = la;
        if (doBounceCurve) {
          const t = la <= 0.15 ? 0 : la >= 0.75 ? 1 : (la - 0.15) * (1 / 0.6);
          const la13 = la * 1.3;
          amb = (la13 < 1 ? la13 : 1) * (0.75 + 0.25 * t * t * (3 - 2 * t));
        }
        const ambPi = amb * INV_PI;
        const br = useBounce ? bo![s4] * BOUNCE_SCALE : 0;
        const bg = useBounce ? bo![s4 + 1] * BOUNCE_SCALE : 0;
        const bb = useBounce ? bo![s4 + 2] * BOUNCE_SCALE : 0;
        const ir = cr * ((gr + dhr * hm) * ambPi + lr + br);
        const ig = cg * ((gg + dhg * hm) * ambPi + lg + bg);
        const ib = cb * ((gb + dhb * hm) * ambPi + lb + bb);
        const dotNL = nx * sx + ny * sy + nz * sz;
        const la115 = la * 1.15;
        const ds = dotNL > 0 ? dotNL * INV_PI * (0.8 + 0.2 * (la115 < 1 ? la115 : 1)) : 0;
        const dr = cr * sr * ds;
        const dg = cg * sg * ds;
        const db = cb * sb * ds;
        if (dir) {
          ind[s4] = ir <= 0 ? 0 : ir >= DAY_HDR ? 65535 : (ir * SCALE16 + 0.5) | 0;
          ind[s4 + 1] = ig <= 0 ? 0 : ig >= DAY_HDR ? 65535 : (ig * SCALE16 + 0.5) | 0;
          ind[s4 + 2] = ib <= 0 ? 0 : ib >= DAY_HDR ? 65535 : (ib * SCALE16 + 0.5) | 0;
          ind[s4 + 3] = bc[s4 + 3];
          dir[s4] = dr <= 0 ? 0 : dr >= DAY_HDR ? 65535 : (dr * SCALE16 + 0.5) | 0;
          dir[s4 + 1] = dg <= 0 ? 0 : dg >= DAY_HDR ? 65535 : (dg * SCALE16 + 0.5) | 0;
          dir[s4 + 2] = db <= 0 ? 0 : db >= DAY_HDR ? 65535 : (db * SCALE16 + 0.5) | 0;
          dir[s4 + 3] = dotNL > 0 ? 65535 : 0;
        } else {
          const sr0 = ir + dr;
          const sg0 = ig + dg;
          const sb0 = ib + db;
          ind[s4] = sr0 <= 0 ? 0 : sr0 >= DAY_HDR ? 65535 : (sr0 * SCALE16 + 0.5) | 0;
          ind[s4 + 1] = sg0 <= 0 ? 0 : sg0 >= DAY_HDR ? 65535 : (sg0 * SCALE16 + 0.5) | 0;
          ind[s4 + 2] = sb0 <= 0 ? 0 : sb0 >= DAY_HDR ? 65535 : (sb0 * SCALE16 + 0.5) | 0;
          ind[s4 + 3] = bc[s4 + 3];
        }
      }
    }
    g.setAttribute('position', new BufferAttribute(bp, 3));
    if (day.shadows) g.setAttribute('normal', new BufferAttribute(bn, 4, true));
    g.setAttribute('ind', new BufferAttribute(ind, 4, true));
    if (dir) g.setAttribute('dir', new BufferAttribute(dir, 4, true));
  } else {
    for (let i = 0; i < bp.length; i += 3) {
      const x = bp[i];
      const y = bp[i + 1];
      const z = bp[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    g.setAttribute('position', new BufferAttribute(bp, 3));
    g.setAttribute('normal', new BufferAttribute(bn, 4, true));
    g.setAttribute('color', new BufferAttribute(bc, 4, true));
    g.setAttribute('light', new BufferAttribute(bl, 4, true));
    if (bo) g.setAttribute('bounce', new BufferAttribute(bo, 4, true));
  }
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(idx) : idx, 1));
  const box = new Box3(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}

/**
 * Splits a baked mesh into compact, frustum-cullable squares `step` metres wide. Where there is a sea, whatever is
 * wholly above its `level` is kept apart from what reaches into it.
 */
export function patches(b: Baked, step: number, posOnly = false, day?: DayBake, level?: number) {
  const { pos, idx } = b;
  const total = idx.length;
  if (!total) return [];
  const invStep = 1 / step;
  const nVerts = pos.length / 3;
  // Pure-quad fast path (every mesh produced by bake.ts / land.ts emits 4 vertices and 6 indices per quad).
  if ((nVerts & 3) === 0 && total * 2 === nVerts * 3) {
    const numQ = nVerts >> 2;
    const qPatch = new Int32Array(numQ);
    const gridMap = new Int32Array(32 * 32 * 2).fill(-1);
    const counts: number[] = [];
    let fallback = false;
    for (let q = 0; q < numQ; q++) {
      const v = q * 12;
      const gx = Math.floor(pos[v] * invStep) + 16;
      const gz = Math.floor(pos[v + 2] * invStep) + 16;
      if ((gx | gz) < 0 || gx >= 32 || gz >= 32) {
        fallback = true;
        break;
      }
      const wet = level !== undefined && Math.min(pos[v + 1], pos[v + 4], pos[v + 7], pos[v + 10]) < level - 0.02;
      const cell = (wet ? 1024 : 0) | (gz << 5) | gx;
      let pid = gridMap[cell];
      if (pid < 0) {
        pid = counts.length;
        gridMap[cell] = pid;
        counts.push(0);
      }
      qPatch[q] = pid;
      counts[pid]++;
    }
    if (!fallback) {
      const numPatches = counts.length;
      const starts = new Int32Array(numPatches + 1);
      for (let p = 0; p < numPatches; p++) starts[p + 1] = starts[p] + counts[p];
      const cursor = starts.slice(0, numPatches);
      const quadIds = new Int32Array(numQ);
      for (let q = 0; q < numQ; q++) quadIds[cursor[qPatch[q]]++] = q;
      const out: BufferGeometry[] = new Array(numPatches);
      for (let p = 0; p < numPatches; p++) out[p] = packQuads(b, quadIds, starts[p], starts[p + 1], posOnly, day);
      return out;
    }
  }
  const tris = total / 3;
  const triPatch = new Int32Array(tris);
  const keyToId = new Map<number, number>();
  const counts: number[] = [];
  for (let t = 0, i = 0; t < tris; t++, i += 3) {
    const v = idx[i] * 3;
    const k = Math.floor(pos[v] * invStep) * 1024 + Math.floor(pos[v + 2] * invStep);
    let pid = keyToId.get(k);
    if (pid === undefined) {
      pid = counts.length;
      keyToId.set(k, pid);
      counts.push(0);
    }
    triPatch[t] = pid;
    counts[pid] += 3;
  }
  const numPatches = counts.length;
  const starts = new Int32Array(numPatches + 1);
  for (let p = 0; p < numPatches; p++) starts[p + 1] = starts[p] + counts[p];
  const cursor = starts.slice(0, numPatches);
  const grouped = new Uint32Array(total);
  for (let t = 0, i = 0; t < tris; t++, i += 3) {
    const p = triPatch[t];
    const o = cursor[p];
    grouped[o] = idx[i];
    grouped[o + 1] = idx[i + 1];
    grouped[o + 2] = idx[i + 2];
    cursor[p] = o + 3;
  }
  const sc = makeScratch(nVerts);
  const out: BufferGeometry[] = new Array(numPatches);
  for (let p = 0; p < numPatches; p++)
    out[p] = compact(b, grouped.subarray(starts[p], starts[p + 1]), posOnly, day, sc);
  return out;
}
