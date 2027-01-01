// The country beyond a map's fence: how high it stands anywhere, and what lies there.
import type { Surroundings, Tree } from '../surroundings.ts';
import type { World } from '../world.ts';
import { creeksOut } from './creeks.ts';
import { Dyes } from './dyes.ts';
import {
  CROPS,
  localX,
  localZ,
  offCourse,
  outside,
  ready,
  roadReach,
  rowAt,
  within,
  type Kind,
  type Ready,
} from './features.ts';
import { lieOf } from './lie.ts';
import { noise, smooth } from './noise.ts';
import { Pads } from './pads.ts';
import { carved, carves, raised, raises, type Carve, type Raise } from './relief.ts';

/** Nothing grows this near the edge of a road, a river, a town or a field. */
const VERGE = { road: 3, river: 4, towers: 2, crops: 1.5 };
type Covering = Kind<'road' | 'river' | 'towers' | 'crops' | 'forest'>;
const covers = (f: Ready): f is Covering =>
  f.kind === 'road' || f.kind === 'river' || f.kind === 'towers' || f.kind === 'crops' || f.kind === 'forest';

export class Country {
  readonly ground: Omit<Surroundings, 'features'>;
  readonly features: Ready[];
  readonly openSea: boolean;
  readonly dyes: Dyes;
  /** The chance of a tree at the thickest of its woods. */
  readonly thickest: number;
  private raises: Raise[];
  private carves: Carve[];
  private covers: Covering[];
  private roads: Kind<'road'>[];
  private pads: Pads;
  private halfW: number;
  private halfD: number;
  private lie: ReturnType<typeof lieOf>;

  constructor(w: World) {
    const { features, ...ground } = w.backdrop.land!;
    this.halfW = w.w / 2;
    this.halfD = w.d / 2;
    this.ground = ground;
    this.lie = lieOf(ground);
    // On an island surrounded by deep water the bed already runs on past the fence.
    // Treating each wet edge as a river leaves little blocks of grass between them at the corners.
    this.openSea = ground.base === 'coast' && !!ground.island && !features.length && w.water.some(q => q.deep);
    this.features = this.openSea ? [] : [...features, ...creeksOut(w, ground.water)].map(ready);
    this.raises = this.features.filter(raises);
    this.carves = this.features.filter(carves);
    this.covers = this.features.filter(covers);
    this.roads = this.covers.filter(f => f.kind === 'road');
    this.thickest = Math.max(0, ...this.covers.map(f => (f.kind === 'forest' ? f.thick : 0)));
    this.pads = new Pads(this.features, ground.models, (x, z) =>
      Math.max(ground.water + 1.5, Math.round(this.unlevelled(x, z, 4))),
    );
    this.dyes = new Dyes(this, w.backdrop.ground);
  }

  /** How far beyond the fence a point is. */
  out(x: number, z: number) {
    const dx = (x < 0 ? -x : x) - this.halfW;
    const dz = (z < 0 ? -z : z) - this.halfD;
    if (dx <= 0) return dz > 0 ? dz : 0;
    if (dz <= 0) return dx;
    return Math.sqrt(dx * dx + dz * dz);
  }

  /** How high the land is, before it is cut into blocks and levelled for what is built on it. */
  private unlevelled(x: number, z: number, detail: number): number {
    const { seed } = this.ground;
    const out = this.out(x, z);
    let h = this.lie(x, z, out, seed, detail);
    for (let i = 0; i < this.raises.length; i++) {
      const f = this.raises[i];
      if (!outside(f, x, z)) h = raised(f, x, z, h, seed);
    }
    if (h > 0) h *= smooth(3, 24, out);
    else if (h < 0) h *= smooth(3, 14, out);
    for (let i = 0; i < this.carves.length; i++) {
      const f = this.carves[i];
      if (!outside(f, x, z)) h = carved(f, x, z, out, h, this.ground);
    }
    return h;
  }
  /** How high the land is. `detail` is how many layers of noise go into it. */
  height(x: number, z: number, detail = 4): number {
    if (this.openSea) return this.ground.water - 16;
    const h = this.unlevelled(x, z, detail);
    return this.out(x, z) > 2 ? this.pads.level(x, z, h) : h;
  }
  /** How high the block there is, for blocks of a size, which go up in steps of their own. */
  block(x: number, z: number, size: number, detail = 4) {
    const step = stepOf(size);
    return Math.round(this.height(x, z, detail) / step - (size < 2 ? 0 : 0.05)) * step + 0;
  }

  /** What lies on the land there: the colour of a road, crops, a wood. `keep` is where nothing may grow. */
  on(x: number, z: number) {
    let road: string | null = null;
    let crop: string | null = null;
    let wood: { kind: Tree; thick: number } | null = null;
    let keep = false;
    for (let i = 0; i < this.covers.length; i++) {
      const f = this.covers[i];
      if (outside(f, x, z)) continue;
      if (f.kind === 'road') {
        const off = offCourse(f, x, z);
        if (off < roadReach(f, this.out(x, z))) road = f.c;
        keep ||= off < f.w / 2 + VERGE.road;
      } else if (f.kind === 'river') {
        keep ||= offCourse(f, x, z) < f.w / 2 + VERGE.river;
      } else if (f.kind === 'towers') {
        keep ||= within(f, x, z, VERGE.towers);
      } else if (f.kind === 'crops') {
        keep ||= within(f, x, z, VERGE.crops);
        if (within(f, x, z, 0)) crop = CROPS[f.crop][rowAt(f, x, z)];
      } else {
        const u = localX(f, x, z) / f.w;
        const v = localZ(f, x, z) / f.d;
        const q = Math.sqrt(u * u + v * v) * 2 + (noise(x / 16, z / 16, this.ground.seed + 2) - 0.5) * 0.5;
        if (q < 1) wood = { kind: f.tree, thick: f.thick * (1.15 - q * q * 0.5) };
      }
    }
    keep ||= this.pads.covers(x, z);
    return { road, crop, wood, keep };
  }
  hasRoad(x: number, z: number) {
    for (const f of this.roads) {
      if (!outside(f, x, z) && offCourse(f, x, z) < roadReach(f, this.out(x, z))) return true;
    }
    return false;
  }

  /** The colour of the top of a block `h` high, which stands `drop` above the lowest next to it. */
  top(x: number, z: number, h: number, drop: number, slope: number): readonly number[] {
    const colour = [0, 0, 0];
    this.dyes.top(x, z, h, drop, slope, colour);
    return colour;
  }
}

/** How much higher or lower one block of a size can be than the next. */
function stepOf(size: number) {
  if (size < 2) return 0.5;
  if (size < 8) return 1;
  return size < 16 ? 2 : 4;
}

const countries = new WeakMap<World, Country>();
/** The lie of the land round a world that has any. */
export function countryOf(w: World): Country | null {
  if (!w.backdrop.land) return null;
  let c = countries.get(w);
  if (!c) countries.set(w, (c = new Country(w)));
  return c;
}
