// Rays through a map's ground and solid boxes. A bake casts millions, so nothing here allocates: rays and what they hit
// are written into objects that get used again.
import { slicesOf, type BakeGrid } from './grid.ts';

/** `hit.box` when it is the ground, and when it is nothing. */
export const GROUND = -1;
const NOTHING = -2;

/** A ray to cast. Its numbers start out as fractions so that V8 keeps them as plain doubles from the first one. */
export class Ray {
  ox = 0.5;
  oy = 0.5;
  oz = 0.5;
  dx = 0.5;
  dy = 0.5;
  dz = 0.5;
  /** One over each part of the direction, or 0 where that is 0. */
  ix = 0.5;
  iy = 0.5;
  iz = 0.5;
  /** How far it goes. */
  max = 0.5;

  from(x: number, y: number, z: number) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    return this;
  }
  along(dx: number, dy: number, dz: number, max: number) {
    this.dx = dx;
    this.dy = dy;
    this.dz = dz;
    this.ix = dx ? 1 / dx : 0;
    this.iy = dy ? 1 / dy : 0;
    this.iz = dz ? 1 / dz : 0;
    this.max = max;
    return this;
  }
}

/** The nearest thing the last `castNearest` hit: how far off, which box, and the axis and way its face looks. */
export const hit = { dist: 0.5, box: NOTHING, axis: -1, sign: 0 };

/** Where a ray is over the map, in metres along it, and the axis of the side it comes in by (-1 from within). */
const span = { enter: 0.5, leave: 0.5, side: -1 };
function clipToMap(g: BakeGrid, r: Ray) {
  let enter = 0;
  let leave = r.max;
  let side = -1;
  if (r.dx) {
    const a = (-g.hw - r.ox) * r.ix;
    const b = (g.hw - r.ox) * r.ix;
    const near = a < b ? a : b;
    const far = a < b ? b : a;
    if (near > enter) {
      enter = near;
      side = 0;
    }
    if (far < leave) leave = far;
  } else if (r.ox < -g.hw || r.ox > g.hw) leave = -1;
  if (r.dz) {
    const a = (-g.hd - r.oz) * r.iz;
    const b = (g.hd - r.oz) * r.iz;
    const near = a < b ? a : b;
    const far = a < b ? b : a;
    if (near > enter) {
      enter = near;
      side = 2;
    }
    if (far < leave) leave = far;
  } else if (r.oz < -g.hd || r.oz > g.hd) leave = -1;
  span.enter = enter;
  span.leave = leave;
  span.side = side;
}

/** The nearest box of a cell nearer than `hit.dist`, for a ray that runs along none of the axes. */
function slantedInCell(g: BakeGrid, r: Ray, first: number, end: number, yLo: number, yHi: number) {
  const { cbox } = g;
  const { ox, oy, oz, ix, iy, iz } = r;
  // Which of a box's bounds the ray comes to first.
  const nearX = ix > 0 ? 0 : 3;
  const nearY = iy > 0 ? 1 : 4;
  const nearZ = iz > 0 ? 2 : 5;
  const farX = 3 - nearX;
  const farY = 5 - nearY;
  const farZ = 7 - nearZ;
  let best = hit.dist;
  for (let entry = first; entry < end; entry++) {
    const o = entry * 6;
    if (yHi <= cbox[o + 1] || yLo >= cbox[o + 4]) continue;
    let near = (cbox[o + nearX] - ox) * ix;
    let far = (cbox[o + farX] - ox) * ix;
    if (far <= 0 || near >= best) continue;
    let axis = 0;
    const near1 = (cbox[o + nearY] - oy) * iy;
    const far1 = (cbox[o + farY] - oy) * iy;
    if (near1 > near) {
      near = near1;
      axis = 1;
    }
    if (far1 < far) far = far1;
    if (near >= far || far <= 0 || near >= best) continue;
    const near2 = (cbox[o + nearZ] - oz) * iz;
    const far2 = (cbox[o + farZ] - oz) * iz;
    if (near2 > near) {
      near = near2;
      axis = 2;
    }
    if (far2 < far) far = far2;
    if (near >= far || far <= 0) continue;
    if (near < 0) near = 0;
    if (near < best) {
      best = near;
      hit.dist = near;
      hit.axis = axis;
      hit.box = g.cid[entry];
    }
  }
}

/** The same for a ray that runs along an axis or two, which boxes can lie wholly beside. */
function alignedInCell(g: BakeGrid, r: Ray, first: number, end: number, yLo: number, yHi: number) {
  const { cbox } = g;
  const { ox, oy, oz, dx, dy, dz, ix, iy, iz } = r;
  for (let entry = first; entry < end; entry++) {
    const o = entry * 6;
    if (yHi <= cbox[o + 1] || yLo >= cbox[o + 4]) continue;
    if (!dx && (ox < cbox[o] || ox >= cbox[o + 3])) continue;
    if (!dy && (oy < cbox[o + 1] || oy >= cbox[o + 4])) continue;
    if (!dz && (oz < cbox[o + 2] || oz >= cbox[o + 5])) continue;
    let near = -Infinity;
    let far = Infinity;
    let axis = 1;
    if (dx) {
      const a = (cbox[o] - ox) * ix;
      const b = (cbox[o + 3] - ox) * ix;
      near = Math.min(a, b);
      far = Math.max(a, b);
      axis = 0;
    }
    if (dy) {
      const a = (cbox[o + 1] - oy) * iy;
      const b = (cbox[o + 4] - oy) * iy;
      if (Math.min(a, b) > near) {
        near = Math.min(a, b);
        axis = 1;
      }
      far = Math.min(far, Math.max(a, b));
    }
    if (dz) {
      const a = (cbox[o + 2] - oz) * iz;
      const b = (cbox[o + 5] - oz) * iz;
      if (Math.min(a, b) > near) {
        near = Math.min(a, b);
        axis = 2;
      }
      far = Math.min(far, Math.max(a, b));
    }
    if (near >= far || far <= 0) continue;
    near = Math.max(near, 0);
    if (near < hit.dist) {
      hit.dist = near;
      hit.axis = axis;
      hit.box = g.cid[entry];
    }
  }
}

/**
 * Walk a ray over the map a cell at a time, up to the nearest thing it hits, or with `any` to the first thing found.
 * Leaves what it hit in `hit`. The bake spends most of its time in here, which is why it is one long function.
 */
function march(g: BakeGrid, r: Ray, any: boolean): boolean {
  const { ox, oy, oz, dx, dy, dz, ix, iy, iz } = r;
  const { w: W, d: D, hw, hd, h, start, cellMaxY, cellMinY, yBase, yMask, block4Y, bw4, worldMaxY } = g;
  if (oy >= worldMaxY && dy >= 0) return false;
  hit.box = NOTHING;
  hit.dist = r.max;
  clipToMap(g, r);
  let t = span.enter;
  let side = span.side;
  const end = span.leave;
  const crosses = t < end;
  if (dy < 0 && oy >= 0) {
    // Beyond the map the ground lies at 0.
    const ground = -oy * iy;
    if (ground < hit.dist && (!crosses || ground < t || ground > end)) {
      hit.dist = ground;
      hit.axis = 1;
      hit.box = GROUND;
    }
  }
  if (crosses && !(any && hit.box === GROUND)) {
    let i = Math.floor(ox + dx * t + hw);
    if (i < 0) i = 0;
    else if (i >= W) i = W - 1;
    let k = Math.floor(oz + dz * t + hd);
    if (k < 0) k = 0;
    else if (k >= D) k = D - 1;
    const stepI = dx > 0 ? 1 : -1;
    const stepK = dz > 0 ? 1 : -1;
    const cellX = dx ? Math.abs(ix) : Infinity;
    const cellZ = dz ? Math.abs(iz) : Infinity;
    let nextX = dx ? (i + (dx > 0 ? 1 : 0) - hw - ox) * ix : Infinity;
    let nextZ = dz ? (k + (dz > 0 ? 1 : 0) - hd - oz) * iz : Infinity;
    const rising = dy >= 0;
    const slanted = dx !== 0 && dy !== 0 && dz !== 0;
    while (t < hit.dist) {
      const out = nextX < nextZ ? (nextX < end ? nextX : end) : nextZ < end ? nextZ : end;
      const y0 = oy + dy * t;
      if (rising && y0 >= worldMaxY) break;
      if (!rising || y0 < block4Y[(k >> 2) * bw4 + (i >> 2)]) {
        const cell = k * W + i;
        const top = h[cell];
        if (y0 < top) {
          hit.dist = t;
          hit.axis = side < 0 ? 1 : side;
          hit.box = GROUND;
          break;
        }
        const y1 = oy + dy * (out < hit.dist ? out : hit.dist);
        if (!rising) {
          const ground = (top - oy) * iy;
          if (any ? y1 <= top : ground <= out && ground < hit.dist) {
            hit.dist = ground;
            hit.axis = 1;
            hit.box = GROUND;
            if (any) break;
          }
        }
        const yLo = rising ? y0 : y1;
        const yHi = rising ? y1 : y0;
        if (yLo < cellMaxY[cell] && yHi > cellMinY[cell]) {
          const first = start[cell];
          const last = start[cell + 1];
          if (last - first <= 3 || yMask[cell] & slicesOf(yLo, yHi, yBase[cell])) {
            if (slanted) slantedInCell(g, r, first, last, yLo, yHi);
            else alignedInCell(g, r, first, last, yLo, yHi);
            if (any && hit.box !== NOTHING) break;
          }
        }
      }
      if (hit.dist <= out || out >= end) break;
      t = out;
      if (nextX <= nextZ) {
        i += stepI;
        nextX += cellX;
        side = 0;
      } else {
        k += stepK;
        nextZ += cellZ;
        side = 2;
      }
      if (i < 0 || k < 0 || i >= W || k >= D) break;
    }
  }
  if (hit.box === NOTHING) return false;
  if (hit.axis === 1) hit.sign = hit.box === GROUND || dy < 0 ? 1 : -1;
  else hit.sign = (hit.axis === 0 ? dx : dz) > 0 ? -1 : 1;
  return true;
}

/** Whether a ray hits anything. If so, `hit` is the nearest. */
export const castNearest = (g: BakeGrid, r: Ray) => march(g, r, false);
/** Whether anything is in a ray's way. What `hit` says after it means nothing. */
export const castAny = (g: BakeGrid, r: Ray) => march(g, r, true);
