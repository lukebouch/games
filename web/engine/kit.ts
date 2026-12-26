// Pieces maps are built from. x, z is a piece's middle and y its bottom unless said otherwise, and w, d its size along
// x and z.
import {
  CAP,
  indexWorld,
  type Mechanism,
  type Base,
  type Bounds,
  type Box,
  type Flag,
  type Ladder,
  type Lamp,
  type Lift,
  type Mark,
  type Palette,
  type Place,
  type Spawn,
  type Stand,
  type Water,
  type World,
  type Zone,
} from './world.ts';
import { CEILING } from './numbers.ts';
import type { Surroundings } from './surroundings.ts';

export const C = {
  red: '#f0503c',
  blue: '#2f7de0',
  yellow: '#ffcf3f',
  cream: '#f4ecd6',
  wood: '#c98d4d',
  dark: '#a96f38',
  stone: '#b9b4a8',
  stone2: '#a19c92',
  dirt: '#c9a468',
  ink: '#2d3142',
  leaf: '#3f9148',
  leaf2: '#4faa52',
  leaf3: '#66bd5c',
  trunk: '#8c5a35',
  steel: '#8d97a8',
  floor: '#b58955',
  green: '#3f9148',
  grass: '#78bd4e',
  grass2: '#83c957',
};
/** Grass up a hillside, and on its top, where the ground is grass. */
export const GRASS = [
  [C.grass, C.grass2],
  ['#8bbf55', '#95c95e'],
  ['#a3c066', '#adc970'],
] as const;
export const SUNNY: Palette = {
  sky: '#7fd0f2',
  fog: '#a5def2',
  ground: C.grass,
  sun: '#ffebc8',
  hemiSky: '#bdd8ff',
  hemiGround: '#b08d92',
  azimuth: 239,
  elevation: 42.5,
  deep: '#2c88c2',
  shallow: '#61d7d9',
};
export type Side = 'n' | 's' | 'e' | 'w';
export type Axis = 'x' | 'z';
/** A hole in a wall: middle along it, width, bottom and top. */
export type Opening = [at: number, w: number, y0: number, y1: number];
export type Rect = [x0: number, z0: number, x1: number, z1: number];
type Flags = Partial<
  Pick<
    Box,
    | 'deco'
    | 'see'
    | 'veil'
    | 'off'
    | 'hide'
    | 'glow'
    | 'breeze'
    | 'emit'
    | 'roost'
    | 'voice'
    | 'note'
    | 'rx'
    | 'ry'
    | 'rz'
    | 'panel'
  >
>;

export const OUT: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export const FACING: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
/** Yaw that looks that way, or from one point to another. */
export const yawOf = (s: Side) => ({ n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 })[s];
export const yawTo = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(x0 - x1, z0 - z1);
/** The four yellow lines marking the capture area. */
export function outline({ x, y, z, w, d }: Zone): Box[] {
  const line = (x: number, z: number, w: number, d: number): Box => ({
    x0: x - w / 2,
    x1: x + w / 2,
    y0: y,
    y1: y + 0.06,
    z0: z - d / 2,
    z1: z + d / 2,
    c: C.yellow,
    deco: true,
    outline: true,
  });
  return [-1, 1].flatMap(s => [line(x, z + (s * d) / 2, w, 0.2), line(x + (s * w) / 2, z, 0.2, d)]);
}
export const door = (at = 0, w = 1.7, h = 2.3): Opening => [at, w, 0, h];
export const win = (at = 0, w = 1.5): Opening => [at, w, 1.1, 2.2];

type Span = {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y?: number;
  y0?: number;
  y1?: number;
  nx?: number;
  nz?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  xFirst?: boolean;
  form?: Box['form'];
};
type Spot = { x: number; y: number; z: number; yaw?: number };
/** A point turned about 0, 0 by quarters, clockwise as seen from above. */
export const spin = (x: number, z: number, turn: number): [number, number] => {
  for (let i = 0; i < turn; i++) [x, z] = [-z + 0, x];
  return [x, z];
};
/** Turn the axes of an angled decoration with its piece. Apply the tilts in their
 * original order or a sloping branch will point away from the trunk. */
export function turnAxes(b: Pick<Box, 'rx' | 'ry' | 'rz' | 'xFirst' | 'form'>, q: number) {
  if (b.form && q) b.form = { ...b.form, turn: (b.form.turn + q) % 4 };
  if (!b.rx && !b.rz) return;
  if (q % 2 && (b.ry || (b.rx && b.rz))) b.xFirst = !b.xFirst;
  for (let n = 0; n < q; n++) [b.rx, b.rz] = [-(b.rz ?? 0), b.rx ?? 0];
}
/** Repeatable chance from 0 to 1, from whole numbers: a place and, to tell uses apart, a seed. */
export const hash = (x: number, z: number, s = 0) => {
  let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 982451653)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** Cuts holes out of a rectangle, leaving rectangles. */
export function cut(r: Rect, holes: Rect[]): Rect[] {
  let out: Rect[] = [r];
  for (let hi = 0; hi < holes.length; hi++) {
    const h = holes[hi];
    const a = h[0];
    const b = h[1];
    const c = h[2];
    const d = h[3];
    const next: Rect[] = [];
    for (let qi = 0; qi < out.length; qi++) {
      const q = out[qi];
      const x0 = q[0];
      const z0 = q[1];
      const x1 = q[2];
      const z1 = q[3];
      if (a >= x1 || c <= x0 || b >= z1 || d <= z0) {
        next.push(q);
        continue;
      }
      if (b - z0 > 1e-6) next.push([x0, z0, x1, b]);
      if (z1 - d > 1e-6) next.push([x0, d, x1, z1]);
      const yLo = z0 > b ? z0 : b;
      const yHi = z1 < d ? z1 : d;
      if (yHi - yLo > 1e-6) {
        if (a - x0 > 1e-6) next.push([x0, yLo, a, yHi]);
        if (x1 - c > 1e-6) next.push([c, yLo, x1, yHi]);
      }
    }
    out = next;
    if (!out.length) break;
  }
  return out;
}

export type DigOptions = { depth?: number; c?: string };
export type TunnelOptions = DigOptions & {
  /** Width, an even number. */
  w?: number;
  /**
   * Whether each end has steps up to the surface. An end without simply stops, or opens into whatever else is dug
   * there.
   */
  ends?: [boolean | 0 | 1, boolean | 0 | 1];
  /** Stretches along it open to the sky. */
  gaps?: [from: number, to: number][];
  beams?: boolean;
  lamps?: boolean;
  /** The height of the ground over it if it isn't to be what was there, and the lining's colour. */
  top?: number;
  lining?: string;
};
export type HouseOptions = {
  y?: number;
  /** Storeys, each 3 high. */
  fl?: number;
  c?: string;
  rc?: string;
  /** flat is a deck with a parapet, reached by stairs inside unless noHatch. none leaves the top open. */
  r?: 'gable' | 'flat' | 'none';
  n?: Opening[];
  s?: Opening[];
  e?: Opening[];
  w?: Opening[];
  /** Openings of the storeys above. By default, windows above whatever is below. */
  up?: Partial<Record<Side, Opening[]>>;
  /** Which wall the first stairs run along. Chosen for you if left out; those after alternate. */
  stair?: Side;
  noHatch?: boolean;
  /** Gaps in a flat roof's parapet, for outside stairs, bridges and ladders: middle along that side, and width. */
  gaps?: [side: Side, at: number, w: number][];
  /** A crate in a corner. */
  inner?: boolean;
  floor?: string;
  /** A flat roof's colour, if not the floors', and how high its parapet is. Over 1.15 it can't be jumped onto. */
  deck?: string;
  parapet?: number;
};
export type KitOptions = {
  name: string;
  w: number;
  d: number;
  palette?: Palette;
  /** The two colours of the checkered ground. */
  ground?: [string, string];
  soil?: string;
  lining?: string;
  seed?: number;
  /**
   * The colour of the top of the ground's sides, in the open and not dug below the lie of the land: soil shows only
   * below it.
   */
  turf?: string;
  /** What lies beyond the fence. A flat meadow if left out. */
  land?: Surroundings;
  undergrowth?: Record<string, string>;
  /** Still water at the level of the sea beyond, `land.water`, is as deep as its bed, to swim and dive in. */
  deep?: boolean;
};
export const FLOOR = 3;
export const RISE = 0.5;
export const RUN = 0.6;
export const STAIR_W = 1.3;
export const STAIR_L = 3;
/** How long and how deep a base is. */
export const BASE_L = 9;
export const BASE_W = 5.2;
/** Centres of the base doors either side of the middle, and their width. */
export const BASE_DOOR = [2.1, 3.1] as const;

export class Kit {
  readonly o: KitOptions;
  readonly boxes: Box[] = [];
  private panels: Bounds[] = [];
  readonly ladders: Ladder[] = [];
  readonly lifts: Lift[] = [];
  readonly waters: Water[] = [];
  readonly airs: Bounds[] = [];
  readonly marks: Mark[] = [];
  readonly lamps: Lamp[] = [];
  readonly flags: Flag[] = [];
  private axles: Mechanism[] = [];
  readonly spawns: Spawn[] = [];
  readonly scattered: Place[] = [];
  readonly bases: Base[] = [];
  readonly stands: Stand[] = [];
  private hill: Zone | null = null;
  private h: Float64Array;
  private dug: (string | undefined)[];
  private roofed: ({ top: number; lining: string; /** The ground it was dug from. */ from: number } | undefined)[];
  private timbers: { ax: Axis; u: number; v: number; w: number; floor: number; lamp: boolean; beam: boolean }[] = [];
  private seed: number;
  private readonly w: number;
  private readonly d: number;
  /** The ground before anything was dug under it, and its colour. */
  private top: Float64Array;
  private skin: (string | undefined)[];
  /** Landforms put down so far, and the lie of the land once they have been made into ground. */
  private forms: {
    order: number;
    x: number;
    z: number;
    inv: number;
    bounds?: Rect;
    at: (x: number, z: number, h: number) => number;
  }[] = [];
  private lie: Float64Array | undefined;
  private frame: { x: number; z: number; y: number; turn: number } | null = null;

  constructor(o: KitOptions) {
    this.o = o;
    this.w = o.w;
    this.d = o.d;
    if (o.w % 2 || o.d % 2) throw new Error('A map must be an even number of metres each way');
    this.h = new Float64Array(o.w * o.d);
    this.dug = new Array(o.w * o.d);
    this.roofed = new Array(o.w * o.d);
    this.top = new Float64Array(o.w * o.d);
    this.skin = new Array(o.w * o.d);
    this.seed = o.seed ?? 77;
  }
  /** Repeatable chance. */
  rnd(a = 0, b = 1) {
    this.seed = (this.seed * 16807) % 2147483647;
    return a + (this.seed / 2147483647) * (b - a);
  }

  // ---- Boxes

  box(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}): Box {
    const b: Box = { x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2, c, ...f };
    this.boxes.push(b);
    return b;
  }
  /** Decoration. */
  deco(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return this.box(w, h, d, c, x, y, z, { deco: true, ...f });
  }
  /** Leaves to walk into and hide in. */
  veil(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return this.box(w, h, d, c, x, y, z, { deco: true, veil: true, ...f });
  }
  /** Solid, but nobody is meant to be on top of it. */
  off(w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return this.box(w, h, d, c, x, y, z, { off: true, ...f });
  }
  /** A box by its corners. */
  span(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string, f: Flags = {}) {
    const b: Box = { x0, y0, z0, x1, y1, z1, c, ...f };
    this.boxes.push(b);
    return b;
  }
  /** Unseen, and only stops players. */
  barrier(w: number, h: number, d: number, x: number, y: number, z: number) {
    return this.off(w, h, d, '#fff', x, y, z, { hide: true, see: true });
  }
  /** A floor with its surface at y, with holes. */
  slab(r: Rect, y: number, c: string, holes: Rect[] = [], t = 0.2, flags: Flags = {}) {
    const panel = holes.length ? { x0: r[0], z0: r[1], x1: r[2], z1: r[3], y0: y - t, y1: y } : undefined;
    if (panel) this.panels.push(panel);
    for (const [x0, z0, x1, z1] of cut(r, holes)) this.span(x0, y - t, z0, x1, y, z1, c, { ...flags, panel });
  }
  /** A box `t` thick and `l` long running along an axis. */
  private bar(ax: Axis, l: number, h: number, t: number, c: string, x: number, y: number, z: number, f: Flags = {}) {
    return ax === 'x' ? this.box(l, h, t, c, x, y, z, f) : this.box(t, h, l, c, x, y, z, f);
  }

  // ---- The lie of the land

  /**
   * Shapes the land, from how high it is so far at each place. Those of a lower order go first. Only before anything
   * else is put down. `bounds`, in local coordinates, limits which columns are touched when cells outside are
   * unchanged.
   */
  form(order: number, at: (x: number, z: number, h: number) => number, bounds?: Rect) {
    if (this.lie) throw new Error('The land is shaped before anything stands on it');
    const { x, z, turn } = this.frame ?? { x: 0, z: 0, turn: 0 };
    let worldBounds: Rect | undefined;
    if (bounds) {
      const [a0, b0] = spin(bounds[0], bounds[1], turn);
      const [a1, b1] = spin(bounds[2], bounds[3], turn);
      worldBounds = [x + Math.min(a0, a1), z + Math.min(b0, b1), x + Math.max(a0, a1), z + Math.max(b0, b1)];
    }
    this.forms.push({ order, x, z, inv: (4 - turn) & 3, bounds: worldBounds, at });
  }
  /**
   * Makes the landforms into ground: in steps of half a metre, none of them too high to walk up, and level with the
   * country beyond along the fence.
   */
  private settle() {
    const { w, d, h } = this;
    const hw = w / 2;
    const hd = d / 2;
    const forms = this.forms.sort((a, b) => a.order - b.order);
    const lie = new Float64Array(w * d);
    this.forms = [];
    for (const f of forms) {
      const b = f.bounds;
      const i0 = b ? Math.max(0, Math.floor(b[0] + hw)) : 0;
      const i1 = b ? Math.min(w - 1, Math.ceil(b[2] + hw)) : w - 1;
      const k0 = b ? Math.max(0, Math.floor(b[1] + hd)) : 0;
      const k1 = b ? Math.min(d - 1, Math.ceil(b[3] + hd)) : d - 1;
      const fx = f.x;
      const fz = f.z;
      const inv = f.inv;
      const at = f.at;
      if (inv === 0) {
        for (let k = k0; k <= k1; k++) {
          const dz = k + 0.5 - hd - fz;
          const row = k * w;
          for (let i = i0; i <= i1; i++) lie[row + i] = at(i + 0.5 - hw - fx, dz, lie[row + i]);
        }
      } else if (inv === 1) {
        for (let k = k0; k <= k1; k++) {
          const dz = k + 0.5 - hd - fz;
          const row = k * w;
          for (let i = i0; i <= i1; i++) lie[row + i] = at(-dz, i + 0.5 - hw - fx, lie[row + i]);
        }
      } else if (inv === 2) {
        for (let k = k0; k <= k1; k++) {
          const dz = k + 0.5 - hd - fz;
          const row = k * w;
          for (let i = i0; i <= i1; i++) lie[row + i] = at(-(i + 0.5 - hw - fx), -dz, lie[row + i]);
        }
      } else {
        for (let k = k0; k <= k1; k++) {
          const dz = k + 0.5 - hd - fz;
          const row = k * w;
          for (let i = i0; i <= i1; i++) lie[row + i] = at(dz, -(i + 0.5 - hw - fx), lie[row + i]);
        }
      }
    }
    for (let k = 0; k < d; k++) {
      const ek = k < d - 1 - k ? k : d - 1 - k;
      const row = k * w;
      for (let i = 0; i < w; i++) {
        const ei = i < w - 1 - i ? i : w - 1 - i;
        const edge = ei < ek ? ei : ek;
        const y = lie[row + i];
        const cap = (edge - 2) * 0.4;
        lie[row + i] = Math.round(Math.max(0, y < cap ? y : cap) * 2);
      }
    }
    // Two sweeps bring every place down to within a step of its neighbours.
    for (let c = 0; c < w * d; c++) {
      if (c % w) lie[c] = Math.min(lie[c], lie[c - 1] + 1);
      if (c >= w) lie[c] = Math.min(lie[c], lie[c - w] + 1);
    }
    for (let c = w * d - 1; c >= 0; c--) {
      if (c % w < w - 1) lie[c] = Math.min(lie[c], lie[c + 1] + 1);
      if (c < w * d - w) lie[c] = Math.min(lie[c], lie[c + w] + 1);
    }
    for (let c = 0; c < w * d; c++) h[c] = this.top[c] = lie[c] /= 2;
    this.lie = lie;
  }

  // ---- Ground

  private cell(x: number, z: number, sample: 'cell' | 'point' = 'cell') {
    const f = this.frame;
    if (this.forms.length) this.settle();
    // By the middle of the column, which stays inside it however it is turned.
    if (f) {
      const mx = sample === 'point' ? x : Math.floor(x) + 0.5;
      const mz = sample === 'point' ? z : Math.floor(z) + 0.5;
      const t = f.turn;
      if (t === 0) {
        x = mx + f.x;
        z = mz + f.z;
      } else if (t === 1) {
        x = -mz + f.x;
        z = mx + f.z;
      } else if (t === 2) {
        x = -mx + f.x;
        z = -mz + f.z;
      } else {
        x = mz + f.x;
        z = -mx + f.z;
      }
    }
    const i = Math.floor(x + this.w / 2);
    const k = Math.floor(z + this.d / 2);
    return i < 0 || k < 0 || i >= this.w || k >= this.d ? -1 : k * this.w + i;
  }
  /** Height of the ground dug so far. */
  height(x: number, z: number) {
    const c = this.cell(x, z);
    return (c < 0 ? 0 : this.h[c]) - (this.frame?.y ?? 0);
  }
  /** What something stands on if nobody says. While placing, that is what the piece was put on. */
  private floor(x: number, z: number) {
    return this.frame ? 0 : this.height(x, z);
  }
  /** Height above any tunnel. Digging uses local cells. Loose details need the exact point after placement. */
  surface(x: number, z: number, sample: 'cell' | 'point' = 'cell') {
    const c = this.cell(x, z, sample);
    return (c < 0 ? 0 : this.top[c]) - this.ground0;
  }
  /** Reach the lowest surface under a ground prop, keeping its top where it was.
   * Sample in world space so a turned or off-centre footprint catches partial cells too. */
  footing(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, f: Flags = {}) {
    const b = this.off(w, h, d, c, x, y, z, f);
    if (this.forms.length) this.settle();
    const frame = this.frame;
    const turn = frame?.turn ?? 0;
    const [dx, dz] = spin(x, z, turn);
    const cx = dx + (frame?.x ?? 0) + this.w / 2;
    const cz = dz + (frame?.z ?? 0) + this.d / 2;
    const hw = (turn % 2 ? d : w) / 2;
    const hd = (turn % 2 ? w : d) / 2;
    // Leave props on decks alone. A tunnel roof is ground here, not the floor below it.
    if (
      cx < 0 ||
      cx >= this.w ||
      cz < 0 ||
      cz >= this.d ||
      y + this.ground0 > this.top[Math.floor(cz) * this.w + Math.floor(cx)] + 1e-6
    )
      return b;
    const x0 = Math.max(0, Math.floor(cx - hw + 1e-6));
    const x1 = Math.min(this.w, cx + hw - 1e-6);
    const z0 = Math.max(0, Math.floor(cz - hd + 1e-6));
    const z1 = Math.min(this.d, cz + hd - 1e-6);
    let low = b.y0;
    let ceiling = -Infinity;
    for (let j = z0; j < z1; j++) {
      for (let i = x0; i < x1; i++) {
        const cell = j * this.w + i;
        const roof = this.roofed[cell];
        low = Math.min(low, this.top[cell] - this.ground0);
        if (roof) ceiling = Math.max(ceiling, roof.top - CAP - this.ground0);
      }
    }
    b.y0 = Math.min(b.y0, Math.max(low, ceiling));
    return b;
  }
  /** Colours the surface from x0, z0 up to but not including x1, z1. */
  tint(x0: number, z0: number, x1: number, z1: number, c: string) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i >= 0) this.skin[i] = c;
      }
    }
  }
  /** Digs a floor under the ground, unless it is deeper already. */
  sink(x0: number, z0: number, x1: number, z1: number, h: number, c: string) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) this.lower(x, z, h, c);
    }
  }
  /**
   * Sets the height of every column from x0, z0 up to but not including x1, z1. The function gets each one's northwest
   * corner.
   */
  dig(x0: number, z0: number, x1: number, z1: number, h: number | ((x: number, z: number) => number), c?: string) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i < 0) continue;
        this.h[i] = this.top[i] = (typeof h === 'number' ? h : h(x, z)) + this.ground0;
        if (c) this.skin[i] = c;
      }
    }
  }
  /** What depths are measured from. */
  private get ground0() {
    return this.frame?.y ?? 0;
  }
  private lower(x: number, z: number, h: number, c: string) {
    h += this.ground0;
    const i = this.cell(x, z);
    if (i >= 0 && this.h[i] > h) {
      this.h[i] = h;
      this.dug[i] = c;
    }
  }
  /**
   * Covers columns with ground you can walk on, over something dug. The ground that was there, unless a height is
   * given. It hangs no higher than `under`, solid from there up: a cave's roof under a hill.
   */
  roof(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    top?: number,
    lining = this.o.lining ?? '#9c7647',
    under = -CAP,
  ) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i >= 0)
          this.roofed[i] = {
            top: top === undefined ? this.top[i] : top + this.ground0,
            lining,
            from: this.ground0 + under + CAP,
          };
      }
    }
  }
  /** Opens a roof back up. */
  unroof(x0: number, z0: number, x1: number, z1: number) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i >= 0) this.roofed[i] = undefined;
      }
    }
  }

  /**
   * A straight tunnel along an axis from a to b, with stepped ramps at its ends (2 m of run for each metre of depth).
   * Overlap tunnels and rooms freely: the deepest wins. Ramps count as open trench, so leave them room to walk in, and
   * keep anything crossing at least that far from them.
   */
  tunnel(
    ax: Axis,
    at: number,
    a: number,
    b: number,
    {
      w = 4,
      ends = [1, 1],
      gaps = [],
      c = C.dirt,
      depth = 3,
      beams = true,
      lamps = true,
      top,
      lining,
    }: TunnelOptions = {},
  ) {
    const n = (u: number) => Math.min(depth, ends[0] ? (u - a + 1) * 0.5 : depth, ends[1] ? (b - u) * 0.5 : depth);
    for (let u = a; u < b; u++) {
      const roofed = n(u) >= depth && !gaps.some(g => u >= g[0] && u < g[1]);
      for (let v = at - w / 2; v < at + w / 2; v++) {
        const [x, z] = ax === 'x' ? [u, v] : [v, u];
        // Where a ramp runs into something already roofed, the roof goes, or there would be no headroom.
        if (roofed && !(this.lie && this.surface(x, z) + depth < 2.3)) this.roof(x, z, x + 1, z + 1, top, lining);
        else if (n(u) < depth || gaps.length) this.unroof(x, z, x + 1, z + 1);
        this.lower(x, z, -n(u), c);
      }
    }
    const ramp = Math.ceil(depth * 2);
    for (const e of [0, 1]) {
      if (ends[e]) {
        const u = e ? b - ramp : a + ramp;
        for (const s of [-1, 1])
          this.bar(
            ax,
            0.5,
            0.6,
            0.4,
            C.wood,
            ax === 'x' ? u : at + s * (w / 2 + 0.2),
            0,
            ax === 'x' ? at + s * (w / 2 + 0.2) : u,
            { off: true },
          );
        this.bar(ax, 0.5, 0.5, w + 1.2, C.dark, ax === 'x' ? u : at, 0.6, ax === 'x' ? at : u, { off: true });
        // Beside the way down, out of everybody's headroom.
        const out: Side = ax === 'x' ? (e ? 'e' : 'w') : e ? 's' : 'n';
        const [i, j] = OUT[out];
        this.bracket(
          ax === 'x' ? u + i * 0.25 : at + w / 2 - 0.2,
          0.75,
          ax === 'x' ? at + w / 2 - 0.2 : u + j * 0.25,
          out,
        );
      }
    }
    const from = a + (ends[0] ? ramp : 0);
    const to = b - (ends[1] ? ramp : 0);
    for (let u = from + 1.5, i = 0; u <= to - 1; u += 4, i++)
      this.timbers.push({ ax, u, v: at, w, floor: -depth, lamp: lamps, beam: beams });
  }
  /** A tunnel along a line of points, turning corners. Ends as for tunnel. Points are on whole metres. */
  path(pts: [number, number][], o: TunnelOptions = {}) {
    const h = (o.w ?? 4) / 2;
    const ends = o.ends ?? [1, 1];
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1];
      const [x1, z1] = pts[i];
      const ax: Axis = z0 === z1 ? 'x' : 'z';
      const p = ax === 'x' ? x0 : z0;
      const q = ax === 'x' ? x1 : z1;
      const first = i === 1;
      const last = i === pts.length - 1;
      const up = q > p;
      const a = first ? p : p - (up ? h : -h);
      const b = last ? q : q + (up ? h : -h);
      const e0 = first ? ends[0] : 0;
      const e1 = last ? ends[1] : 0;
      this.tunnel(ax, ax === 'x' ? z0 : x0, Math.min(a, b), Math.max(a, b), { ...o, ends: up ? [e0, e1] : [e1, e0] });
    }
  }
  /** A roofed room dug underground. */
  room(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    {
      depth = 3,
      c = C.dirt,
      top,
      lining,
      lamp = true,
    }: DigOptions & { top?: number; lining?: string; lamp?: boolean } = {},
  ) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) this.lower(x, z, -depth, c);
    }
    this.roof(x0, z0, x1, z1, top, lining);
    if (lamp)
      this.lamp(
        (x0 + x1) / 2,
        (top ?? Math.min(0, this.surface((x0 + x1) / 2, (z0 + z1) / 2))) - CAP - 0.2,
        (z0 + z1) / 2,
      );
  }
  water(x0: number, z0: number, x1: number, z1: number, y: number, flow?: Water['flow']) {
    const q: Water = { x0, z0, x1, z1, y };
    if (flow) q.flow = [...spin(flow[0], flow[1], this.frame?.turn ?? 0), flow[2]];
    this.waters.push(q);
  }
  /** A room of air under deep water, up to its ceiling. */
  air(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    this.airs.push({ x0, y0, z0, x1, y1, z1 });
  }
  /** Something a game of its own puts here. See world.ts Mark. */
  mark(
    kind: string,
    x: number,
    y: number,
    z: number,
    more: { yaw?: number; to?: Mark['to']; is?: string; n?: number } = {},
  ) {
    this.marks.push({ kind, x, y, z, yaw: 0, ...more });
  }

  // ---- Getting about

  /**
   * n solid steps climbing towards dir. x, z is the middle of the lowest. Step up to n * rise. Keep rise at most 0.55.
   */
  stairs(x: number, y: number, z: number, w: number, n: number, dir: Side, c = C.wood, rise = RISE, run = RUN) {
    const [i, j] = OUT[dir];
    for (let k = 0; k < n; k++) this.bar(i ? 'x' : 'z', run, rise * (k + 1), w, c, x + i * k * run, y, z + j * k * run);
  }
  /**
   * Rungs at x, z from y0 up to a floor at y1, standing out to a side of the thing they climb. Set x, z at the edge of
   * the upper floor, which must begin right behind. Anything in front of them up to y1 + 1.8 must be clear, and any
   * railing must have a gap at least 1.2 wide.
   */
  ladder(x: number, z: number, y0: number, y1: number, out: Side, c = C.cream) {
    const [i, j] = OUT[out];
    const ax: Axis = i ? 'z' : 'x';
    const t = 0.1;
    const px = x + i * t;
    const pz = z + j * t;
    this.bar(ax, 1, y1 - y0, t, C.dark, x + (i * t) / 2, y0, z + (j * t) / 2);
    for (let y = y0 + 0.4; y < y1; y += 0.5)
      this.bar(ax, 1, 0.1, 0.08, c, px + i * 0.04, y, pz + j * 0.04, { deco: true });
    const dw = i ? 0.15 : 0.5;
    const dd = j ? 0.15 : 0.5;
    const cx = px + i * 0.15;
    const cz = pz + j * 0.15;
    this.ladders.push({ x0: cx - dw, y0, z0: cz - dd, x1: cx + dw, y1, z1: cz + dd, nx: i, nz: j });
  }
  /**
   * An elevator shaft from x0, z0 to x1, z1, stopping at those floors, lowest first. Build the shaft round it and leave
   * it empty.
   */
  lift(x0: number, z0: number, x1: number, z1: number, stops: number[]) {
    this.lifts.push({ x0, z0, x1, z1, stops: [...stops].sort((a, b) => a - b) });
  }
  /** A railing along an axis. Gaps are middle and width, from the railing's own middle. */
  rail(
    ax: Axis,
    x: number,
    y: number,
    z: number,
    l: number,
    gaps: [at: number, w: number][] = [],
    h = 0.7,
    c: string = C.dark,
    t = 0.16,
  ) {
    let a = -l / 2;
    for (const [at, w] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[l, l]])) {
      const b = Math.min(l / 2, at - w / 2);
      if (b - a > 0.02)
        this.bar(ax, b - a, h, t, c, ax === 'x' ? x + (a + b) / 2 : x, y, ax === 'x' ? z : z + (a + b) / 2, {
          off: true,
        });
      a = Math.max(a, at + w / 2);
    }
  }
  /** A railing round a rectangle. Gaps name a side, the middle along it, and a width. */
  railing(
    [x0, z0, x1, z1]: Rect,
    y: number,
    gaps: [side: Side, at: number, w: number][] = [],
    h = 0.7,
    c: string = C.dark,
    t = 0.16,
  ) {
    const of = (s: Side): [number, number][] => gaps.filter(g => g[0] === s).map(g => [g[1], g[2]]);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    this.rail('x', cx, y, z0 + t / 2, x1 - x0, of('n'), h, c, t);
    this.rail('x', cx, y, z1 - t / 2, x1 - x0, of('s'), h, c, t);
    this.rail('z', x0 + t / 2, y, cz, z1 - z0 - t * 2, of('w'), h, c, t);
    this.rail('z', x1 - t / 2, y, cz, z1 - z0 - t * 2, of('e'), h, c, t);
  }
  /** Flat planks with a railing on both sides. `y` is the surface. */
  bridge(ax: Axis, x: number, y: number, z: number, l: number, w = 2.4, c = C.wood) {
    this.bar(ax, l, 0.3, w, c, x, y - 0.3, z);
    for (const s of [-1, 1])
      this.bar(
        ax,
        l,
        0.7,
        0.16,
        C.dark,
        ax === 'x' ? x : x + s * (w / 2 - 0.08),
        y,
        ax === 'x' ? z + s * (w / 2 - 0.08) : z,
        { off: true },
      );
  }
  /** Sagging planks from u = a to b along an axis, at v across it. `y` is the surface at both ends. */
  rope(ax: Axis, v: number, a: number, b: number, y: number, sag = 0.5, w = 1.4) {
    this.planks(ax, v, a, b, y, sag, w);
  }
  private planks(ax: Axis, v: number, a: number, b: number, y: number, sag: number, w: number) {
    const n = Math.ceil((b - a) / 0.8);
    const p = (b - a) / n;
    const at = (t: number) => y - sag * Math.sin(t * Math.PI);
    const put = (u: number, across: number, l: number, h: number, t: number, c: string, yy: number, f: Flags) =>
      this.bar(ax, l, h, t, c, ax === 'x' ? u : v + across, yy, ax === 'x' ? v + across : u, f);
    for (let i = 0; i < n; i++) {
      const u = a + (i + 0.5) * p;
      const h = at((i + 0.5) / n);
      put(u, 0, p - 0.16, 0.15, w, C.wood, h - 0.15, {});
      // Unseen filling, so feet don't catch in the gaps.
      put(u, 0, p, 0.12, w, C.wood, h - 0.14, { hide: true, see: true });
      // Join at the ends of each span, not the centres of the stepped planks.
      const left = at(i / n);
      const right = at((i + 1) / n);
      const rise = right - left;
      const l = Math.hypot(p, rise) + 0.02;
      const angle = Math.atan2(rise, p);
      const slope = ax === 'x' ? { rz: angle } : { rx: -angle };
      for (const s of [-1, 1]) {
        const edge = (s * w) / 2;
        const mid = (left + right) / 2;
        put(u, edge, l, 0.08, 0.08, C.cream, mid + 0.75, { deco: true, ...slope });
        put(u, edge, 0.07, mid - h + 0.87, 0.07, C.cream, h - 0.08, { deco: true });
        put(u, edge - s * 0.08, l, 0.09, 0.09, C.dark, mid - 0.18, { deco: true, ...slope });
      }
    }
    for (const end of [a, b]) {
      for (const s of [-1, 1]) {
        put(end, (s * w) / 2, 0.2, 1.22, 0.2, C.dark, y - 0.25, { deco: true });
        put(end, (s * w) / 2, 0.23, 0.13, 0.23, C.cream, y + 0.72, { deco: true });
      }
    }
  }

  // ---- Buildings

  /** A wall along an axis with openings, which get a lintel and a sill. */
  wall(
    ax: Axis,
    x: number,
    z: number,
    l: number,
    h: number,
    ops: Opening[] = [],
    c = C.cream,
    y = 0,
    t = 0.4,
    trim: string = C.cream,
  ) {
    const dx = (ax === 'x' ? l : t) / 2;
    const dz = (ax === 'x' ? t : l) / 2;
    const panel = ops.length ? { x0: x - dx, z0: z - dz, x1: x + dx, z1: z + dz, y0: y, y1: y + h } : undefined;
    if (panel) this.panels.push(panel);
    const p = (a: number, b: number, y0: number, y1: number) => {
      if (b - a >= 0.02 && y1 - y0 >= 0.02)
        this.bar(ax, b - a, y1 - y0, t, c, ax === 'x' ? x + (a + b) / 2 : x, y + y0, ax === 'x' ? z : z + (a + b) / 2, {
          off: true,
          panel,
        });
    };
    let a = -l / 2;
    for (const [at, w, y0, y1] of [...ops].sort((q, r) => q[0] - r[0])) {
      p(a, at - w / 2, 0, h);
      p(at - w / 2, at + w / 2, 0, y0);
      p(at - w / 2, at + w / 2, y1, h);
      a = at + w / 2;
      const f = (yy: number) =>
        this.bar(ax, w + 0.3, 0.16, t + 0.14, trim, ax === 'x' ? x + at : x, y + yy, ax === 'x' ? z : z + at, {
          deco: true,
        });
      if (y1 < h) f(y1 - 0.01);
      if (y0) f(y0 - 0.15);
      // Return the trim around the reveal, keeping the opening its full width.
      for (const sign of [-1, 1]) {
        const u = at + sign * (w / 2 + 0.055);
        if (Math.abs(u) + 0.055 > l / 2 || ops.some(o => Math.abs(u - o[0]) < o[1] / 2 + 0.054)) continue;
        this.bar(ax, 0.11, y1 - y0, t + 0.08, trim, ax === 'x' ? x + u : x, y + y0, ax === 'x' ? z : z + u, {
          deco: true,
        });
      }
    }
    p(a, l / 2, 0, h);
  }
  /**
   * A building to walk into. Storeys above, and flat roofs, have stairs up through a hole in the floor. Returns the
   * height of its top.
   */
  house(x: number, z: number, w: number, d: number, o: HouseOptions = {}): number {
    const { y: base = 0, fl = 1, c = C.cream, r = 'gable', rc = C.red, inner = true, floor = C.wood, gaps = [] } = o;
    const ops: Record<Side, Opening[]> = {
      n: o.n ?? [door()],
      s: o.s ?? [door()],
      e: o.e ?? [win()],
      w: o.w ?? [win()],
    };
    const at = (f: number, s: Side) => (f ? (o.up?.[s] ?? ops[s].map(q => win(q[0]))) : ops[s]);
    const x0 = x - w / 2 + 0.4;
    const x1 = x + w / 2 - 0.4;
    const z0 = z - d / 2 + 0.4;
    const z1 = z + d / 2 - 0.4;
    this.deco(w - 0.8, 0.04, d - 0.8, C.floor, x, base, z);
    let was: Side | undefined;
    for (let f = 0; f < fl; f++) {
      const y = base + f * FLOOR;
      const last = f === fl - 1;
      const h = last && r === 'flat' ? FLOOR - 0.3 : FLOOR;
      this.wall('x', x, z - d / 2 + 0.2, w, h, at(f, 'n'), c, y);
      this.wall('x', x, z + d / 2 - 0.2, w, h, at(f, 's'), c, y);
      this.wall('z', x - w / 2 + 0.2, z, d - 0.8, h, at(f, 'w'), c, y);
      this.wall('z', x + w / 2 - 0.2, z, d - 0.8, h, at(f, 'e'), c, y);
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) this.deco(0.5, h, 0.5, C.dark, x + i * (w / 2 - 0.2), y, z + j * (d / 2 - 0.2));
      }
      // A lantern by the first door of each side, where there is wall for one and no window.
      for (const s of ['n', 's', 'e', 'w'] as const) {
        const q = at(f, s).find(o => o[2] === 0);
        const l = s === 'n' || s === 's' ? w : d;
        const spot =
          q &&
          [1, -1]
            .map(i => q[0] + i * (q[1] / 2 + 0.4))
            .find(
              u => Math.abs(u) < l / 2 - 0.3 && !at(f, s).some(o => o !== q && Math.abs(u - o[0]) < o[1] / 2 + 0.15),
            );
        if (spot === undefined) continue;
        const [i, j] = OUT[s];
        this.bracket(x + (i ? (i * w) / 2 : spot), y + 2, z + (j ? (j * d) / 2 : spot), s);
      }
      const up = !last || (r === 'flat' && !o.noHatch);
      const holes: Rect[] = [];
      if (up) {
        const room = (s: Side) =>
          (s === 'e' || s === 'w' ? z1 - z0 : x1 - x0) >= STAIR_L + 1.6 && !at(f, s).some(q => q[2] < 0.6);
        // Never the side the last flight came up on, whose hole is there.
        const pick: Side | undefined =
          (!f && o.stair) ||
          ((was ? [FACING[was], 'w', 'e', 'n', 's'] : ['w', 'e', 'n', 's']).find(s => s !== was && room(s as Side)) as
            | Side
            | undefined);
        if (!pick || !room(pick))
          throw new Error(
            `No wall for stairs in the house at ${x}, ${z}: it must be at least ${STAIR_L + 2.4} long, with no door`,
          );
        was = pick;
        holes.push(this.flight(pick, [x0, z0, x1, z1], y));
      }
      if (f === 0 && inner && Math.min(w, d) > 5)
        this.crate(x + (was === 'e' ? -1 : 1) * (w / 2 - 1.1), z + (was === 'n' ? 1 : -1) * (d / 2 - 1.1), 1.1, base);
      if (!last) this.slab([x0, z0, x1, z1], y + FLOOR, floor, holes, 0.2);
      else if (r === 'flat') {
        this.slab([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + FLOOR, o.deck ?? floor, holes, 0.3);
        this.railing([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + FLOOR, gaps, o.parapet ?? 0.8, c, 0.3);
      }
    }
    const y = base + fl * FLOOR;
    if (r === 'gable') {
      const alongX = w > d;
      const span = Math.min(w, d) + 1;
      // A wooden fascia under the overhang, with exposed joists inside.
      for (const s of [-1, 1]) {
        this.deco(w + 0.64, 0.16, 0.34, C.trunk, x, y - 0.14, z + s * (d / 2 + 0.15));
        this.deco(0.34, 0.16, d - 0.04, C.trunk, x + s * (w / 2 + 0.15), y - 0.14, z);
        this.deco(0.19, 0.18, d - 0.8, C.dark, x + (s * w) / 4, y - 0.2, z);
        // Face the gable ends in the wall colour, leaving one step of tile around the edge.
        const end = s * (Math.max(w, d) / 2 + 0.4);
        const panel = (length: number, bottom: number, height: number, depth: number, colour: string) =>
          this.bar(
            alongX ? 'z' : 'x',
            length,
            height,
            depth,
            colour,
            alongX ? x + end : x,
            y + bottom,
            alongX ? z : z + end,
            { deco: true },
          );
        for (let i = 0; i < 4; i++) panel((span * (4 - i)) / 5, i * 0.5, 0.5, 0.08, c);
        panel(span * 0.8, 0, 0.14, 0.14, C.trunk);
        panel(1, 0.52, 0.84, 0.16, C.trunk);
        for (const bottom of [0.64, 0.88, 1.12]) panel(0.78, bottom, 0.12, 0.22, C.wood);
      }
      this.bar(alongX ? 'x' : 'z', Math.max(w, d) + 0.94, 0.22, 0.46, rc, x, y + 2.5, z, { deco: true });
      for (let i = 0; i < 5; i++) {
        const k = 1 - i * 0.2;
        const width = alongX ? w + 0.8 : (w + 1) * k;
        const depth = alongX ? (d + 1) * k : d + 0.8;
        this.off(width, 0.55, depth, rc, x, y + i * 0.5, z);
      }
    }
    return y;
  }
  /** Stairs up one storey along a wall inside a room. Returns the hole to leave in the floor above. */
  flight(s: Side, [x0, z0, x1, z1]: Rect, y: number, c: string = C.floor): Rect {
    const along = s === 'e' || s === 'w';
    const m = along ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const v =
      s === 'w' ? x0 + STAIR_W / 2 : s === 'e' ? x1 - STAIR_W / 2 : s === 'n' ? z0 + STAIR_W / 2 : z1 - STAIR_W / 2;
    if (along) this.stairs(v, y, m + STAIR_L / 2 - RUN / 2, STAIR_W, 5, 'n', c);
    else this.stairs(m - STAIR_L / 2 + RUN / 2, y, v, STAIR_W, 5, 'e', c);
    const a = STAIR_W / 2;
    const b = STAIR_L / 2;
    return along ? [v - a, m - b, v + a, m + b] : [m - b, v - a, m + b, v + a];
  }
  /**
   * A lookout with a ladder on one side. Its floor is at y + h + 0.3. Gaps are in its railing, besides the ladder's.
   */
  tower(x: number, z: number, h = 4, rc: string = C.red, side: Side = 's', y = 0, gaps: [Side, number, number][] = []) {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) this.off(0.3, h + 2.4, 0.3, C.dark, x + i * 1.66, y, z + j * 1.66);
    }
    this.box(3.6, 0.3, 3.6, C.wood, x, y + h, z);
    this.railing([x - 1.8, z - 1.8, x + 1.8, z + 1.8], y + h + 0.3, [[side, 0, 1.4], ...gaps], 0.7, C.wood);
    this.off(4.2, 0.4, 4.2, rc, x, y + h + 2.4, z);
    this.off(2.6, 0.4, 2.6, rc, x, y + h + 2.8, z);
    // Hang over the back rail, clear of the ladder and the head of anyone on the deck.
    const [i, j] = OUT[side];
    this.hang(x - i * 1.65, y + h + 2.4, z - j * 1.65, 0.5);
    this.ladder(x + i * 1.8, z + j * 1.8, y, y + h + 0.3, side);
  }
  /** A platform round a tree with a ladder, its floor at y + 4.3. */
  treehouse(x: number, z: number, side: Side = 's', gaps: [Side, number, number][] = [], y = 0) {
    this.off(1.4, 8, 1.4, C.trunk, x, y, z);
    for (const [a, b, c, d] of cut([x - 2.5, z - 2.5, x + 2.5, z + 2.5], [[x - 0.7, z - 0.7, x + 0.7, z + 0.7]]))
      this.span(a, y + 4, b, c, y + 4.3, d, C.wood);
    this.railing([x - 2.5, z - 2.5, x + 2.5, z + 2.5], y + 4.3, [[side, 0, 1.4], ...gaps], 0.8, C.dark);
    this.off(6.4, 2.2, 6.4, C.leaf, x, y + 7.2, z);
    this.off(4.4, 1.8, 4.4, C.leaf2, x, y + 9.4, z);
    this.off(2.2, 1.2, 2.2, C.leaf3, x, y + 11.2, z);
    const [i, j] = OUT[side];
    this.hang(x - i * 1.8, y + 4, z - j * 1.8, 0.7);
    this.bracket(x + i * 0.7, y + 6.2, z + j * 0.7, side);
    this.ladder(x + i * 2.5, z + j * 2.5, y, y + 4.3, side);
  }
  /** Teeth along the top of a wall. */
  merlons(
    ax: Axis,
    x: number,
    z: number,
    l: number,
    y: number,
    c: string = C.stone,
    gap: [number, number][] = [],
    t = 0.4,
    w = 1,
    every = 1.8,
    h = 0.9,
  ) {
    this.teeth(ax, x, z, l, y, c, gap, t, w, every, h);
  }
  private teeth(
    ax: Axis,
    x: number,
    z: number,
    l: number,
    y: number,
    c: string,
    gap: [number, number][],
    t: number,
    w: number,
    every: number,
    h: number,
  ) {
    for (let i = -l / 2 + w / 2; i <= l / 2 - w / 2 + 0.01; i += every) {
      if (!gap.some(g => i + w / 2 > g[0] - g[1] / 2 && i - w / 2 < g[0] + g[1] / 2))
        this.bar(ax, w, h, t, c, ax === 'x' ? x + i : x, y, ax === 'x' ? z : z + i, { off: true });
    }
  }

  // ---- Props

  tree(x: number, z: number, k = 1, y = this.floor(x, z)) {
    this.footing(0.7 * k, 2.4 * k, 0.7 * k, C.trunk, x, y, z);
    this.off(3 * k, 1.6 * k, 3 * k, C.leaf, x, y + 2 * k, z, { breeze: 0.16 });
    this.off(2.1 * k, 1.3 * k, 2.1 * k, C.leaf2, x, y + 3.5 * k, z, { breeze: 0.48 });
    this.off(k, 0.8 * k, k, C.leaf3, x, y + 4.8 * k, z, { breeze: 1, emit: 'leaves' });
  }
  crate(x: number, z: number, s = 1.4, y = this.floor(x, z)) {
    this.off(s, s, s, C.wood, x, y, z);
    for (const a of [0, s - 0.17]) this.deco(s + 0.1, 0.16, s + 0.1, C.dark, x, y + a, z);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        this.deco(0.16, s - 0.01, 0.16, C.dark, x + i * (s / 2 - 0.04), y, z + j * (s / 2 - 0.04));
    }
    for (const i of [-1, 1]) this.deco(0.22, 0.22, 0.08, '#515665', x, y + s - 0.25, z + i * (s / 2 + 0.03));
  }
  cover(x: number, z: number, w: number, d: number, c: string = C.blue, h = 1.3, y = this.floor(x, z)) {
    this.off(w, h, d, c, x, y, z);
    this.deco(w + 0.12, 0.14, d + 0.12, C.cream, x, y + h - 0.02, z);
  }
  bush(x: number, z: number, k = 1, y = this.floor(x, z)) {
    this.footing(1.8 * k, 1.1 * k, 1.4 * k, C.leaf, x, y, z, { breeze: 0.06 });
    this.off(1.2 * k, 0.5 * k, k, C.leaf2, x, y + 1.1 * k, z, { breeze: 0.24 });
  }
  /** Layered rock. Its flat top counts as somewhere to walk unless `off`. Returns the height of the top. */
  rock(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    cs: string[] = ['#d98c5a', '#c97a4b', '#e6a36e'],
    f: Flags = {},
    y = 0,
  ) {
    for (let i = 0, a = 0; a < h; i++, a += 2) {
      const t = Math.min(2, h - a);
      this.box(w - i * 0.5, t, d - i * 0.5, cs[i % cs.length], x, y + a, z, {
        ...f,
        ...(a + t < h ? { off: true } : {}),
      });
    }
    return y + h;
  }
  /** A pipe to run through, open at both ends. */
  pipe(x: number, z: number, l: number, ax: Axis = 'x', c: string = C.steel, y = this.floor(x, z)) {
    const t = 0.3;
    const w = 2.6;
    const h = 2.4;
    this.bar(ax, l, t, w + t, c, x, y + h, z, { off: true });
    for (const s of [-1, 1]) {
      this.bar(ax, l, h, t, c, ax === 'x' ? x : x + (s * w) / 2, y, ax === 'x' ? z + (s * w) / 2 : z, { off: true });
      this.bar(
        ax,
        0.5,
        0.52,
        w + 0.7,
        C.yellow,
        ax === 'x' ? x + (s * l) / 2 : x,
        y + h - 0.02,
        ax === 'x' ? z : z + (s * l) / 2,
        { off: true },
      );
    }
  }
  /** A market stall: a counter with an awning, its back posts to the north. */
  stall(x: number, z: number, c: string = C.red, y = this.floor(x, z)) {
    this.off(3, 1.1, 1.2, C.wood, x, y, z);
    for (const i of [-1, 1]) this.off(0.2, 2.6, 0.2, C.dark, x + i * 1.42, y, z - 0.6);
    this.off(3.4, 0.2, 2, c, x, y + 2.6, z);
    this.hang(x, y + 2.6, z + 0.2, 0.4);
    for (const i of [-1, 1]) this.deco(0.7, 0.22, 2.02, C.cream, x + i * 0.8, y + 2.59, z);
    // A scalloped edge follows the stripes, with a darker wooden lip on the counter.
    for (const i of [-2, -1, 0, 1, 2]) {
      const width = i === 0 ? 0.9 : Math.abs(i) === 1 ? 0.7 : 0.55;
      const u = x + (Math.abs(i) === 2 ? Math.sign(i) * 1.425 : i * 0.8);
      const cloth = i % 2 ? C.cream : c;
      this.deco(width, 0.18, 0.1, cloth, u, y + 2.43, z + 0.97);
      this.deco(width - 0.12, 0.08, 0.1, cloth, u, y + 2.35, z + 0.97);
    }
    this.deco(3.12, 0.12, 1.3, C.trunk, x, y + 0.98, z);
  }
  /** A heap of five logs. */
  logs(x: number, z: number, y = this.floor(x, z)) {
    for (const [i, j] of [
      [-1, 0],
      [0, 0],
      [1, 0],
      [-0.5, 1],
      [0.5, 1],
    ])
      this.off(5, 0.8, 0.8, j ? '#a97048' : C.trunk, x, y + j * 0.8, z + i * 0.85);
  }
  cart(x: number, z: number, y = this.floor(x, z)) {
    this.off(2, 1.4, 1.5, '#6d7280', x, y, z);
    this.off(1.6, 0.2, 1.1, '#c97a4b', x, y + 1.4, z);
    this.deco(2.1, 0.14, 1.6, C.yellow, x, y + 1.3, z);
  }
  cactus(x: number, z: number, y = this.floor(x, z)) {
    this.off(0.7, 3, 0.7, C.leaf, x, y, z);
    this.off(1.6, 0.5, 0.5, C.leaf, x + 0.5, y + 1.3, z);
    this.off(0.5, 1.2, 0.48, C.leaf2, x + 1.1, y + 1.6, z);
  }
  /** Only the decorations drawn inside this group follow its pivot. */
  moving(axle: Mechanism, draw: () => void) {
    const start = this.boxes.length;
    this.axles.push(axle);
    draw();
    for (let i = start; i < this.boxes.length; i++) {
      if (!this.boxes[i].deco) throw new Error('Moving scenery must be decoration');
      this.boxes[i].axle = axle;
    }
  }
  /** Decoration: a mill wheel against an east or west wall. y is the middle. */
  wheel(
    x: number,
    y: number,
    z: number,
    r = 2.2,
    n = 8,
    paint = { paddle: C.wood, rim: C.trunk, spoke: C.dark, hub: C.dark },
  ) {
    this.moving({ kind: 'wheel', x, y, z, yaw: 0, r }, () => {
      // Each paddle bridges two timber rims. The long edges of the rims meet at the next spoke.
      const rim = r * 0.88;
      const length = 2 * rim * Math.tan(Math.PI / n);
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n;
        const dy = Math.sin(a);
        const dz = Math.cos(a);
        this.deco(1, 0.15, r * 0.27, paint.paddle, x, y + dy * r - 0.075, z + dz * r, { rx: -a });
        for (const side of [-1, 1]) {
          const u = x + side * 0.45;
          this.deco(0.16, length + 0.04, 0.2, paint.rim, u, y + dy * rim - length / 2 - 0.02, z + dz * rim, { rx: -a });
          this.deco(0.13, 0.14, rim, paint.spoke, u, y + (dy * rim) / 2 - 0.07, z + (dz * rim) / 2, { rx: -a });
        }
      }
      this.deco(1.18, 0.5, 0.5, paint.hub, x, y - 0.25, z);
    });
  }
  lamp(x: number, y: number, z: number, i = 9) {
    this.deco(0.4, 0.2, 0.4, '#fff0b0', x, y, z, { glow: true });
    this.lamps.push({ x, y: y - 0.3, z, i });
  }
  /** A lantern hanging in the air, its light in the middle. It hangs there by day too, but gives no light. */
  lantern(x: number, y: number, z: number, i = 5) {
    this.deco(0.22, 0.28, 0.22, '#ffd98a', x, y - 0.14, z, { glow: true });
    this.deco(0.32, 0.08, 0.32, C.ink, x, y + 0.14, z);
    this.deco(0.32, 0.06, 0.32, C.ink, x, y - 0.2, z);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) this.deco(0.04, 0.28, 0.04, C.ink, x + a * 0.12, y - 0.14, z + b * 0.12);
    }
    this.lamps.push({ x, y, z, i, night: true });
  }
  /**
   * A lantern on a bracket, out from a wall that faces a side. x, z is on the wall, and y the middle of the lantern.
   */
  bracket(x: number, y: number, z: number, out: Side) {
    const [i, j] = OUT[out];
    const ax: Axis = i ? 'x' : 'z';
    this.bar(ax, 0.5, 0.07, 0.07, C.ink, x + i * 0.25, y + 0.32, z + j * 0.25, { deco: true });
    this.deco(0.05, 0.12, 0.05, C.ink, x + i * 0.42, y + 0.22, z + j * 0.42);
    this.lantern(x + i * 0.42, y, z + j * 0.42);
  }
  /** A lantern hung from something above, whose underside is at `top`. */
  hang(x: number, top: number, z: number, drop = 0.5) {
    this.deco(0.05, drop - 0.2, 0.05, C.ink, x, top - drop + 0.2, z);
    this.lantern(x, top - drop, z);
  }
  /** A lantern on a post, hanging out to a side. */
  post(x: number, z: number, out: Side = 's', y = this.floor(x, z)) {
    this.footing(0.18, 2.75, 0.18, C.dark, x, y, z);
    const [i, j] = OUT[out];
    this.bracket(x + i * 0.09, y + 2.3, z + j * 0.09, out);
  }
  flag(x: number, y: number, z: number, c: string = C.red) {
    this.flags.push({ x, y, z, c });
  }
  /** The hill, with its yellow outline and flag. Its flag moves with `fx, fz`, from its middle. */
  zone(x: number, y: number, z: number, w: number, d: number, { h = 2.5, fx = 0, fz = 0 } = {}) {
    this.hill = { x, y, z, w, d, h };
    this.boxes.push(...outline(this.hill));
    this.flags.push({ x: x + fx, y, z: z + fz, c: C.cream, hill: true });
  }
  /** Side 0 red, 1 blue. Faces the middle of the map unless told otherwise. */
  spawn(side: 0 | 1, x: number, z: number, yaw = yawTo(x, z, 0, 0), y = this.floor(x, z)) {
    this.spawns.push({ x, y, z, yaw, side });
  }
  /** Where a side's flag stands: a plate to walk over. */
  stand(side: 0 | 1, x: number, z: number, y = this.floor(x, z)) {
    this.stands.push({ x, y, z, side });
    this.deco(1.8, 0.05, 1.8, side ? C.blue : C.red, x, y, z);
    this.deco(1.4, 0.07, 1.4, C.stone, x, y, z);
  }
  /**
   * Where everyone comes in without teams, and the way they look. Best out of sight of each other, and clear of the
   * bases and the hill.
   */
  scatter(l: [x: number, z: number, front: Side][]) {
    for (const [x, z, front] of l) this.scattered.push({ x, y: this.floor(x, z), z, yaw: yawOf(front) });
  }

  /**
   * A side's spawn building, with eight places to come in. It is long across the way it faces, with two doors there and
   * one at each end. Needs level ground.
   * Each pair of columns starts behind an open door so holding forward takes everyone outside.
   */
  base(side: 0 | 1, x: number, z: number, front: Side) {
    const c = side ? C.blue : C.red;
    const across = front === 'n' || front === 's';
    const [w, d] = across ? [BASE_L, BASE_W] : [BASE_W, BASE_L];
    const ops: Partial<Record<Side, Opening[]>> = {};
    const face = [door(-BASE_DOOR[0], BASE_DOOR[1]), door(BASE_DOOR[0], BASE_DOOR[1])];
    for (const s of ['n', 's', 'e', 'w'] as const)
      ops[s] = s === front ? face : s === FACING[front] ? [win(-2.4), win(2.4)] : [door()];
    this.house(x, z, w, d, { ...ops, c: side ? '#a9d2e8' : '#f0b8a0', rc: c, inner: false });
    this.deco(w - 0.8, 0.05, d - 0.8, C.cream, x, 2.96, z);
    for (const i of [-1, 1]) this.lamp(x + (across ? (i * w) / 4 : 0), 2.6, z + (across ? 0 : (i * d) / 4), 6);
    const [i, j] = OUT[front];
    // The team's sign over the front, kept between the wide doors' lintels.
    const sign = 0.44;
    this.deco(across ? sign : 0.06, 0.5, across ? 0.06 : sign, c, x + i * (w / 2 + 0.03), 2.4, z + j * (d / 2 + 0.03));
    this.bases.push({
      side,
      x0: x - w / 2 + 0.2,
      z0: z - d / 2 + 0.2,
      x1: x + w / 2 - 0.2,
      z1: z + d / 2 - 0.2,
      y0: 0,
      y1: FLOOR,
    });
    for (const a of [-3.1, -1.05, 1.05, 3.1]) {
      for (const b of [-1.05, 1.05]) this.spawn(side, x + (across ? a : b), z + (across ? b : a), yawOf(front));
    }
  }

  // ---- Finishing

  /**
   * Builds round 0, 0 and puts it down turned clockwise, as seen from above, by quarters. Ground is dug that far below
   * `y`. Keep x and z to whole metres for anything that digs.
   */
  placed(x: number, y: number, z: number, turn: number, f: () => void) {
    if (this.frame) throw new Error('Already placing something');
    const bFrom = this.boxes.length;
    const ladFrom = this.ladders.length;
    const wFrom = this.waters.length;
    const baFrom = this.bases.length;
    const lfFrom = this.lifts.length;
    const lmFrom = this.lamps.length;
    const flFrom = this.flags.length;
    const spFrom = this.spawns.length;
    const scFrom = this.scattered.length;
    const stFrom = this.stands.length;
    const axFrom = this.axles.length;
    const aiFrom = this.airs.length;
    const maFrom = this.marks.length;
    const timbers = this.timbers.length;
    const panels = this.panels.length;
    const hill = this.hill;
    const q = ((turn % 4) + 4) % 4;
    this.frame = { x, y, z, turn: q };
    try {
      f();
    } finally {
      this.frame = null;
    }
    const moveSpans = (l: Span[], from: number) => {
      for (let i = from; i < l.length; i++) {
        const b = l[i];
        let p0: number, p1: number, r0: number, r1: number;
        if (q === 0) {
          p0 = b.x0;
          p1 = b.z0;
          r0 = b.x1;
          r1 = b.z1;
        } else if (q === 1) {
          p0 = -b.z0;
          p1 = b.x0;
          r0 = -b.z1;
          r1 = b.x1;
        } else if (q === 2) {
          p0 = -b.x0;
          p1 = -b.z0;
          r0 = -b.x1;
          r1 = -b.z1;
        } else {
          p0 = b.z0;
          p1 = -b.x0;
          r0 = b.z1;
          r1 = -b.x1;
        }
        b.x0 = x + (p0 < r0 ? p0 : r0);
        b.x1 = x + (p0 > r0 ? p0 : r0);
        b.z0 = z + (p1 < r1 ? p1 : r1);
        b.z1 = z + (p1 > r1 ? p1 : r1);
        if ('stops' in b) (b as unknown as Lift).stops = (b as unknown as Lift).stops.map(s => s + y);
        else if (b.y !== undefined) {
          b.y += y;
        } else {
          b.y0! += y;
          b.y1! += y;
        }
        if (b.nx !== undefined) {
          const nx = b.nx;
          const nz = b.nz!;
          if (q === 1) {
            b.nx = -nz;
            b.nz = nx;
          } else if (q === 2) {
            b.nx = -nx;
            b.nz = -nz;
          } else if (q === 3) {
            b.nx = nz;
            b.nz = -nx;
          }
        }
        turnAxes(b, q);
      }
    };
    moveSpans(this.boxes as Span[], bFrom);
    moveSpans(this.panels, panels);
    if (this.ladders.length > ladFrom) moveSpans(this.ladders as Span[], ladFrom);
    if (this.waters.length > wFrom) moveSpans(this.waters as Span[], wFrom);
    if (this.airs.length > aiFrom) moveSpans(this.airs as Span[], aiFrom);
    if (this.bases.length > baFrom) moveSpans(this.bases as Span[], baFrom);
    if (this.lifts.length > lfFrom) moveSpans(this.lifts as Span[], lfFrom);
    const put = (p: Spot) => {
      const px = p.x;
      const pz = p.z;
      if (q === 0) {
        p.x = px + x;
        p.z = pz + z;
      } else if (q === 1) {
        p.x = -pz + x;
        p.z = px + z;
      } else if (q === 2) {
        p.x = -px + x;
        p.z = -pz + z;
      } else {
        p.x = pz + x;
        p.z = -px + z;
      }
      p.y += y;
      if (p.yaw !== undefined) p.yaw -= (q * Math.PI) / 2;
    };
    const moveSpots = (l: Spot[], from: number) => {
      for (let i = from; i < l.length; i++) put(l[i]);
    };
    if (this.lamps.length > lmFrom) moveSpots(this.lamps, lmFrom);
    if (this.flags.length > flFrom) moveSpots(this.flags, flFrom);
    if (this.spawns.length > spFrom) moveSpots(this.spawns, spFrom);
    if (this.scattered.length > scFrom) moveSpots(this.scattered, scFrom);
    if (this.stands.length > stFrom) moveSpots(this.stands, stFrom);
    if (this.axles.length > axFrom) moveSpots(this.axles, axFrom);
    for (let i = maFrom; i < this.marks.length; i++) {
      const m = this.marks[i];
      put(m);
      if (m.to) {
        const to = { x: m.to[0], y: m.to[1], z: m.to[2] };
        put(to);
        m.to = [to.x, to.y, to.z];
      }
    }
    if (this.hill && this.hill !== hill) {
      put(this.hill);
      if (q % 2) {
        const tw = this.hill.w;
        this.hill.w = this.hill.d;
        this.hill.d = tw;
      }
    }
    for (let i = timbers; i < this.timbers.length; i++) {
      const t = this.timbers[i];
      const [a, b] = t.ax === 'x' ? spin(t.u, t.v, q) : spin(t.v, t.u, q);
      t.floor += y;
      if (q % 2) t.ax = t.ax === 'x' ? 'z' : 'x';
      [t.u, t.v] = t.ax === 'x' ? [x + a, z + b] : [z + b, x + a];
    }
  }
  private colour(c: number) {
    const { w, d } = this;
    const lift = this.lie?.[c] ?? 0;
    const G = this.o.ground ?? GRASS[lift >= 9 ? 2 : lift >= 4.5 ? 1 : 0];
    return this.skin[c] ?? G[(Math.floor(((c % w) - w / 2) / 4) + Math.floor((Math.floor(c / w) - d / 2) / 4)) & 1];
  }
  /** The finished map: fills in roofs, timbers, the fence and what is beyond it. */
  done(): World {
    if (this.forms.length) this.settle();
    const { name, soil = '#9c7647', turf, palette = SUNNY, land } = this.o;
    if (!this.hill) throw new Error(`${name} has no hill`);
    const { w, d } = this;
    const n = w * d;
    const cap: string[] = new Array(n);
    const soils: string[] = new Array(n);
    for (let c = 0; c < n; c++) {
      cap[c] = this.dug[c] ?? this.colour(c);
      soils[c] = soil;
    }
    const covered = (c: number) => {
      const r = this.roofed[c];
      return r && this.h[c] < r.top - CAP ? r : undefined;
    };
    // How low a roof hangs: below any ground beside it that is lower, or its edge would show there, while there is
    // headroom.
    // And under a hill, no higher than it would be without one.
    const under = (c: number) => Math.min(hung(c), this.lie ? this.roofed[c]!.from - CAP : Infinity);
    const hung = (c: number) => {
      const { top } = this.roofed[c]!;
      return (
        Math.min(
          top,
          ...[c - 1, c + 1, c - w, c + w]
            .filter(i => i >= 0 && i < n && this.top[i] - CAP >= this.h[c] + 1.8)
            .map(i => this.top[i]),
        ) - CAP
      );
    };
    // Roofs are one layer of ground over one of lining, merged into as few boxes as the colours allow.
    this.merge(
      c => covered(c) && `${covered(c)!.top}|${this.colour(c)}`,
      (x0, z0, x1, z1, k) => {
        const [top, col] = k.split('|');
        this.span(x0, +top - 0.12, z0, x1, +top, z1, col);
      },
    );
    this.merge(
      c => covered(c) && `${covered(c)!.top}|${covered(c)!.lining}|${under(c)}`,
      (x0, z0, x1, z1, k) => {
        const [top, col, low] = k.split('|');
        this.span(x0, +low, z0, x1, +top - 0.12, z1, col);
      },
    );
    for (const t of this.timbers) {
      const pt = (v: number) => (t.ax === 'x' ? this.cell(t.u, v) : this.cell(v, t.u));
      const a = pt(t.v - t.w / 2 - 0.5);
      const b = pt(t.v + t.w / 2 + 0.5);
      const m = pt(t.v);
      if (m < 0 || !covered(m)) continue;
      const over: number[] = [];
      for (let v = t.v - t.w / 2 + 0.5; v < t.v + t.w / 2; v++) {
        const c = pt(v);
        if (c >= 0 && covered(c)) over.push(under(c));
      }
      const top = Math.min(...over);
      // Not where a side tunnel opens.
      if (t.beam && [a, b].every(c => c >= 0 && this.h[c] > t.floor + 1.5)) {
        for (const s of [-1, 1])
          this.bar(
            t.ax,
            0.3,
            top - t.floor,
            0.3,
            C.dark,
            t.ax === 'x' ? t.u : t.v + s * (t.w / 2 - 0.15),
            t.floor,
            t.ax === 'x' ? t.v + s * (t.w / 2 - 0.15) : t.u,
            { deco: true },
          );
        this.bar(t.ax, 0.35, 0.25, t.w, C.wood, t.ax === 'x' ? t.u : t.v, top - 0.25, t.ax === 'x' ? t.v : t.u, {
          deco: true,
        });
      }
      const lx = t.ax === 'x' ? t.u + 2 : t.v;
      const lz = t.ax === 'x' ? t.v : t.u + 2;
      const lc = this.cell(lx, lz);
      if (
        t.lamp &&
        lc >= 0 &&
        covered(lc) &&
        !this.lamps.some(l => !l.night && Math.hypot(l.x - lx, l.z - lz) < 3.5 && Math.abs(l.y - top) < 2)
      ) {
        // The ceiling at the light can be a different height from the beam two metres back.
        const beside = t.ax === 'x' ? lc - w : lc - 1;
        const ceiling = covered(beside) ? Math.min(under(lc), under(beside)) : under(lc);
        this.lamp(lx, ceiling - 0.2, lz);
      }
    }
    const { post, thick, rails, c, wood } = land?.fence ?? {
      post: 1.8,
      thick: 0.2,
      rails: [0.6, 1.3],
      c: C.cream,
      wood: C.cream,
    };
    for (const s of [-1, 1]) {
      for (let x = -w / 2; x <= w / 2; x += 3) this.deco(0.3, post, 0.3, wood, x, 0, (s * d) / 2);
      for (const y of rails) {
        this.deco(w, thick, 0.12, c, 0, y, (s * d) / 2);
        this.deco(0.12, thick, d, c, (s * w) / 2, y, 0);
      }
      for (let z = -d / 2; z <= d / 2; z += 3) this.deco(0.3, post, 0.3, wood, (s * w) / 2, 0, z);
    }
    const trees: { x: number; z: number; k: number }[] = [];
    for (let i = 0; i < 90; i++) {
      const a = this.rnd(0, 6.283);
      const r = this.rnd(1.12, 1.6);
      const x = Math.cos(a) * w * 0.72 * r;
      const z = Math.sin(a) * d * 0.78 * r;
      const k = this.rnd(1.1, 2.1);
      if (Math.abs(x) > w / 2 + 4 || Math.abs(z) > d / 2 + 4) trees.push({ x, z, k });
    }
    const clouds = [];
    const far = Math.max(85, w * 0.95);
    for (let i = 0; i < 10; i++) {
      const a = (i + this.rnd(0, 0.7)) * 0.628;
      clouds.push({ x: Math.cos(a) * far, y: 26 + this.rnd(0, 12), z: Math.sin(a) * far, k: this.rnd(1.1, 1.7) });
    }
    // Only under the field's own grass: not under rock, snow or a road painted on it, anything dug, or a roof, nor
    // beside a roof, where it would be a tunnel's wall.
    let turfs: string[] | undefined;
    if (turf) {
      turfs = new Array<string>(n);
      const skin = this.skin;
      const dug = this.dug;
      const lie = this.lie;
      const hh = this.h;
      for (let c = 0; c < n; c++) {
        if (skin[c] || dug[c] || (lie && hh[c] < lie[c] - 1e-6) || (!lie && hh[c] < -1e-6)) {
          turfs[c] = '';
          continue;
        }
        const cx = c % w;
        if (
          covered(c) ||
          (cx > 0 && covered(c - 1)) ||
          (cx + 1 < w && covered(c + 1)) ||
          (c >= w && covered(c - w)) ||
          (c + w < n && covered(c + w))
        )
          turfs[c] = '';
        else turfs[c] = turf;
      }
    }
    if (this.o.deep) {
      for (const q of this.waters) {
        if (land && !q.flow && Math.abs(q.y - land.water) < 1e-3) q.deep = true;
      }
    }
    return indexWorld({
      ...(this.airs.length ? { airs: this.airs } : {}),
      ...(this.marks.length ? { marks: this.marks } : {}),
      name,
      w,
      d,
      terrain: {
        w,
        d,
        h: this.h,
        cap,
        soil: soils,
        ...(turfs ? { turf: turfs } : {}),
        ...(this.lie ? { lie: this.lie } : {}),
      },
      boxes: this.boxes,
      ladders: this.ladders,
      ...(this.lifts.length ? { lifts: this.lifts } : {}),
      water: this.waters,
      lamps: this.lamps,
      flags: this.flags,
      zone: this.hill,
      spawns: this.spawns,
      scattered: this.scattered,
      bases: this.bases,
      stands: this.stands,
      palette,
      ...(this.o.undergrowth ? { undergrowth: this.o.undergrowth } : {}),
      backdrop: { trees, clouds, land, ground: this.o.ground ?? [C.grass, C.grass2] },
      ceiling: CEILING + (this.lie ? this.lie.reduce((a, v) => Math.max(a, v), 0) : 0),
    });
  }
  /** Rectangles of columns that share a key. */
  private merge(
    key: (c: number) => string | undefined,
    put: (x0: number, z0: number, x1: number, z1: number, k: string) => void,
  ) {
    const { w, d } = this;
    const done = new Uint8Array(w * d);
    for (let c = 0; c < w * d; c++) {
      const k = done[c] ? undefined : key(c);
      if (!k) continue;
      const x = c % w;
      const z = Math.floor(c / w);
      const same = (i: number) => !done[i] && key(i) === k;
      let x1 = x + 1;
      let z1 = z + 1;
      while (x1 < w && same(z * w + x1)) x1++;
      grow: while (z1 < d) {
        for (let i = x; i < x1; i++) {
          if (!same(z1 * w + i)) break grow;
        }
        z1++;
      }
      for (let j = z; j < z1; j++) {
        for (let i = x; i < x1; i++) done[j * w + i] = 1;
      }
      put(x - w / 2, z - d / 2, x1 - w / 2, z1 - d / 2, k);
    }
  }
}
