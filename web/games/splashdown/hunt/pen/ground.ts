// The island's ground in a sketch, a run of level columns at a time with the steps between them, and its water.
import type { World } from '../../../../engine/world.ts';
import { SIDES, TOP } from './boxes.ts';
import type { Eye } from './eye.ts';
import { LAND, WATER } from './raster.ts';
import type { Sun } from './sun.ts';
import { toneOf } from './tone.ts';

/** How low the ground is off the edge of the map. */
const NOWHERE = -9;
/** The most metres drawn as one, and how much darker a step is than its top. */
const RUN = 24;
const STEEP = 0.82;
/** Which of SIDES the steps face. */
const EAST = 0;
const WEST = 1;
const SOUTH = 4;
const NORTH = 5;
/** How light water is. */
const POOL = 190;
const SEA = 200;

/**
 * The corners of what is looked into, on the level, from a little behind the eye.
 */
function wedgeOf(eye: Eye): readonly number[] {
  const ahead = Math.hypot(eye.fx, eye.fz) || 1;
  const gx = eye.fx / ahead;
  const gz = eye.fz / ahead;
  const open = eye.half * 1.35 + 0.1;
  const x = eye.x - gx * 9;
  const z = eye.z - gz * 9;
  const far = eye.far + 12;
  return [
    x,
    z,
    x + (gx + eye.rx * open) * far,
    z + (gz + eye.rz * open) * far,
    x + (gx - eye.rx * open) * far,
    z + (gz - eye.rz * open) * far,
  ];
}

class Ground {
  private readonly world: World;
  private readonly eye: Eye;
  private readonly sun: Sun;
  private readonly wedge: readonly number[];
  /** The run being drawn: how high and how light it is, whether it is in the picture, and whether it throws a shade. */
  private y = 0;
  private tone = 0;
  private inSight = false;
  private casts = false;
  /** The ends of the row being drawn that matter, west and east. */
  private lo = 0;
  private hi = 0;
  constructor(world: World, eye: Eye, sun: Sun) {
    this.world = world;
    this.eye = eye;
    this.sun = sun;
    this.wedge = wedgeOf(eye);
  }

  *draw(): Generator<void> {
    const half = this.world.d / 2;
    const first = Math.max(0, Math.floor(this.eye.z - this.eye.far + half));
    const last = Math.min(this.world.d - 1, Math.floor(this.eye.z + this.eye.far + half));
    for (let k = first; k <= last; k++) {
      this.measure(k - half);
      this.row(k);
      if (k % 12 === 11) yield;
    }
  }
  /** Only what lies in the wedge, or near enough to throw a shade there. */
  private measure(z: number) {
    const { wedge } = this;
    let lo = Infinity;
    let hi = -Infinity;
    for (let a = 0, b = 4; a < 6; b = a, a += 2) {
      const za = wedge[a + 1];
      const zb = wedge[b + 1];
      if (za > z - 1 && za < z + 2) {
        lo = Math.min(lo, wedge[a]);
        hi = Math.max(hi, wedge[a]);
      }
      for (let at = z - 1; at <= z + 2; at += 3) {
        if (za > at !== zb > at) {
          const x = wedge[a] + ((wedge[b] - wedge[a]) * (at - za)) / (zb - za);
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      }
    }
    const shade = this.sun.reachAlong(z);
    this.lo = shade ? Math.min(lo, shade[0]) : lo;
    this.hi = shade ? Math.max(hi, shade[1]) : hi;
  }
  private row(k: number) {
    const W = this.world.w;
    const { h, cap } = this.world.terrain;
    const last = Math.min(W, Math.ceil(this.hi + W / 2) + 1);
    for (let i = Math.max(0, Math.floor(this.lo + W / 2) - 1); i < last;) {
      const from = i;
      const y = h[k * W + from];
      const colour = cap[k * W + from];
      while (i < last && h[k * W + i] === y && cap[k * W + i] === colour && i - from < RUN) i++;
      this.y = y;
      this.tone = Math.round(toneOf(colour) * 255);
      this.level(k, from, i);
      if (this.inSight || this.casts) this.steps(k, from, i);
    }
  }
  /** The top of a run. */
  private level(k: number, from: number, to: number) {
    const { eye, sun, y } = this;
    const z = k - this.world.d / 2;
    const x0 = from - this.world.w / 2;
    const x1 = to - this.world.w / 2;
    const middle = (x0 + x1) / 2;
    const r = (x1 - x0) / 2 + 0.8;
    this.inSight = eye.sees(middle, y, z + 0.5, r + 2, 0.9);
    this.casts = sun.isNear(middle, z, r);
    if (this.inSight && y < eye.y) {
      eye.corner(0, x0, y, z);
      eye.corner(1, x1, y, z);
      eye.corner(2, x1, y, z + 1);
      eye.corner(3, x0, y, z + 1);
      eye.draw(TOP, this.tone, LAND, 0);
    }
    if (this.casts) {
      sun.corner(0, x0, y, z);
      sun.corner(1, x1, y, z);
      sun.corner(2, x1, y, z + 1);
      sun.corner(3, x0, y, z + 1);
      sun.cast();
    }
  }
  /** The steps down from it: to the west and east at its ends, and to the north and south all along. */
  private steps(k: number, from: number, to: number) {
    const { w: W, d: D } = this.world;
    const { h } = this.world.terrain;
    const z = k - D / 2;
    const x0 = from - W / 2;
    const x1 = to - W / 2;
    this.step(WEST, x0, z, x0, z + 1, from ? h[k * W + from - 1] : NOWHERE);
    this.step(EAST, x1, z, x1, z + 1, to < W ? h[k * W + to] : NOWHERE);
    for (let face = NORTH; face >= SOUTH; face--) {
      const row = face === NORTH ? k - 1 : k + 1;
      const edge = face === NORTH ? z : z + 1;
      const isOn = row >= 0 && row < D;
      for (let q = from; q < to;) {
        const start = q;
        const low = isOn ? h[row * W + q] : NOWHERE;
        while (q < to && (isOn ? h[row * W + q] : NOWHERE) === low) q++;
        this.step(face, start - W / 2, edge, q - W / 2, edge, low);
      }
    }
  }
  private step(face: number, x0: number, z0: number, x1: number, z1: number, low: number) {
    const { eye, sun, y } = this;
    if (low >= y) return;
    if (this.inSight && this.isTowardEye(face, x0, z0)) {
      eye.corner(0, x0, low, z0);
      eye.corner(1, x1, low, z1);
      eye.corner(2, x1, y, z1);
      eye.corner(3, x0, y, z0);
      eye.draw(face, Math.round(this.tone * STEEP), LAND, 0);
    }
    if (this.casts && SIDES[face][0] * sun.x + SIDES[face][2] * sun.z > 0) {
      sun.corner(0, x0, low, z0);
      sun.corner(1, x1, low, z1);
      sun.corner(2, x1, y, z1);
      sun.corner(3, x0, y, z0);
      sun.cast();
    }
  }
  private isTowardEye(face: number, x: number, z: number) {
    if (face === WEST) return x > this.eye.x;
    if (face === EAST) return x < this.eye.x;
    return face === NORTH ? z > this.eye.z : z < this.eye.z;
  }
}
export const drawGround = (world: World, eye: Eye, sun: Sun) => new Ground(world, eye, sun).draw();

/** Pools and rivers. */
export function drawWater(world: World, eye: Eye) {
  for (const { x0, y, z0, x1, z1, deep } of world.water) {
    if (deep || y >= eye.y) continue;
    if (!eye.sees((x0 + x1) / 2, y, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2, 0.5)) continue;
    eye.corner(0, x0, y, z0);
    eye.corner(1, x1, y, z0);
    eye.corner(2, x1, y, z1);
    eye.corner(3, x0, y, z1);
    eye.draw(TOP, POOL, WATER, 0);
  }
}
/** The open sea, past the edge of the map as well: down along each line of sight to where it stands. */
export function drawSea(world: World, eye: Eye) {
  const deep = world.deeps?.[0];
  if (!deep) return;
  const { page, zoom } = eye;
  const { w, h } = page;
  for (let y = 0; y < h; y++) {
    const down = eye.fy + (eye.uy * (h / 2 - y - 0.5)) / zoom;
    if (down >= -1e-4) continue;
    const near = 1 / ((deep.y - eye.y) / down);
    for (let o = y * w; o < (y + 1) * w; o++) {
      if (near > page.near[o]) {
        page.near[o] = near;
        page.face[o] = TOP;
        page.tone[o] = SEA;
        page.kind[o] = WATER;
        page.part[o] = 0;
      }
    }
  }
}
