// One ring of blocks round the map, all of a size.
import type { World } from '../world.ts';
import { rgb } from '../../kit/three/color.ts';
import type { Coarse } from './coarse.ts';
import type { Country } from './country.ts';
import type { Sheets } from './sheets.ts';
import { Runs, type Side } from './walls.ts';

const PLANK = rgb('#a9793f');
/** What counts as lower, and not just as rounding. */
const LEVEL = 1e-4;
/** The light at the foot of a side, and where it goes down out of sight. */
const FOOT = 0.72;
const HIDDEN = 0.95;
/** How much darker a corner of a top gets with each of its three neighbours that stands higher. */
const CORNER_SHADE = 0.17;

/** For blocks up to 2 m, up to 4 m and bigger. */
type BySize = readonly [number, number, number];
const bySize = (size: number, of: BySize) => (size <= 2 ? of[0] : of[size <= 4 ? 1 : 2]);
/** How much colours may differ and still go into one side or one top. */
const TOLERANCE: Record<'quick' | 'fine', { side: BySize; top: BySize }> = {
  quick: { side: [0.018, 0.045, 0.09], top: [0.015, 0.045, 0.09] },
  fine: { side: [0.014, 0.022, 0.032], top: [0.01, 0.02, 0.03] },
};

/** How many layers of noise a quick ring's heights are made of. */
function detailOf(size: number) {
  if (size < 2) return 4;
  return size < 4 ? 3 : 2;
}

export type Setting = {
  world: World;
  country: Country;
  coarse: Coarse;
  sheets: Sheets;
  /** How far out the camera gets, for a `quick` one. Sides past that and facing away are never seen. */
  bound: number;
  quick: boolean;
};
/** Blocks of `size` between two rectangles, given as how far each reaches from the middle. */
export type Extent = { size: number; inX: number; inZ: number; outX: number; outZ: number };

export class Ring {
  private set: Setting;
  private at: Extent;
  private nx: number;
  private nz: number;
  /** Each block's height, with one more all round. */
  private heights: Float32Array;
  private stride: number;
  /** What is still to be covered, a byte a block: water, and land. */
  private wet: Uint8Array;
  private dry: Uint8Array;
  private part: Uint8Array;
  /** How many of the neighbours at each corner stand higher, two bits each. */
  private corners: Uint8Array;
  /** The height and colour of each block's top. */
  private level: Float32Array;
  private red: Float32Array;
  private green: Float32Array;
  private blue: Float32Array;
  private runs: Runs;
  /** How high the layers of a canyon's sides are, or 0 where sides are all of a piece. */
  private layer: number;

  /** The block at hand: its middle, height and light, the sheet it goes in, and the colour of its top. */
  private x = 0;
  private z = 0;
  private y = 0;
  private sunlight = 1;
  private sheet = 0;
  private top = [0, 0, 0];
  private colour = [0, 0, 0];
  private side: Side = { f: 0, out: 0, slot: 0, step: 0, u: 0 };

  constructor(set: Setting, at: Extent) {
    const { size } = at;
    const { quick } = set;
    this.set = set;
    this.at = at;
    this.nx = Math.round((at.outX * 2) / size);
    this.nz = Math.round((at.outZ * 2) / size);
    this.stride = this.nx + 2;
    this.heights = new Float32Array(this.stride * (this.nz + 2));
    const cells = this.nx * this.nz;
    this.wet = new Uint8Array(cells);
    this.dry = new Uint8Array(cells);
    this.part = new Uint8Array(cells);
    this.corners = new Uint8Array(cells);
    this.level = new Float32Array(cells);
    this.red = new Float32Array(cells);
    this.green = new Float32Array(cells);
    this.blue = new Float32Array(cells);
    this.runs = new Runs(set.sheets.parts, this.nx, size, bySize(size, TOLERANCE[quick ? 'quick' : 'fine'].side));
    const layered = set.country.ground.base === 'canyon' && !(quick && size >= 8);
    this.layer = layered ? (size > 8 ? 6 : 3) : 0;
  }

  draw() {
    // The outermost blocks of a quick one are the coarse copy's own.
    if (this.set.quick && this.at.size === 16) this.readHeights();
    else this.fillHeights();
    this.drawBlocks();
    this.drawTops();
    this.drawWater();
  }

  private inside(x: number, z: number) {
    return Math.abs(x) < this.at.inX && Math.abs(z) < this.at.inZ;
  }

  private readHeights() {
    const { heights, nx } = this.set.coarse;
    const { size, inX, inZ, outX, outZ } = this.at;
    for (let k = -1; k <= this.nz; k++) {
      const deep = Math.abs((k + 0.5) * size - outZ) < inZ - size;
      for (let i = -1; i <= this.nx; i++) {
        if (deep && Math.abs((i + 0.5) * size - outX) < inX - size) continue;
        const h = heights[(k + 1) * nx + i + 1];
        this.heights[(k + 1) * this.stride + i + 1] = Math.round(h * 0.25 - 0.05) * 4 + 0;
      }
    }
  }
  private fillHeights() {
    const { country, world, quick } = this.set;
    const { size, inX, inZ, outX, outZ } = this.at;
    const detail = quick ? detailOf(size) : 4;
    for (let k = -1; k <= this.nz; k++) {
      const z = (k + 0.5) * size - outZ;
      const deep = Math.abs(z) < inZ - size;
      for (let i = -1; i <= this.nx; i++) {
        const x = (i + 0.5) * size - outX;
        if (deep && Math.abs(x) < inX - size) continue;
        // The finest ring lies along the fence, against the map's own ground.
        this.heights[(k + 1) * this.stride + i + 1] =
          size === 1 && this.inside(x, z)
            ? (world.terrain.h[Math.floor(z + inZ) * world.w + Math.floor(x + inX)] ?? 0)
            : country.block(x, z, size, detail);
      }
    }
  }

  /** Every block's sides. Its top and its water are left for later, to go into bigger pieces. */
  private drawBlocks() {
    const { nx, nz, stride, runs, set } = this;
    const { size, outX, outZ } = this.at;
    const { water } = set.country.ground;
    for (let k = 0; k < nz; k++) {
      this.z = k * size - outZ + size * 0.5;
      for (let i = 0; i < nx; i++) {
        this.x = i * size - outX + size * 0.5;
        if (this.inside(this.x, this.z)) {
          runs.endAt(i);
          continue;
        }
        const cell = k * nx + i;
        const at = (k + 1) * stride + i + 1;
        this.y = this.heights[at];
        this.sheet = set.sheets.numberAt(this.x, this.z);
        if (this.y < water) {
          this.wet[cell] = 1;
          runs.endAt(i);
          this.bridge();
          continue;
        }
        this.drawBlock(cell, at, i, k);
      }
      runs.endRow();
    }
    runs.endAll();
  }
  /** Planks, where a road crosses the water. */
  private bridge() {
    const { x, z } = this;
    const { size } = this.at;
    const { country, sheets } = this.set;
    if (size >= 16 || !country.hasRoad(x, z)) return;
    const y = Math.max(0.1, country.ground.water + 0.5);
    sheets.parts[this.sheet].box({ w: size, h: 0.5, d: size, x, y, z }, PLANK, false, Infinity);
  }
  private drawBlock(cell: number, at: number, i: number, k: number) {
    const { heights, stride, x, y, z, top } = this;
    const { size, outX, outZ } = this.at;
    const { country, coarse, quick } = this.set;
    const east = heights[at + 1];
    const west = heights[at - 1];
    const south = heights[at + stride];
    const north = heights[at - stride];
    const drop = y - Math.min(east, west, south, north);
    const far = quick && size >= 8;
    this.sunlight = coarse.sunlight(x, y, z);
    country.dyes.top(x, z, y, drop, drop / size, top, far);
    this.dry[cell] = 1;
    this.part[cell] = this.sheet;
    this.corners[cell] = far ? 0 : this.cornersAt(at, y + 0.2);
    this.level[cell] = y;
    this.red[cell] = top[0] * this.sunlight;
    this.green[cell] = top[1] * this.sunlight;
    this.blue[cell] = top[2] * this.sunlight;
    const x0 = i * size - outX;
    const z0 = k * size - outZ;
    this.addSide(0, i, k, x0 + size, z0, east, x + size, z);
    this.addSide(1, this.nx + i, k, x0, z0, west, x - size, z);
    this.addSide(4, this.runs.south, i, z0 + size, x0, south, x, z + size);
    this.addSide(5, this.runs.north, i, z0, x0, north, x, z - size);
  }
  /** How many neighbours at each corner stand higher than `y`. */
  private cornersAt(at: number, y: number) {
    const { heights: h, stride } = this;
    const east = h[at + 1] > y ? 1 : 0;
    const west = h[at - 1] > y ? 1 : 0;
    const south = h[at + stride] > y ? 1 : 0;
    const north = h[at - stride] > y ? 1 : 0;
    const northWest = west + north + (h[at - stride - 1] > y ? 1 : 0);
    const southWest = west + south + (h[at + stride - 1] > y ? 1 : 0);
    const southEast = east + south + (h[at + stride + 1] > y ? 1 : 0);
    const northEast = east + north + (h[at - stride + 1] > y ? 1 : 0);
    return northWest | (southWest << 2) | (southEast << 4) | (northEast << 6);
  }

  /**
   * The side of the block at hand that faces `f`, `out` along its axis and from `u` on along the other. Its neighbour
   * there is `below` high with its middle at `bx`, `bz`. As plain numbers, for there is one of these four times for
   * every block.
   */
  private addSide(
    f: number,
    slot: number,
    step: number,
    out: number,
    u: number,
    below: number,
    bx: number,
    bz: number,
  ) {
    const { y, runs } = this;
    const { size, outX, outZ } = this.at;
    const inner = this.inside(bx, bz);
    // Where another size of blocks begins, sides go on down behind them, to leave no gaps.
    const seam = inner || Math.abs(bx) > outX || Math.abs(bz) > outZ;
    const away = (f & 1 ? -out : out) > this.set.bound;
    if (away || (below >= y - LEVEL && !seam)) {
      runs.end(slot);
      return;
    }
    const { water } = this.set.country.ground;
    let foot = below;
    if (seam && !(size === 1 && inner)) foot = Math.min(below, y) - size * 1.5 - 2;
    if (below < water && water - 0.15 > foot) foot = water - 0.15;
    if (foot >= y - LEVEL) {
      runs.end(slot);
      return;
    }
    const { side } = this;
    side.f = f;
    side.slot = slot;
    side.step = step;
    side.out = out;
    side.u = u;
    if (this.layer) {
      runs.end(slot);
      this.drawLayers(side, foot, y - below, seam);
      return;
    }
    this.dyeSide((foot + y) * 0.5, y - below);
    runs.add(side, foot, y, this.colour, seam ? HIDDEN : FOOT, this.sheet);
  }
  private dyeSide(y: number, drop: number) {
    const { colour, sunlight } = this;
    this.set.country.dyes.side(y, this.top, drop, this.at.size, this.x, this.z, colour);
    colour[0] *= sunlight;
    colour[1] *= sunlight;
    colour[2] *= sunlight;
  }
  /** The layers of a canyon's side, each a colour of its own. */
  private drawLayers({ f, out, u }: Side, foot: number, drop: number, seam: boolean) {
    const { y, layer, colour } = this;
    const mesh = this.set.sheets.parts[this.sheet];
    for (let from = foot; from < y - LEVEL;) {
      const to = Math.min(y, (Math.floor(from / layer + 1e-6) + 1) * layer);
      this.dyeSide((from + to) * 0.5, drop);
      mesh.wall(f, out, u, this.at.size, from, to, colour, from === foot && !seam ? FOOT : HIDDEN);
      from = to;
    }
  }

  /** The tops, level ones of nearly one colour together. */
  private drawTops() {
    const { nx, nz, dry, colour } = this;
    const { size, outX, outZ } = this.at;
    const tolerance = bySize(size, TOLERANCE[this.set.quick ? 'quick' : 'fine'].top);
    const lights = [0, 0, 0, 0];
    for (let k0 = 0; k0 < nz; k0++) {
      for (let i0 = 0; i0 < nx; i0++) {
        const first = k0 * nx + i0;
        if (!dry[first]) continue;
        const higher = this.corners[first];
        const northWest = higher & 3;
        const southWest = (higher >> 2) & 3;
        const southEast = (higher >> 4) & 3;
        const northEast = (higher >> 6) & 3;
        let i1 = i0 + 1;
        // Only along a way that its shade does not change, or it would be stretched.
        if (northWest === northEast && southWest === southEast) {
          while (i1 < nx && this.sameTop(i1, k0, first, tolerance)) i1++;
        }
        let k1 = k0 + 1;
        if (northWest === southWest && northEast === southEast) {
          while (k1 < nz && this.sameTops(i0, i1, k1, first, tolerance)) k1++;
        }
        clear(dry, nx, i0, k0, i1, k1);
        colour[0] = this.red[first];
        colour[1] = this.green[first];
        colour[2] = this.blue[first];
        lights[0] = 1 - CORNER_SHADE * northWest;
        lights[1] = 1 - CORNER_SHADE * southWest;
        lights[2] = 1 - CORNER_SHADE * southEast;
        lights[3] = 1 - CORNER_SHADE * northEast;
        this.set.sheets.parts[this.part[first]].top(
          i0 * size - outX,
          k0 * size - outZ,
          i1 * size - outX,
          k1 * size - outZ,
          this.level[first],
          colour,
          lights,
        );
      }
    }
  }
  private sameTops(i0: number, i1: number, k: number, first: number, tolerance: number) {
    for (let i = i0; i < i1; i++) if (!this.sameTop(i, k, first, tolerance)) return false;
    return true;
  }
  private sameTop(i: number, k: number, first: number, tolerance: number) {
    const cell = k * this.nx + i;
    return (
      this.dry[cell] === 1 &&
      this.part[cell] === this.part[first] &&
      this.corners[cell] === this.corners[first] &&
      this.level[cell] === this.level[first] &&
      Math.abs(this.red[cell] - this.red[first]) <= tolerance &&
      Math.abs(this.green[cell] - this.green[first]) <= tolerance &&
      Math.abs(this.blue[cell] - this.blue[first]) <= tolerance
    );
  }

  /** The water, in as few rectangles as may be. */
  private drawWater() {
    const { nx, nz, wet } = this;
    const { size, outX, outZ } = this.at;
    for (let k0 = 0; k0 < nz; k0++) {
      for (let i0 = 0; i0 < nx; i0++) {
        if (!wet[k0 * nx + i0]) continue;
        let i1 = i0 + 1;
        while (i1 < nx && wet[k0 * nx + i1]) i1++;
        let k1 = k0 + 1;
        while (k1 < nz && full(wet, k1 * nx + i0, k1 * nx + i1)) k1++;
        clear(wet, nx, i0, k0, i1, k1);
        this.set.sheets.flood(i0 * size - outX, k0 * size - outZ, i1 * size - outX, k1 * size - outZ);
      }
    }
  }
}

function clear(cells: Uint8Array, nx: number, i0: number, k0: number, i1: number, k1: number) {
  for (let k = k0; k < k1; k++) cells.fill(0, k * nx + i0, k * nx + i1);
}
function full(cells: Uint8Array, from: number, to: number) {
  for (let c = from; c < to; c++) if (!cells[c]) return false;
  return true;
}
