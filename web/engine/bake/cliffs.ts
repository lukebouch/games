// The sides of the ground, wherever one cell stands higher than the next. Each has the cap's colour at the top, turf
// below that on some maps, and soil down to the bottom. Neighbouring cells with the same bands are drawn as one.
import { rgb } from '../../kit/three/color.ts';
import { BEDROCK, CAP, TURF } from '../world.ts';
import { showing, type Faces } from './faces.ts';
import type { Job } from './job.ts';
import { DRY, seaLevel } from './water.ts';

/**
 * How far down the sides of the sea bed are the colour of its top, in metres. Enough that a step of half a metre is all
 * sand: its foot in brown soil would draw the bed as a map draws hills.
 */
const SAND = 0.75;
/** Bands thinner than this are left out. */
const THIN = 1e-4;
/** Caps whose colours are this close are drawn as one. */
const ALIKE = 0.018;
/** Cliffs go on this far under the water at their foot. */
const UNDER_WATER = 0.05;

const alike = (a: readonly number[], b: readonly number[]) =>
  Math.abs(a[0] - b[0]) <= ALIKE && Math.abs(a[1] - b[1]) <= ALIKE && Math.abs(a[2] - b[2]) <= ALIKE;

/** The line of cliffs at hand: all that look one way from one row or column of cells. */
type Line = {
  f: number;
  /** How far out they are along the way they look. */
  at: number;
  /** Half the map, for turning cells along the line into metres. */
  half: number;
  stretch: number;
};

/** One band of the line at hand, as far as it goes on unchanged. */
class Band {
  private low = 0.5;
  private high = 0.5;
  /** The cells it runs from and to, or -1 while there is none. */
  private from = -1;
  private to = -1;
  /** Whether a box may stand against it somewhere. */
  private boxed = false;
  private soil = '';
  private colour: readonly number[] = [];
  private readonly faces: Faces;
  private readonly laps: boolean;

  constructor(faces: Faces, laps: boolean) {
    this.faces = faces;
    this.laps = laps;
  }

  /** Add a cell. Its colour is that of `soil`, or `cap` where that is given. */
  add(line: Line, i: number, low: number, high: number, boxed: boolean, soil: string, cap?: readonly number[]) {
    if (!(high - low > THIN)) return this.end(line);
    if (this.from >= 0 && this.to === i && this.low === low && this.high === high) {
      if (cap ? alike(cap, this.colour) : soil === this.soil) {
        this.to = i + 1;
        this.boxed ||= boxed;
        return;
      }
    }
    this.end(line);
    this.low = low;
    this.high = high;
    this.from = i;
    this.to = i + 1;
    this.boxed = boxed;
    this.soil = soil;
    this.colour = cap ?? rgb(soil);
  }
  /** Draw what there is of it. */
  end({ f, at, half, stretch }: Line) {
    if (this.from < 0) return;
    const { faces } = this;
    const from = this.from - half;
    const to = this.to - half;
    const paint = showing(this.colour, null, stretch);
    paint.hide = this.boxed;
    const lapped = faces.laps;
    faces.laps = lapped && this.laps;
    if (f < 2) faces.face(f, at, this.low, from, this.high, to, paint);
    else faces.face(f, at, from, this.low, to, this.high, paint);
    faces.laps = lapped;
    this.from = -1;
  }
}

/** How many rows or columns of cells to do at a time. */
const ROWS = 32;

export function* drawCliffs(job: Job): Generator<void> {
  const { w, d } = job.w;
  const cliffs = new Cliffs(job);
  for (let i = 0; i < w; i++) {
    cliffs.line(0, i);
    cliffs.line(1, i);
    if (i % ROWS === ROWS - 1) yield;
  }
  for (let k = 0; k < d; k++) {
    cliffs.line(4, k);
    cliffs.line(5, k);
    if (k % ROWS === ROWS - 1) yield;
  }
  drawBanks(job);
}

/** How high the country stands just over the fence. */
const beyond = ({ country }: Job, x: number, z: number) => (country ? country.block(x, z, 1) : 0);

class Cliffs {
  private readonly cap: Band;
  private readonly turf: Band;
  private readonly soil: Band;
  private readonly sea: number | undefined;
  /** How far down the soil is drawn: to the bottom of the sea, where there is one. */
  private readonly floor: number;
  private readonly job: Job;

  constructor(job: Job) {
    this.job = job;
    const { faces, quality, w } = job;
    this.cap = new Band(faces, !quality.quick);
    this.turf = new Band(faces, !quality.quick);
    this.soil = new Band(faces, true);
    this.sea = seaLevel(w);
    this.floor = this.sea === undefined ? BEDROCK : w.terrain.h.reduce((low, y) => Math.min(low, y), BEDROCK);
  }

  /** The cliffs that look the way of side `f` from column `row` of cells, or from that row where it looks along z. */
  line(f: number, row: number) {
    const { w: W, d: D } = this.job.w;
    const alongX = f < 2;
    const rows = alongX ? W : D;
    const cells = alongX ? D : W;
    const outwards = f & 1 ? 0 : 1;
    const line: Line = {
      f,
      at: row - rows / 2 + outwards,
      half: cells / 2,
      stretch: this.job.quality.wallStretch,
    };
    const atFence = outwards ? row === rows - 1 : row === 0;
    const next = (alongX ? 1 : W) * (outwards ? 1 : -1);
    for (let i = 0; i < cells; i++) {
      const cell = alongX ? i * W + row : row * W + i;
      if (atFence) this.stepAtFence(line, i, cell);
      else this.step(line, i, cell, cell + next);
    }
    this.end(line);
  }
  private end(line: Line) {
    this.cap.end(line);
    this.turf.end(line);
    this.soil.end(line);
  }

  private stepAtFence(line: Line, i: number, cell: number) {
    const { f, at, half } = line;
    const out = at + (f & 1 ? -0.5 : 0.5);
    const along = i - half + 0.5;
    // The bed goes on under the fence (seabed.ts), whatever the country out there says.
    const underSea = this.sea !== undefined && this.job.w.terrain.h[cell] < this.sea;
    if (underSea) this.end(line);
    else this.bands(line, i, cell, f < 2 ? beyond(this.job, out, along) : beyond(this.job, along, out), Infinity);
  }
  private step(line: Line, i: number, cell: number, next: number) {
    const { covered, solids } = this.job;
    const water = covered[next];
    let foot = this.job.w.terrain.h[next];
    if (water > DRY / 10) foot = Math.max(foot, water - UNDER_WATER);
    this.bands(line, i, cell, foot, Math.max(solids.grid.cellMaxY[next], solids.trim.cellMaxY[next]));
  }
  /** One cell's cliff, down to `foot`, with boxes against it up to `boxTop`. */
  private bands(line: Line, i: number, cell: number, foot: number, boxTop: number) {
    const { h, soil, turf } = this.job.w.terrain;
    const top = h[cell];
    if (foot >= top - THIN) return this.end(line);
    const green = turf?.[cell];
    const capped = this.sea !== undefined && top < this.sea ? SAND : CAP;
    const capFoot = Math.max(foot, top - capped);
    this.cap.add(line, i, capFoot, top, boxTop > capFoot, '', this.job.shader.tops[cell]);
    if (green) {
      const turfFoot = Math.max(foot, top - TURF);
      this.turf.add(line, i, turfFoot, capFoot, boxTop > turfFoot, green);
    } else this.turf.end(line);
    const soilFoot = Math.max(foot, this.floor);
    const soilTop = Math.max(foot, top - Math.max(capped, green ? TURF : CAP));
    this.soil.add(line, i, soilFoot, soilTop, boxTop > soilFoot, soil[cell]);
  }
}

/** The other way about: where the country beyond the fence stands higher than the map, its side as seen from inside. */
function drawBanks(job: Job) {
  const { w: W, d: D, terrain } = job.w;
  const sea = seaLevel(job.w);
  const bank = (f: number, cell: number, at: number, along: number) => {
    const y = terrain.h[cell];
    if (sea !== undefined && y < sea) return;
    const out = at + (f & 1 ? 0.5 : -0.5);
    const top = f < 2 ? beyond(job, out, along + 0.5) : beyond(job, along + 0.5, out);
    if (!(top > y)) return;
    const paint = showing(rgb(terrain.soil[cell]), null, 1.1);
    if (f < 2) job.faces.face(f, at, y, along, top, along + 1, paint);
    else job.faces.face(f, at, along, y, along + 1, top, paint);
  };
  for (let k = 0; k < D; k++) {
    bank(0, k * W, -W / 2, k - D / 2);
    bank(1, k * W + W - 1, W / 2, k - D / 2);
  }
  for (let i = 0; i < W; i++) {
    bank(4, i, -D / 2, i - W / 2);
    bank(5, (D - 1) * W + i, D / 2, i - W / 2);
  }
}
