// Follows light back from a point: SAMPLES paths of up to three bounces, each on to the sky, or gathering the sun where
// it comes down on something. The workers cast a hundred million rays, so what goes on per cell and per box here is
// written out by hand, and nothing allocates. It is all in one file because anything from another has to be looked up
// again each time it is used, which costs a tenth more.
// engine/bake/casts.ts does the same for a bake while somebody waits. It takes twice as long as this, and where two
// boxes touch it can say the other one, so light baked with it wouldn't match what is kept.
import { NX, NY, NZ, UP } from '../../engine/bake/sides.ts';
import { SUN_FAR, type LightGrid, type Rgb, type TraceJob } from './job.ts';

// ---- The ways light goes on from a surface: the same SAMPLES of them round every way a face can look, for each
// bounce, and the way to the sun. Worked out once, with whatever casting one needs.

const SAMPLES = 96;
const BOUNCES = 3;
/** How far light goes between bounces, in metres. */
const BOUNCE_FAR = 32;
const SIDES = 6;
/** Which of the rays is the way to the sun. */
const TO_SUN = BOUNCES * SIDES * SAMPLES;

// What RAYS has for each ray: which way it goes, one over each part of that, and how far apart the sides of cells come
// along it.
const RAY = 8;
const DX = 0;
const DY = 1;
const DZ = 2;
const IX = 3;
const IY = 4;
const IZ = 5;
const CELL_X = 6;
const CELL_Z = 7;
const RAYS = new Float64Array((TO_SUN + 1) * RAY);
// And what STEPS has: which way it goes from cell to cell, and which of a box's sides it comes to first.
const STEP = 4;
const STEP_I = 0;
const STEP_K = 1;
const NEAR_X = 2;
const NEAR_Z = 3;
const STEPS = new Int8Array((TO_SUN + 1) * STEP);

function setRay(n: number, dx: number, dy: number, dz: number) {
  const ix = 1 / dx;
  const iz = 1 / dz;
  RAYS.set([dx, dy, dz, ix, 1 / dy, iz, dx > 0 ? ix : -ix, dz > 0 ? iz : -iz], n * RAY);
  STEPS.set([dx > 0 ? 1 : -1, dz > 0 ? 1 : -1, dx > 0 ? 2 : 3, dz > 0 ? 4 : 5], n * STEP);
}

/** Evenly over a disc, and lifted off it: how light leaves a diffuse surface. */
const SPREAD = Array.from({ length: SAMPLES }, (_, i) => {
  const t = (i + 0.5) / SAMPLES;
  const angle = 2.39996323 * i + 0.31;
  const r = Math.sqrt(t);
  return [r * Math.cos(angle), r * Math.sin(angle), Math.sqrt(1 - t)] as const;
});

/** A surface that looks along (nx, ny, nz), with the two ways across it: side, u and v. */
export type Facing = { nx: number; ny: number; nz: number; side: number; u: number; v: number };
export function facing(nx: number, ny: number, nz: number): Facing {
  const side = Math.hypot(nx, nz);
  return { nx, ny, nz, side, u: side ? nz / side : 1, v: side ? -nx / side : 0 };
}
/** The way sample `i` goes from a surface that looks some other way than a box's sides do. Writes it into `way`. */
const way = { dx: 0.5, dy: 0.5, dz: 0.5 };
function leave({ nx, ny, nz, side, u, v }: Facing, i: number) {
  const [a, b, c] = SPREAD[i];
  way.dx = nx * c + u * a + ny * v * b;
  way.dy = ny * c + side * b;
  way.dz = nz * c + v * a - ny * u * b;
}

/** Each bounce takes the samples in an order of its own, or one path would keep going the same way. */
const ORDERS = [
  { times: 1, plus: 0 },
  { times: 37, plus: 13 },
  { times: 59, plus: 26 },
];
const rayOf = (bounce: number, side: number, sample: number) => (bounce * SIDES + side) * SAMPLES + sample;
for (const [bounce, { times, plus }] of ORDERS.entries()) {
  for (let side = 0; side < SIDES; side++) {
    const from = facing(NX[side], NY[side], NZ[side]);
    for (let i = 0; i < SAMPLES; i++) {
      leave(from, (i * times + plus) % SAMPLES);
      setRay(rayOf(bounce, side, i), way.dx, way.dy, way.dz);
    }
  }
}

const aimAtSun = ([x, y, z]: Rgb) => setRay(TO_SUN, x, y, z);

// ---- The map

/** `hit.box` when it is the ground, and when it is nothing. */
const GROUND = -1;
const NOTHING = -2;
/** The nearest thing the last cast hit: how far off, which box, and the axis and way its face looks. */
const hit = { dist: 0.5, box: NOTHING, axis: -1, sign: 0 };
function hitGround(dist: number, axis: number, sign: number) {
  hit.dist = dist;
  hit.box = GROUND;
  hit.axis = axis;
  hit.sign = sign;
}

let W = 0;
let D = 0;
let hw = 0;
let hd = 0;
let worldMaxY = 0;
let h: Float64Array = new Float64Array(0);
let start: Int32Array = new Int32Array(0);
let cbox: Float64Array = new Float64Array(0);
let cid: Int32Array = new Int32Array(0);
let cellMinY: Float64Array = new Float64Array(0);
let cellTop: Float32Array = new Float32Array(0);
let sunTop: Float32Array = new Float32Array(0);
let reachTop: Float64Array = new Float64Array(0);
let blocksAcross = 0;
let boxColour: Float64Array = new Float64Array(0);
let soilColour: Float64Array = new Float64Array(0);
let sun: Rgb = [0, 1, 0];
/** Whether the sun's rays run along none of the axes, as the quick casts need. */
let slantingSun = false;

function castThrough(grid: LightGrid, sunDir: Rgb) {
  W = grid.w;
  D = grid.d;
  hw = W * 0.5;
  hd = D * 0.5;
  ({ worldMaxY, h, start, cbox, cid, cellMinY, cellTop, sunTop } = grid);
  ({ reachTop, blocksAcross, boxColour, soilColour } = grid);
  sun = sunDir;
  slantingSun = sun[0] !== 0 && sun[1] > 0 && sun[2] !== 0;
  if (slantingSun) aimAtSun(sun);
}

/** The ground's cell under a point, or -1 off the map. */
function cellOf(x: number, z: number) {
  const i = Math.floor(x + hw);
  const k = Math.floor(z + hd);
  return i < 0 || k < 0 || i >= W || k >= D ? -1 : k * W + i;
}

// ---- Any ray at all, from off the map too

/** Where a ray is over the map, in metres along it, and the axis of the side it comes in by (-1 from within). */
const span = { enter: 0.5, leave: 0.5, side: -1 };
function clip(half: number, o: number, d: number, side: number) {
  if (!d) {
    if (o < -half || o > half) span.leave = -1;
    return;
  }
  const inverse = 1 / d;
  const a = (-half - o) * inverse;
  const b = (half - o) * inverse;
  const near = a > b ? b : a;
  const far = a > b ? a : b;
  if (near > span.enter) {
    span.enter = near;
    span.side = side;
  }
  if (far < span.leave) span.leave = far;
}

/** Where a ray is between two sides of a box, or false if it runs beside them. */
const slab = { near: 0.5, far: 0.5 };
function between(lo: number, hi: number, o: number, d: number) {
  if (!d) {
    slab.near = -Infinity;
    slab.far = Infinity;
    return o >= lo && o < hi;
  }
  const inverse = 1 / d;
  const p = (lo - o) * inverse;
  const q = (hi - o) * inverse;
  slab.near = p < q ? p : q;
  slab.far = p < q ? q : p;
  return true;
}

/** The nearest box of a cell nearer than `hit.dist`. Of two as near as each other, the first by its number. */
function anyInCell(cell: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
  const before = hit.dist;
  for (let entry = start[cell], end = start[cell + 1]; entry < end; entry++) {
    const o = entry * 6;
    if (!between(cbox[o + 2], cbox[o + 3], ox, dx)) continue;
    let near = slab.near;
    let far = slab.far;
    let axis = dx ? 0 : 1;
    if (!between(cbox[o], cbox[o + 1], oy, dy)) continue;
    if (slab.near > near) {
      near = slab.near;
      axis = 1;
    }
    if (slab.far < far) far = slab.far;
    if (!between(cbox[o + 4], cbox[o + 5], oz, dz)) continue;
    if (slab.near > near) {
      near = slab.near;
      axis = 2;
    }
    if (slab.far < far) far = slab.far;
    if (near >= far || far <= 0) continue;
    if (near < 0) near = 0;
    if (near < hit.dist || (near === hit.dist && near < before && cid[entry] < hit.box)) {
      hit.dist = near;
      hit.box = cid[entry];
      hit.axis = axis;
      const d = axis === 0 ? dx : axis === 1 ? dy : dz;
      hit.sign = d > 0 ? -1 : 1;
    }
  }
}

const within = (n: number, count: number) => Math.min(Math.max(n, 0), count - 1);
/** From anywhere, any way, up to `max` metres. Slower than the casts below, and seldom needed. */
function castAny(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): boolean {
  if (oy >= worldMaxY && dy >= 0) return false;
  hit.box = NOTHING;
  hit.dist = max;
  span.enter = 0;
  span.leave = max;
  span.side = -1;
  clip(hw, ox, dx, 0);
  clip(hd, oz, dz, 2);
  const { leave } = span;
  let t = span.enter;
  let { side } = span;
  const crosses = t < leave;
  const iy = dy ? 1 / dy : 0;
  if (dy < 0 && oy >= 0) {
    // Beyond the map the ground lies at 0.
    const ground = -oy * iy;
    if (ground < max && (!crosses || ground < t || ground > leave)) hitGround(ground, 1, 1);
  }
  if (crosses) {
    let i = within(Math.floor(ox + dx * t + hw), W);
    let k = within(Math.floor(oz + dz * t + hd), D);
    const stepI = dx > 0 ? 1 : -1;
    const stepK = dz > 0 ? 1 : -1;
    let nextX = dx ? (i + (dx > 0 ? 1 : 0) - hw - ox) * (1 / dx) : Infinity;
    let nextZ = dz ? (k + (dz > 0 ? 1 : 0) - hd - oz) * (1 / dz) : Infinity;
    while (t < hit.dist) {
      const out = Math.min(nextX, nextZ, leave);
      const y = oy + dy * t;
      if (dy >= 0 && y >= worldMaxY) break;
      const cell = k * W + i;
      const top = h[cell];
      if (y < top) {
        hitGround(t, side < 0 ? 1 : side, side === 0 ? -stepI : side === 2 ? -stepK : 1);
        break;
      }
      if (dy < 0) {
        const ground = (top - oy) * iy;
        if (ground <= out && ground < hit.dist) hitGround(ground, 1, 1);
      }
      anyInCell(cell, ox, oy, oz, dx, dy, dz);
      if (hit.dist <= out || out >= leave) break;
      t = out;
      if (nextX <= nextZ) {
        i += stepI;
        nextX += Math.abs(1 / dx);
        side = 0;
      } else {
        k += stepK;
        nextZ += Math.abs(1 / dz);
        side = 2;
      }
      if (i < 0 || k < 0 || i >= W || k >= D) break;
    }
  }
  return hit.box !== NOTHING;
}

// ---- The rays of rays.ts from over the map, which run along none of the axes. Rising and falling ones are apart: what
// can be skipped is above the one and below the other.

/** Says which way the face looks that a ray of rays.ts has hit, if it hit anything. */
function settle(ray: number): boolean {
  if (hit.box === NOTHING) return false;
  const s = ray * STEP;
  if (hit.axis === 0) hit.sign = -STEPS[s + STEP_I];
  else if (hit.axis === 2) hit.sign = -STEPS[s + STEP_K];
  else hit.sign = hit.box === GROUND || RAYS[ray * RAY + DY] < 0 ? 1 : -1;
  return true;
}

function castUp(ox: number, oy: number, oz: number, ray: number, max: number): boolean {
  if (oy >= worldMaxY) return false;
  const f = ray * RAY;
  const dy = RAYS[f + DY];
  let i = Math.floor(ox + hw);
  let k = Math.floor(oz + hd);
  if (i < 0 || i >= W || k < 0 || k >= D) return castAny(ox, oy, oz, RAYS[f + DX], dy, RAYS[f + DZ], max);
  const ix = RAYS[f + IX];
  const iy = RAYS[f + IY];
  const iz = RAYS[f + IZ];
  const nearX = STEPS[ray * STEP + NEAR_X];
  const nearZ = STEPS[ray * STEP + NEAR_Z];
  const farX = 5 - nearX;
  const farZ = 9 - nearZ;
  const cellX = RAYS[f + CELL_X];
  const cellZ = RAYS[f + CELL_Z];
  const stepI = STEPS[ray * STEP + STEP_I];
  const stepK = STEPS[ray * STEP + STEP_K];
  const stepRow = stepK * W;
  const iEnd = stepI > 0 ? W : -1;
  const kEnd = stepK > 0 ? D : -1;
  let nextX = (i + (stepI > 0 ? 1 : 0) - hw - ox) * ix;
  let nextZ = (k + (stepK > 0 ? 1 : 0) - hd - oz) * iz;
  let cell = k * W + i;
  let t = 0;
  let side = 1;
  hit.box = NOTHING;
  let best = max;
  for (;;) {
    const y0 = oy + dy * t;
    if (y0 >= worldMaxY) break;
    if (y0 < cellTop[cell]) {
      if (y0 < h[cell]) {
        hitGround(t, side, 1);
        return settle(ray);
      }
      const next = nextX < nextZ ? nextX : nextZ;
      const out = next < best ? next : best;
      const y1 = oy + dy * out;
      if (y1 > cellMinY[cell]) {
        const before = best;
        for (let entry = start[cell], end = start[cell + 1]; entry < end; entry++) {
          const o = entry * 6;
          if (y1 <= cbox[o]) break;
          if (y0 >= cbox[o + 1]) continue;
          let near = (cbox[o + nearX] - ox) * ix;
          let far = (cbox[o + farX] - ox) * ix;
          if (far <= 0 || near > best) continue;
          let axis = 0;
          const nearY = (cbox[o] - oy) * iy;
          const farY = (cbox[o + 1] - oy) * iy;
          if (nearY > near) {
            near = nearY;
            axis = 1;
          }
          if (farY < far) far = farY;
          if (near >= far || far <= 0 || near > best) continue;
          const near2 = (cbox[o + nearZ] - oz) * iz;
          const far2 = (cbox[o + farZ] - oz) * iz;
          if (near2 > near) {
            near = near2;
            axis = 2;
          }
          if (far2 < far) far = far2;
          if (near >= far || far <= 0) continue;
          if (near < 0) near = 0;
          if (near < best || (near === best && best < before && cid[entry] < hit.box)) {
            best = near;
            hit.box = cid[entry];
            hit.axis = axis;
            // Whatever it is, it keeps the sun away.
            if (ray === TO_SUN) return true;
          }
        }
        if (best <= out) break;
      }
    }
    if (nextX <= nextZ) {
      if (nextX >= best) break;
      t = nextX;
      nextX += cellX;
      i += stepI;
      cell += stepI;
      side = 0;
      if (i === iEnd) break;
    } else {
      if (nextZ >= best) break;
      t = nextZ;
      nextZ += cellZ;
      k += stepK;
      cell += stepRow;
      side = 2;
      if (k === kEnd) break;
    }
  }
  hit.dist = best;
  return settle(ray);
}

function castDown(ox: number, oy: number, oz: number, ray: number, max: number): boolean {
  const f = ray * RAY;
  const dy = RAYS[f + DY];
  let i = Math.floor(ox + hw);
  let k = Math.floor(oz + hd);
  if (i < 0 || i >= W || k < 0 || k >= D) return castAny(ox, oy, oz, RAYS[f + DX], dy, RAYS[f + DZ], max);
  const ix = RAYS[f + IX];
  const iy = RAYS[f + IY];
  const iz = RAYS[f + IZ];
  const nearX = STEPS[ray * STEP + NEAR_X];
  const nearZ = STEPS[ray * STEP + NEAR_Z];
  const farX = 5 - nearX;
  const farZ = 9 - nearZ;
  const cellX = RAYS[f + CELL_X];
  const cellZ = RAYS[f + CELL_Z];
  const stepI = STEPS[ray * STEP + STEP_I];
  const stepK = STEPS[ray * STEP + STEP_K];
  const stepRow = stepK * W;
  const iEnd = stepI > 0 ? W : -1;
  const kEnd = stepK > 0 ? D : -1;
  let nextX = (i + (stepI > 0 ? 1 : 0) - hw - ox) * ix;
  let nextZ = (k + (stepK > 0 ? 1 : 0) - hd - oz) * iz;
  let cell = k * W + i;
  let t = 0;
  let side = 1;
  hit.box = NOTHING;
  let best = max;
  for (;;) {
    const next = nextX < nextZ ? nextX : nextZ;
    const out = next < best ? next : best;
    const y0 = oy + dy * t;
    const top = h[cell];
    if (y0 < top) {
      hitGround(t, side, 1);
      return settle(ray);
    }
    if (oy + dy * out <= top) {
      const ground = (top - oy) * iy;
      if (ground <= out && ground < best) {
        hitGround(ground, 1, 1);
        best = ground;
      }
    }
    if (y0 > cellMinY[cell]) {
      const before = best;
      for (let entry = start[cell], end = start[cell + 1]; entry < end; entry++) {
        const o = entry * 6;
        if (y0 <= cbox[o]) break;
        let near = (cbox[o + nearX] - ox) * ix;
        let far = (cbox[o + farX] - ox) * ix;
        if (far <= 0 || near > best) continue;
        let axis = 0;
        const nearY = (cbox[o + 1] - oy) * iy;
        const farY = (cbox[o] - oy) * iy;
        if (nearY > near) {
          near = nearY;
          axis = 1;
        }
        if (farY < far) far = farY;
        if (near >= far || far <= 0 || near > best) continue;
        const near2 = (cbox[o + nearZ] - oz) * iz;
        const far2 = (cbox[o + farZ] - oz) * iz;
        if (near2 > near) {
          near = near2;
          axis = 2;
        }
        if (far2 < far) far = far2;
        if (near >= far || far <= 0) continue;
        if (near < 0) near = 0;
        if (near < best || (near === best && best < before && cid[entry] < hit.box)) {
          best = near;
          hit.box = cid[entry];
          hit.axis = axis;
        }
      }
    }
    if (best <= out) break;
    if (nextX <= nextZ) {
      if (nextX >= best) break;
      t = nextX;
      nextX += cellX;
      i += stepI;
      cell += stepI;
      side = 0;
    } else {
      if (nextZ >= best) break;
      t = nextZ;
      nextZ += cellZ;
      k += stepK;
      cell += stepRow;
      side = 2;
    }
    if (i === iEnd || k === kEnd) {
      // Beyond the map the ground lies at 0.
      const ground = -oy * iy;
      if (hit.box === NOTHING && oy >= 0 && ground < max && ground > t) {
        hitGround(ground, 1, 1);
        return settle(ray);
      }
      break;
    }
  }
  hit.dist = best;
  return settle(ray);
}

/** Whether nothing keeps the sun off a point. If nothing does, `hit` says nothing any more. */
function isSunny(x: number, y: number, z: number): boolean {
  if (y >= worldMaxY && sun[1] >= 0) return true;
  if (!slantingSun) return !castAny(x, y, z, sun[0], sun[1], sun[2], SUN_FAR);
  const cell = cellOf(x, z);
  if (cell >= 0 && y > sunTop[cell]) return true;
  return !castUp(x, y, z, TO_SUN, SUN_FAR);
}

// ---- Paths of light

/** How bright the sky is over what faces up and down, the sun where it falls, and what there is even in the dark. */
const SKY_ABOVE = 0.62;
const SKY_BELOW = 0.16;
const SUNSHINE = 1.18;
const AMBIENT = 0.035;
/** How far off a surface a path goes on, so as not to hit it again. */
const LIFT = 0.006;

let above: Rgb = [0, 0, 0];
let below: Rgb = [0, 0, 0];
let beyond: Rgb = [0, 0, 0];
/** The sun on each side of a box, three each, and whether it reaches that side at all. */
const sunOn = new Float64Array(18);
const sunlit = new Uint8Array(6);

export function traceThrough(job: TraceJob) {
  const [sx, sy, sz] = job.sunDir;
  castThrough(job.grid, job.sunDir);
  above = [SKY_ABOVE * job.sky[0], SKY_ABOVE * job.sky[1], SKY_ABOVE * job.sky[2]];
  below = [SKY_BELOW * job.sky[0], SKY_BELOW * job.sky[1], SKY_BELOW * job.sky[2]];
  beyond = job.groundRgb;
  for (let side = 0; side < 6; side++) {
    const cosine = NX[side] * sx + NY[side] * sy + NZ[side] * sz;
    sunlit[side] = cosine > 0 ? 1 : 0;
    for (let n = 0; n < 3; n++) sunOn[side * 3 + n] = cosine > 0 ? SUNSHINE * cosine * job.sun[n] : 0;
  }
}

/** The light that comes to the last point traced. */
export const light = { r: 0.5, g: 0.5, b: 0.5 };

/** The colour of what was just hit, at x, z. Writes it into `struck`. */
const struck = { r: 0.5, g: 0.5, b: 0.5 };
function colourOfHit(x: number, z: number) {
  let colours = boxColour;
  let at = hit.box * 3;
  if (hit.box < 0) {
    // A row off the side of the map is read as the end of the next one, as it always has been: it is never seen.
    const cell = Math.floor(z + hd) * W + Math.floor(x + hw);
    if (cell < 0 || cell >= W * D) {
      struck.r = beyond[0];
      struck.g = beyond[1];
      struck.b = beyond[2];
      return;
    }
    colours = soilColour;
    at = cell * 3;
  }
  struck.r = colours[at];
  struck.g = colours[at + 1];
  struck.b = colours[at + 2];
}

/** Traces the light at a point of a surface that looks out of a side of a box, or if `side` is -1 the way `tilt` says. */
export function trace(x: number, y: number, z: number, side: number, tilt: Facing | null) {
  const cell = cellOf(x, z);
  const highest = cell < 0 ? worldMaxY : reachTop[(Math.floor(cell / W) >> 3) * blocksAcross + ((cell % W) >> 3)];
  /** Whether no path that starts out upwards can hit anything on its first bounce. */
  const open = y > highest;
  if (side === UP && open) {
    light.r = AMBIENT + above[0];
    light.g = AMBIENT + above[1];
    light.b = AMBIENT + above[2];
    return;
  }
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (let i = 0; i < SAMPLES; i++) {
    let px = x;
    let py = y;
    let pz = z;
    let from = side;
    // How much of each colour is left after what the path has touched.
    let r = 1;
    let g = 1;
    let b = 1;
    for (let bounce = 0; bounce < BOUNCES; bounce++) {
      let dx: number;
      let dy: number;
      let dz: number;
      let blocked: boolean;
      if (from >= 0) {
        const ray = rayOf(bounce, from, i);
        const at = ray * RAY;
        dx = RAYS[at + DX];
        dy = RAYS[at + DY];
        dz = RAYS[at + DZ];
        if (dy > 0) blocked = !(open && bounce === 0) && castUp(px, py, pz, ray, BOUNCE_FAR);
        else blocked = castDown(px, py, pz, ray, BOUNCE_FAR);
      } else {
        leave(tilt!, i);
        ({ dx, dy, dz } = way);
        blocked = !(open && dy > 0) && castAny(px, py, pz, dx, dy, dz, BOUNCE_FAR);
      }
      if (!blocked) {
        const sky = dy > 0 ? above : below;
        sumR += r * sky[0];
        sumG += g * sky[1];
        sumB += b * sky[2];
        break;
      }
      const { dist, axis, sign } = hit;
      px += dx * dist;
      py += dy * dist;
      pz += dz * dist;
      from = (axis << 1) | (sign < 0 ? 1 : 0);
      colourOfHit(px, pz);
      r *= struck.r;
      g *= struck.g;
      b *= struck.b;
      if (axis === 0) px += sign * LIFT;
      else if (axis === 1) py += sign * LIFT;
      else pz += sign * LIFT;
      if (sunlit[from] && isSunny(px, py, pz)) {
        sumR += r * sunOn[from * 3];
        sumG += g * sunOn[from * 3 + 1];
        sumB += b * sunOn[from * 3 + 2];
      }
    }
  }
  light.r = AMBIENT + sumR / SAMPLES;
  light.g = AMBIENT + sumG / SAMPLES;
  light.b = AMBIENT + sumB / SAMPLES;
}
