// What a ball or a look along a straight line meets.
import type { World } from '../world.ts';

/** `box` is an index into boxes, or -1 for the ground. The normal points back out of what was hit. */
export type Hit = { x: number; y: number; z: number; nx: number; ny: number; nz: number; dist: number; box: number };

const GROUND = -1;
const NOTHING = -2;
const clampIndex = (n: number, last: number) => (n < 0 ? 0 : n > last ? last : n);

// `cast` and `enter` are kept whole, as every ball and every look a robot takes goes through them.

/** The first thing that stops balls and sight along a ray, whose direction must be of length 1. */
export function cast(
  w: World,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
): Hit | null {
  const { start, ids, b, see } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const ground = w.high ?? w.terrain.h;
  const ix = 1 / dx;
  const iy = 1 / dy;
  const iz = 1 / dz;
  // Where it comes onto the map and leaves it, and through which side.
  const nearX = dx ? Math.min((-hw - ox) * ix, (hw - ox) * ix) : 0;
  const nearZ = dz ? Math.min((-hd - oz) * iz, (hd - oz) * iz) : 0;
  let t = Math.max(0, nearX, nearZ);
  const end = Math.min(max, exit(ox, dx, ix, hw), exit(oz, dz, iz, hd));
  let side = -1;
  if (nearX > 0) side = 0;
  if (nearZ > Math.max(0, nearX)) side = 2;
  const inside = t < end;

  // The nearest so far: how far off, which box, and for the ground which axis its face looks along.
  let best = max;
  let box = NOTHING;
  let axis = 1;
  // The meadow outside is flat at 0.
  if (dy < 0 && oy >= 0) {
    const down = -oy * iy;
    if (down < best && (!inside || down < t || down > end)) {
      best = down;
      box = GROUND;
    }
  }
  if (inside) {
    // One metre column after another.
    let i = clampIndex(Math.floor(ox + dx * t + hw), w.w - 1);
    let k = clampIndex(Math.floor(oz + dz * t + hd), w.d - 1);
    let nextX = dx ? (i + (dx > 0 ? 1 : 0) - hw - ox) * ix : Infinity;
    let nextZ = dz ? (k + (dz > 0 ? 1 : 0) - hd - oz) * iz : Infinity;
    while (t < best) {
      const out = Math.min(nextX, nextZ, end);
      const c = k * w.w + i;
      if (oy + dy * t < ground[c]) {
        best = t;
        box = GROUND;
        axis = side < 0 ? 1 : side;
      } else if (dy < 0) {
        const down = (ground[c] - oy) * iy;
        if (down <= out && down < best) {
          best = down;
          box = GROUND;
          axis = 1;
        }
      }
      for (let j = start[c]; j < start[c + 1]; j++) {
        if (see[ids[j]]) continue;
        const at = enter(b, ids[j] * 6, ox, oy, oz, dx, dy, dz, ix, iy, iz);
        if (at < best) {
          best = at;
          box = ids[j];
        }
      }
      if (best <= out || out >= end) break;
      t = out;
      if (nextX <= nextZ) {
        i += dx > 0 ? 1 : -1;
        nextX += Math.abs(ix);
        side = 0;
      } else {
        k += dz > 0 ? 1 : -1;
        nextZ += Math.abs(iz);
        side = 2;
      }
      if (i < 0 || k < 0 || i >= w.w || k >= w.d) break;
    }
  }
  if (box === NOTHING) return null;
  if (box >= 0) axis = faceOf(b, box * 6, ox, oy, oz, dx, dy, dz, ix, iy, iz);
  const hit = { x: ox + dx * best, y: oy + dy * best, z: oz + dz * best, nx: 0, ny: 0, nz: 0, dist: best, box };
  if (axis === 0) hit.nx = facing(dx);
  else if (axis === 2) hit.nz = facing(dz);
  else hit.ny = box === GROUND ? 1 : facing(dy);
  return hit;
}
const facing = (d: number) => (d > 0 ? -1 : 1);
/** How far along it goes off the map along an axis, or -1 if it is never on it. */
function exit(o: number, d: number, inverse: number, half: number) {
  if (d) return Math.max((-half - o) * inverse, (half - o) * inverse);
  return o < -half || o > half ? -1 : Infinity;
}

/** How far along a ray gets into a box: 0 from inside it, and Infinity if it never does. */
function enter(
  b: Float64Array,
  o: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ix: number,
  iy: number,
  iz: number,
): number {
  let near = -Infinity;
  let far = Infinity;
  if (dx) {
    const p = (b[o] - ox) * ix;
    const q = (b[o + 3] - ox) * ix;
    near = p < q ? p : q;
    far = p < q ? q : p;
  } else if (ox < b[o] || ox >= b[o + 3]) return Infinity;
  if (dy) {
    const p = (b[o + 1] - oy) * iy;
    const q = (b[o + 4] - oy) * iy;
    if ((p < q ? p : q) > near) near = p < q ? p : q;
    if ((p < q ? q : p) < far) far = p < q ? q : p;
  } else if (oy < b[o + 1] || oy >= b[o + 4]) return Infinity;
  if (dz) {
    const p = (b[o + 2] - oz) * iz;
    const q = (b[o + 5] - oz) * iz;
    if ((p < q ? p : q) > near) near = p < q ? p : q;
    if ((p < q ? q : p) < far) far = p < q ? q : p;
  } else if (oz < b[o + 2] || oz >= b[o + 5]) return Infinity;
  if (near >= far || far <= 0) return Infinity;
  return near < 0 ? 0 : near;
}
/** Which axis the face a ray gets into a box by looks along: the one it reaches last. */
function faceOf(
  b: Float64Array,
  o: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ix: number,
  iy: number,
  iz: number,
): 0 | 1 | 2 {
  const x = dx ? Math.min((b[o] - ox) * ix, (b[o + 3] - ox) * ix) : -Infinity;
  const y = dy ? Math.min((b[o + 1] - oy) * iy, (b[o + 4] - oy) * iy) : -Infinity;
  const z = dz ? Math.min((b[o + 2] - oz) * iz, (b[o + 5] - oz) * iz) : -Infinity;
  if (z > x && z > y) return 2;
  return dx && x >= y ? 0 : 1;
}

/** The first thing in the way from one point to another. */
export function segment(w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number): Hit | null {
  const x = bx - ax;
  const y = by - ay;
  const z = bz - az;
  const l = Math.sqrt(x * x + y * y + z * z);
  return l < 1e-9 ? null : cast(w, ax, ay, az, x / l, y / l, z / l, l);
}
export const sees = (w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number) =>
  !segment(w, ax, ay, az, bx, by, bz) && !veiled(w, ax, ay, az, bx, by, bz);

/** How much of anything to hide in it takes to hide someone, and how often a look is checked for it, in metres. */
const VEIL = 0.7;
const STRIDE = 0.35;
/** Whether there are enough leaves between two points to hide one from the other. */
export function veiled(w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (!w.veils) return false;
  const { start, ids } = w.veils;
  const { b } = w.grid;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const l = Math.hypot(dx, dy, dz);
  const n = Math.ceil(l / STRIDE);
  const each = l / n;
  let thick = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = ax + dx * t;
    const y = ay + dy * t;
    const z = az + dz * t;
    const gx = Math.floor(x + w.w / 2);
    const gz = Math.floor(z + w.d / 2);
    if (gx < 0 || gz < 0 || gx >= w.w || gz >= w.d) continue;
    const c = gz * w.w + gx;
    for (let j = start[c]; j < start[c + 1]; j++) {
      const o = ids[j] * 6;
      if (x < b[o] || x > b[o + 3] || y < b[o + 1] || y > b[o + 4] || z < b[o + 2] || z > b[o + 5]) continue;
      thick += each;
      if (thick >= VEIL) return true;
      break;
    }
  }
  return false;
}
