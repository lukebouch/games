// A map as plain data, and fast questions about it for both the server and the browser. x is east, y up, z south.
import type { Decor } from './decor.ts';
import type { Heavens } from './heavens.ts';
import type { Surroundings } from './surroundings.ts';

/** Pivot and radius of a decorative water wheel. */
export type Axle = { x: number; y: number; z: number; yaw: number; r: number };
export type TrackPoint = [x: number, y: number, z: number];
/** Samples at equal distances, with the time the lead car reaches each one. */
export type Track = { points: TrackPoint[]; times: number[]; step: number; coaster?: true; miniature?: true };
export type Mechanism =
  | ({ kind: 'wheel' } & Axle)
  | ({
      x: number;
      y: number;
      z: number;
      yaw: number;
      /** Lit by its own bulbs at night, as a fairground ride is. */ lit?: true;
    } & (
      | { kind: 'ferris' }
      | { kind: 'clock'; /** Seconds for one clockwise turn of this hand. */ period: number }
      | { kind: 'gondola'; r: number; angle: number }
      | { kind: 'carousel'; bob: number }
      | {
          kind: 'train';
          track: Track;
          offset: number;
          chimney?: [forward: number, height: number];
          /** Stays upright, as a cable car hangs plumb from its rope, turning only to face along the track. */ upright?: true;
        }
      | { kind: 'rock'; axis: 'up' | 'along' | 'across' | 'lift'; swing: number; rate: number; phase?: number }
    ));
export type Bounds = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number };
/** An axis-aligned box. Unless flagged it stops players, balls and sight. */
export type Box = Bounds & {
  c: string;
  /** What lies on it, such as snow, as the colour of its top. For looks only. */
  top?: string;
  /** Original surface before cutting openings, shared by the remaining pieces. */
  panel?: Bounds;
  /** Only drawn: nothing touches it. */
  deco?: boolean;
  /** One of the four painted edges of the capture point. */
  outline?: boolean;
  /** Stops players, but balls and sight go through. */
  see?: boolean;
  /**
   * Leaves and stalks to walk into and hide in: nothing touches them, but robots can't see far through them either.
   * Always decoration.
   */
  veil?: boolean;
  /** Not meant to be stood on (roofs, treetops, wall tops), so nav doesn't mind if nobody can get there. */
  off?: boolean;
  /** Not drawn. */
  hide?: boolean;
  /** Drawn at full brightness. */
  glow?: boolean;
  /** Visual details only. A wheel's moving parts share one axle. */
  axle?: Mechanism;
  /** Wind response from 0 (fixed) to 1, uniform or varying from the bottom edge to the top. */
  breeze?: number | readonly [bottom: number, top: number];
  /**
   * `petals` sheds blossom from beneath the box by day and keeps a few fireflies by night. `snow` keeps a few flakes
   * drifting down through it, day and night. `bell` chimes and sparkles the first time a player walks up to it in a
   * match.
   */
  emit?:
    | 'smoke'
    | 'embers'
    | 'leaves'
    | 'petals'
    | 'show'
    | 'spray'
    | 'tumbleweed'
    | 'meteors'
    | 'bell'
    | 'snow'
    | 'pigeons'
    | 'macaws'
    | 'gulls'
    | 'auction'
    | 'citrus'
    | 'blossom'
    | 'windup'
    | 'sweep';
  /** A perch and just the solids which shake it when hit share this id. */
  roost?: number;
  /**
   * What it sounds like (ambience.ts). A `bell`, `cowbell` or `alphorn` sounds, and a `quack` quacks, when paint lands
   * on it, unlike `emit: 'bell'`, which chimes once when walked up to.
   */
  voice?:
    | 'bell'
    | 'quack'
    | 'piano'
    | 'lute'
    | 'creak'
    | 'baa'
    | 'wind'
    | 'coyote'
    | 'whistle'
    | 'cowbell'
    | 'alphorn'
    | 'marmot'
    | 'herd'
    | 'eagle'
    | 'owl'
    | 'falls';
  /** Which note of the map's scale a voice that has a pitch sounds, counted up from its root. */
  note?: number;
  /** Decoration turns about its centre in Z, Y, X order. A quarter turn of the piece swaps X and Z. */
  rx?: number;
  ry?: number;
  rz?: number;
  xFirst?: boolean;
  /**
   * The plant or rock it is a part of, shared by all its boxes, for a look that draws those another way. Nothing else
   * minds it.
   */
  part?: Part;
  /**
   * There to be walked on and to stop paint. A look that draws smooth shapes draws a `form` in its place, and any other
   * draws it.
   */
  rough?: boolean;
  /**
   * What such a look draws, in metres about the middle of the bottom of this box, which is how much room that takes and
   * is never drawn itself.
   */
  form?: Form;
};
/** A shape a look draws whole: its name, and how many quarters it has been turned, clockwise from above. */
export type Form = { readonly name: string; readonly turn: number };
/** A piece of nature as a level has it, and where it stands. */
export type Part = {
  readonly piece: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  /** All its fields. */ readonly set: Readonly<Record<string, unknown>>;
};
/**
 * Columns one metre square, row by row from the northwest corner: index (z + d/2) * w + (x + w/2). The cap is the top
 * CAP metres.
 */
export type Terrain = {
  w: number;
  d: number;
  h: Float64Array;
  cap: string[];
  soil: string[];
  /** On a map that asks for it, the colour of the top TURF of each column's sides, or '' where it is soil all the way up. */ turf?: string[];
  /** How the land lay before anything was dug, on a map with hills. Without it that is flat at 0. */ lie?: Float64Array;
};
/** Soil is drawn from the cap down to BEDROCK. */
export const CAP = 0.35;
export const BEDROCK = -8;
/** How far down a column's side its turf goes, so that half-metre terraces are green all the way down. */
export const TURF = 0.6;
/**
 * The space you climb in: just in front of the rungs, which face along (nx, nz). Walk at them to climb. `y1` is the top
 * floor.
 */
export type Ladder = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; nx: number; nz: number };
/**
 * An elevator: a shaft with nothing in it between floors. Anyone whose middle is in it floats: up while jumping, down
 * while crouching, and otherwise to the nearest of its stops, where they stand as on a floor. Stops are the floors it
 * serves, lowest first.
 */
export type Lift = { x0: number; z0: number; x1: number; z1: number; stops: number[] };
/**
 * Mean surface height. A channel also has a downstream axis and the sideways offset of its centre from the rounded bed.
 */
export type Water = {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  flow?: [dx: number, dz: number, offset: number];
  /** It goes all the way down to its bed, to swim and dive in, but for the world's `airs`. Other water is only as deep as a wade, and anything well below it is dry. */ deep?: true;
};
/**
 * Somewhere a game on this engine has something of its own: a boat, a chest, one end of a zip line. The engine only
 * carries it. `to` is where it leads, in the same metres.
 */
export type Mark = {
  kind: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  to?: [x: number, y: number, z: number];
  /** Which of its kind: a colour, a size, a look. */ is?: string;
  n?: number;
};
/** `night` is a lantern, lit only then. */
export type Lamp = {
  x: number;
  y: number;
  z: number;
  i: number;
  night?: boolean;
  /** What its glow in the air is coloured, if not as a lamp's. */ halo?: string;
};
/** The foot of a pole. The browser draws them. `hill` takes the holder's colour, the rest wear `c`. */
export type Flag = { x: number; y: number; z: number; c: string; hill?: boolean };
/** A rectangle on the floor at y: feet within it and from 0.5 below to `h` above count. */
export type Zone = { x: number; y: number; z: number; w: number; d: number; h: number };
/** Somewhere to come in, and the way to look. */
export type Place = { x: number; y: number; z: number; yaw: number };
/** Side 0 is red's, 1 is blue's. */
export type Spawn = Place & { side: 0 | 1 };
/** Where a side's flag stands. */
export type Stand = { x: number; y: number; z: number; side: 0 | 1 };
/**
 * A side's spawn building, as the middle of its walls. Only they may go in, and no paint gets in or out. Without teams
 * it is open to all, and nobody starts there.
 */
export type Base = { side: 0 | 1; x0: number; z0: number; x1: number; z1: number; y0: number; y1: number };
export type Palette = {
  sky: string;
  fog: string;
  ground: string;
  sun: string;
  hemiSky: string;
  hemiGround: string;
  azimuth: number;
  elevation: number;
  deep: string;
  shallow: string;
  /** How many times its usual size the sun, and the moon, is drawn. */ disc?: number;
};
/**
 * Beyond the fence, for looks: the level's surroundings (land.ts), or if there is none, trees of scale k on a flat
 * meadow, and clouds.
 */
export type Backdrop = {
  trees: { x: number; z: number; k: number }[];
  clouds: { x: number; y: number; z: number; k: number }[];
  land?: Surroundings;
  ground: readonly [string, string];
};
export type WorldData = {
  name: string;
  w: number;
  d: number;
  terrain: Terrain;
  boxes: Box[];
  ladders: Ladder[];
  /** Left out where there are none. */ lifts?: Lift[];
  water: Water[];
  lamps: Lamp[];
  flags: Flag[];
  zone: Zone;
  spawns: Spawn[];
  /** Where everyone comes in without teams: all over the map, outdoors. */ scattered: Place[];
  bases: Base[];
  stands: Stand[];
  palette: Palette;
  backdrop: Backdrop;
  /** What grows on each colour of ground, for looks only (undergrowth.ts). Left out on maps with bare ground. */
  undergrowth?: Readonly<Record<string, string>>;
  /** How high the sky goes, as far as the ring's wall reaches. */
  ceiling: number;
  /** Rooms full of air under deep water. */
  airs?: Bounds[];
  marks?: Mark[];
  /** A sky, and an hour and a season, other than the ordinary (heavens.ts). For looks only. */
  heavens?: Heavens;
  /** What lives and moves about on this map alone. For looks only. */
  decor?: Decor;
  /** Where the level says Elimination's ring may finish, besides somewhere random. Left out on most maps. */
  ringEnds?: { x: number; z: number }[];
  /** Walls can't be climbed, only ladders. Left out on most maps. */
  sheer?: true;
};
/**
 * Boxes by the one metre column they touch: ids[start[c]] to ids[start[c + 1] - 1]. `b` holds x0 y0 z0 x1 y1 z1 for
 * each, and decoration isn't in it.
 */
type Grid = { start: Int32Array; ids: Int32Array; b: Float64Array; see: Uint8Array };
export type Car = Extract<Mechanism, { kind: 'train' }>;
/** The boxes to hide in by the one metre column they touch, as in `Grid`. */
type Veils = { start: Int32Array; ids: Int32Array };
/**
 * Something round that stands there for one match without being among the boxes, as whatever game put it there keeps
 * people out of it in its own way: its middle, how wide it is, and from how low to how high.
 */
export type Post = { x: number; z: number; r: number; y0: number; y1: number };
export type Floor = Bounds & { slick?: number };
export type World = WorldData & {
  /** For one match with more on the map than the map has: the map's own world, whose boxes and ladders come first in this one's. */ under?: World;
  /** For robots to go round, along with whatever else is only there for that match. */ posts?: readonly Post[];
  coaster?: Car[];
  /** Only the deep water, where there is any. */ deeps?: Water[];
  /** How high the deep water stands at a spot while a game has it on the move: null where it is dry, and undefined where it lies as ever. For balls, eyes and ears, and not for how people move, which must come out the same on the server and in browsers. */ surge?: (
    x: number,
    z: number,
  ) => number | null | undefined;
  /** The height of each square metre of ground as it stands now, in place of the terrain's own, where a game lays something on it that is ground while it lies there. */ high?: Float64Array;
  /** Changes the speed of a ball where it is, for a game with wind to bend its way. */ gale?: (b: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
  }) => void;
  /** Laid for that match over ground there is a way across, so that robots go over them instead (nav.ts over), and how much of the usual grip each gives, if not all of it. */ floors?: readonly Floor[];
  grid: Grid;
  veils?: Veils;
  sun: readonly [number, number, number];
};

const EPS = 1e-6;
const lim = (n: number, hi: number) => (n < 0 ? 0 : n > hi ? hi : n);

export function indexWorld(data: WorldData): World {
  const { w, d, boxes } = data;
  const n = boxes.length;
  const hw = w / 2;
  const hd = d / 2;
  const start = new Int32Array(w * d + 1);
  const b = new Float64Array(n * 6);
  const see = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const q = boxes[i];
    const o = i * 6;
    b[o] = q.x0;
    b[o + 1] = q.y0;
    b[o + 2] = q.z0;
    b[o + 3] = q.x1;
    b[o + 4] = q.y1;
    b[o + 5] = q.z1;
    see[i] = q.see ? 1 : 0;
    if (q.deco) continue;
    const x0 = Math.max(0, Math.floor(q.x0 + hw - 0.01));
    const x1 = Math.min(w - 1, Math.floor(q.x1 + hw + 0.01));
    const z0 = Math.max(0, Math.floor(q.z0 + hd - 0.01));
    const z1 = Math.min(d - 1, Math.floor(q.z1 + hd + 0.01));
    for (let z = z0; z <= z1; z++) {
      const row = z * w + 1;
      for (let x = x0; x <= x1; x++) start[row + x]++;
    }
  }
  for (let c = 0; c < w * d; c++) start[c + 1] += start[c];
  const ids = new Int32Array(start[w * d]);
  const at = start.slice();
  for (let i = 0; i < n; i++) {
    const q = boxes[i];
    if (q.deco) continue;
    const x0 = Math.max(0, Math.floor(q.x0 + hw - 0.01));
    const x1 = Math.min(w - 1, Math.floor(q.x1 + hw + 0.01));
    const z0 = Math.max(0, Math.floor(q.z0 + hd - 0.01));
    const z1 = Math.min(d - 1, Math.floor(q.z1 + hd + 0.01));
    for (let z = z0; z <= z1; z++) {
      const row = z * w;
      for (let x = x0; x <= x1; x++) ids[at[row + x]++] = i;
    }
  }
  // Toward the sun. Azimuth runs clockwise from north, elevation up from the horizon.
  const a = (data.palette.azimuth * Math.PI) / 180;
  const e = (data.palette.elevation * Math.PI) / 180;
  const cars = new Set<Car>();
  for (const { axle } of boxes) {
    if (axle?.kind === 'train' && axle.track.coaster) cars.add(axle);
  }
  const veils = veilsOf(boxes, w, d);
  const deeps = data.water.filter(q => q.deep);
  return {
    ...data,
    ...(deeps.length ? { deeps } : {}),
    ...(cars.size ? { coaster: [...cars] } : {}),
    ...(veils ? { veils } : {}),
    grid: { start, ids, b, see },
    sun: [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)],
  };
}

/** Every box to hide in, by where it is. */
export function veilsOf(boxes: Box[], w: number, d: number): Veils | undefined {
  if (!boxes.some(q => q.veil)) return undefined;
  const cells = new Map<number, number[]>();
  const start = new Int32Array(w * d + 1);
  boxes.forEach((q, i) => {
    if (!q.veil) return;
    for (let z = Math.max(0, Math.floor(q.z0 + d / 2)); z <= Math.min(d - 1, Math.floor(q.z1 + d / 2)); z++) {
      for (let x = Math.max(0, Math.floor(q.x0 + w / 2)); x <= Math.min(w - 1, Math.floor(q.x1 + w / 2)); x++) {
        const c = z * w + x;
        const l = cells.get(c);
        if (l) l.push(i);
        else cells.set(c, [i]);
        start[c + 1]++;
      }
    }
  });
  for (let c = 0; c < w * d; c++) start[c + 1] += start[c];
  const ids = new Int32Array(start[w * d]);
  for (const [c, l] of cells) ids.set(l, start[c]);
  return { start, ids };
}

/** Height of the bare ground, ignoring boxes. Flat at 0 outside. */
export function groundAt(w: World, x: number, z: number): number {
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return i < 0 || k < 0 || i >= w.w || k >= w.d ? 0 : (w.high ?? w.terrain.h)[k * w.w + i];
}

/** How the land lies there, whatever is dug in it. What is upstairs or underground is so by this. */
export function lieAt(w: World, x: number, z: number): number {
  const { lie } = w.terrain;
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return !lie || i < 0 || k < 0 || i >= w.w || k >= w.d ? 0 : lie[k * w.w + i];
}
/** A map for large teams, with far to go. */
export const isLarge = (w: { w: number; d: number }) => w.w * w.d > 40_000;

/** Whether anything that stops players reaches into this box. Touching doesn't count. */
export function overlaps(w: World, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  x0 += EPS;
  y0 += EPS;
  z0 += EPS;
  x1 -= EPS;
  y1 -= EPS;
  z1 -= EPS;
  const { start, ids, b } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const h = w.high ?? w.terrain.h;
  const i0 = lim(Math.floor(x0 + hw), w.w - 1);
  const i1 = lim(Math.floor(x1 + hw), w.w - 1);
  const k0 = lim(Math.floor(z0 + hd), w.d - 1);
  const k1 = lim(Math.floor(z1 + hd), w.d - 1);
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) {
      const c = k * w.w + i;
      if (y0 < h[c]) return true;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        if (x0 < b[o + 3] && x1 > b[o] && y0 < b[o + 4] && y1 > b[o + 1] && z0 < b[o + 5] && z1 > b[o + 2]) return true;
      }
    }
  }
  return false;
}

/**
 * How far a box can slide along an axis (0 x, 1 y, 2 z) before something that stops players is in the way. Whatever it
 * is already inside is ignored.
 */
export function slide(
  w: World,
  axis: 0 | 1 | 2,
  d: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): number {
  if (!d) return 0;
  const { start, ids, b } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const h = w.high ?? w.terrain.h;
  const lo = axis === 0 ? x0 : axis === 1 ? y0 : z0;
  const hi = axis === 0 ? x1 : axis === 1 ? y1 : z1;
  const i0 = lim(Math.floor(x0 + hw + (axis === 0 ? Math.min(d, 0) : 0)), w.w - 1);
  const i1 = lim(Math.floor(x1 + hw + (axis === 0 ? Math.max(d, 0) : 0)), w.w - 1);
  const k0 = lim(Math.floor(z0 + hd + (axis === 2 ? Math.min(d, 0) : 0)), w.d - 1);
  const k1 = lim(Math.floor(z1 + hd + (axis === 2 ? Math.max(d, 0) : 0)), w.d - 1);
  const test = (bx0: number, by0: number, bz0: number, bx1: number, by1: number, bz1: number) => {
    if (axis !== 0 && (x0 >= bx1 - EPS || x1 <= bx0 + EPS)) return;
    if (axis !== 1 && (y0 >= by1 - EPS || y1 <= by0 + EPS)) return;
    if (axis !== 2 && (z0 >= bz1 - EPS || z1 <= bz0 + EPS)) return;
    const a = axis === 0 ? bx0 : axis === 1 ? by0 : bz0;
    const e = axis === 0 ? bx1 : axis === 1 ? by1 : bz1;
    if (d > 0) {
      const gap = a - hi;
      if (gap >= -EPS && gap < d) d = Math.max(0, gap);
    } else {
      const gap = e - lo;
      if (gap <= EPS && gap > d) d = Math.min(0, gap);
    }
  };
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) {
      const c = k * w.w + i;
      test(i - hw, -1e9, k - hd, i + 1 - hw, h[c], k + 1 - hd);
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        test(b[o], b[o + 1], b[o + 2], b[o + 3], b[o + 4], b[o + 5]);
      }
      if (!d) return 0;
    }
  }
  return d;
}

/** `box` is an index into boxes, or -1 for the ground. The normal points back out of what was hit. */
export type Hit = { x: number; y: number; z: number; nx: number; ny: number; nz: number; dist: number; box: number };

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
  const h = w.high ?? w.terrain.h;
  let best = max;
  let axis = -1;
  let sign = 0;
  let box = -2;
  // Where it enters and leaves the map.
  let t = 0;
  let end = max;
  let face = -1;
  const ix = 1 / dx;
  const iz = 1 / dz;
  const iy = 1 / dy;
  if (dx) {
    let a = (-hw - ox) * ix;
    let e = (hw - ox) * ix;
    if (a > e) [a, e] = [e, a];
    if (a > t) {
      t = a;
      face = 0;
    }
    if (e < end) end = e;
  } else if (ox < -hw || ox > hw) end = -1;
  if (dz) {
    let a = (-hd - oz) * iz;
    let e = (hd - oz) * iz;
    if (a > e) [a, e] = [e, a];
    if (a > t) {
      t = a;
      face = 2;
    }
    if (e < end) end = e;
  } else if (oz < -hd || oz > hd) end = -1;
  const inside = t < end;
  // The meadow outside is flat at 0.
  if (dy < 0 && oy >= 0) {
    const g = -oy * iy;
    if (g < best && (!inside || g < t || g > end)) {
      best = g;
      axis = 1;
      sign = 1;
      box = -1;
    }
  }
  if (inside) {
    let i = lim(Math.floor(ox + dx * t + hw), w.w - 1);
    let k = lim(Math.floor(oz + dz * t + hd), w.d - 1);
    const si = dx > 0 ? 1 : -1;
    const sk = dz > 0 ? 1 : -1;
    let tx = dx ? (i + (dx > 0 ? 1 : 0) - hw - ox) * ix : Infinity;
    let tz = dz ? (k + (dz > 0 ? 1 : 0) - hd - oz) * iz : Infinity;
    while (t < best) {
      const out = Math.min(tx, tz, end);
      const c = k * w.w + i;
      const top = h[c];
      const y = oy + dy * t;
      if (y < top) {
        best = t;
        axis = face < 0 ? 1 : face;
        sign = axis === 1 ? 1 : axis === 0 ? -si : -sk;
        box = -1;
      } else if (dy < 0) {
        const g = (top - oy) * iy;
        if (g <= out && g < best) {
          best = g;
          axis = 1;
          sign = 1;
          box = -1;
        }
      }
      for (let j = start[c]; j < start[c + 1]; j++) {
        const id = ids[j];
        const o = id * 6;
        if (see[id]) continue;
        let n = -Infinity;
        let f = Infinity;
        let a = 1;
        if (dx) {
          const p = (b[o] - ox) * ix;
          const q = (b[o + 3] - ox) * ix;
          n = p < q ? p : q;
          f = p < q ? q : p;
          a = 0;
        } else if (ox < b[o] || ox >= b[o + 3]) continue;
        if (dy) {
          const p = (b[o + 1] - oy) * iy;
          const q = (b[o + 4] - oy) * iy;
          const m = p < q ? p : q;
          const e = p < q ? q : p;
          if (m > n) {
            n = m;
            a = 1;
          }
          if (e < f) f = e;
        } else if (oy < b[o + 1] || oy >= b[o + 4]) continue;
        if (dz) {
          const p = (b[o + 2] - oz) * iz;
          const q = (b[o + 5] - oz) * iz;
          const m = p < q ? p : q;
          const e = p < q ? q : p;
          if (m > n) {
            n = m;
            a = 2;
          }
          if (e < f) f = e;
        } else if (oz < b[o + 2] || oz >= b[o + 5]) continue;
        if (n >= f || f <= 0) continue;
        if (n < 0) n = 0;
        if (n < best) {
          best = n;
          axis = a;
          sign = (a === 0 ? dx : a === 1 ? dy : dz) > 0 ? -1 : 1;
          box = id;
        }
      }
      if (best <= out || out >= end) break;
      t = out;
      if (tx <= tz) {
        i += si;
        tx += Math.abs(ix);
        face = 0;
      } else {
        k += sk;
        tz += Math.abs(iz);
        face = 2;
      }
      if (i < 0 || k < 0 || i >= w.w || k >= w.d) break;
    }
  }
  return box === -2
    ? null
    : {
        x: ox + dx * best,
        y: oy + dy * best,
        z: oz + dz * best,
        nx: axis === 0 ? sign : 0,
        ny: axis === 1 ? sign : 0,
        nz: axis === 2 ? sign : 0,
        dist: best,
        box,
      };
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
/** How much of anything to hide in it takes to hide someone, in metres. */
const VEIL = 0.7;
/** Whether there are enough leaves between two points to hide one from the other. */
export function veiled(w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (!w.veils) return false;
  const { start, ids } = w.veils;
  const b = w.grid.b;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const l = Math.hypot(dx, dy, dz);
  const n = Math.ceil(l / 0.35);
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

const SPAN = 16;
type Bins<T> = { nx: number; nz: number; hw: number; hd: number; cells: (T[] | undefined)[] };
const waterBins = new WeakMap<readonly Water[], Bins<Water>>();
const ladderBins = new WeakMap<readonly Ladder[], Bins<Ladder>>();
function buildBins<T extends { x0: number; z0: number; x1: number; z1: number }>(
  list: readonly T[],
  w: number,
  d: number,
  pad = 0,
): Bins<T> {
  const hw = w / 2;
  const hd = d / 2;
  const nx = Math.ceil(w / SPAN);
  const nz = Math.ceil(d / SPAN);
  const cells: (T[] | undefined)[] = new Array(nx * nz);
  for (const q of list) {
    const i0 = Math.max(0, Math.floor((q.x0 + hw - pad) / SPAN));
    const i1 = Math.min(nx - 1, Math.floor((q.x1 + hw + pad) / SPAN));
    const k0 = Math.max(0, Math.floor((q.z0 + hd - pad) / SPAN));
    const k1 = Math.min(nz - 1, Math.floor((q.z1 + hd + pad) / SPAN));
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        const a = cells[c];
        if (a) a.push(q);
        else cells[c] = [q];
      }
    }
  }
  return { nx, nz, hw, hd, cells };
}
const EMPTY_WATER: readonly Water[] = [];
/** The water boxes that overlap the cell containing `x`, `z`. */
export function watersAt(w: World, x: number, z: number): readonly Water[] {
  if (w.water.length < 12) return w.water;
  let b = waterBins.get(w.water);
  if (!b) waterBins.set(w.water, (b = buildBins(w.water, w.w, w.d, 1)));
  const i = Math.floor((x + b.hw) / SPAN);
  const k = Math.floor((z + b.hd) / SPAN);
  if (i < 0 || k < 0 || i >= b.nx || k >= b.nz) return w.water;
  return b.cells[k * b.nx + i] ?? EMPTY_WATER;
}

/** The ladder these feet could climb, if any. */
export function ladderAt(w: World, x: number, y: number, z: number, half: number): Ladder | null {
  let list: readonly Ladder[] = w.ladders;
  if (list.length >= 12 && half <= 1) {
    let b = ladderBins.get(list);
    if (!b) ladderBins.set(list, (b = buildBins(list, w.w, w.d, 1)));
    const i = Math.floor((x + b.hw) / SPAN);
    const k = Math.floor((z + b.hd) / SPAN);
    if (i >= 0 && k >= 0 && i < b.nx && k < b.nz) {
      const cell = b.cells[k * b.nx + i];
      if (!cell) return null;
      list = cell;
    }
  }
  for (const l of list) {
    // Their middle must be in line with the rungs, and their body close against them.
    const r = l.nx
      ? x + half > l.x0 && x - half < l.x1 && z > l.z0 && z < l.z1
      : z + half > l.z0 && z - half < l.z1 && x > l.x0 && x < l.x1;
    if (r && y + 1 > l.y0 && y < l.y1) return l;
  }
  return null;
}
/** The elevator these feet are in, if any. */
export function liftAt(w: World, x: number, y: number, z: number): Lift | null {
  if (w.lifts) {
    for (const l of w.lifts) {
      if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && y > l.stops[0] - 0.4 && y < l.stops[l.stops.length - 1] + 0.6)
        return l;
    }
  }
  return null;
}
/** The stop nearest a height. */
export const stopNear = (l: Lift, y: number) => l.stops.reduce((a, s) => (Math.abs(s - y) < Math.abs(a - y) ? s : a));
/** In water deeper than this over their feet, in metres, nobody stands: they swim. */
export const AFLOAT = 1.15;
/** Half-open water strips leave no dry seams. Tunnels well below the bed stay dry. */
const wet = (w: World, q: Water, x: number, y: number, z: number) =>
  x >= q.x0 &&
  x < q.x1 &&
  z >= q.z0 &&
  z < q.z1 &&
  y <= q.y &&
  (q.deep ? !airy(w, x, y, z) : y > q.y - 1.5) &&
  groundAt(w, x, z) < q.y;
/** Whether a point is in one of the rooms of air under deep water. */
export const airy = (w: World, x: number, y: number, z: number) =>
  !!w.airs?.some(a => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && y > a.y0 - SKIN && y < a.y1);
/** Feet flat on the floor of a room of air are in it, not in the water under it. */
const SKIN = 0.02;
/** How far under deep water a point is, or 0 if it isn't. It is next to nothing to ask above the sea at rest. */
export function sunk(w: World, x: number, y: number, z: number): number {
  const top = w.surge?.(x, z);
  if (top !== undefined) return top !== null && y < top && !airy(w, x, y, z) ? top - y : 0;
  if (w.deeps) {
    for (const q of watersAt(w, x, z)) {
      if (q.deep && y < q.y && wet(w, q, x, y, z)) return q.y - y;
    }
  }
  return 0;
}
/** How deep someone has to be to be hidden from above, and how far anyone sees under water, in metres. */
export const HIDDEN = 2.5;
export const MURK = 30;
/** Whether there is too much water between two eyes for either to see the other. */
export function murky(w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (!w.deeps) return false;
  const a = sunk(w, ax, ay, az);
  const b = sunk(w, bx, by, bz);
  return a && b ? Math.hypot(bx - ax, by - ay, bz - az) > MURK : Math.max(a, b) > HIDDEN;
}
/** The visible surface at or above a hit. At the mouth of a mill race the upper surface hides the creek. */
export function waterAt(w: World, x: number, y: number, z: number): number | undefined {
  const sea = w.surge?.(x, z);
  let top = typeof sea === 'number' && y <= sea && !airy(w, x, y, z) ? sea : undefined;
  for (const q of watersAt(w, x, z)) {
    if ((sea === undefined || !q.deep) && wet(w, q, x, y, z) && (top === undefined || top < q.y)) top = q.y;
  }
  return top;
}
/** Test just in front of a vertical face. A hit on the underwater side of a quay can land exactly on its dry column. */
export const waterOnFace = (w: World, at: readonly number[], n: readonly number[]) =>
  waterAt(w, at[0] + n[0] * 0.001, at[1], at[2] + n[2] * 0.001);
/** How deep the water is at these feet. */
export function wadeDepth(w: World, x: number, y: number, z: number): number {
  for (const q of watersAt(w, x, z)) {
    if (y < q.y && wet(w, q, x, y, z)) return q.y - y;
  }
  return 0;
}
/** The base these feet are in, if any. */
export const baseAt = (w: World, x: number, y: number, z: number): Base | undefined =>
  w.bases.find(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y > q.y0 - 0.5 && y < q.y1);
/** How far along a line, 0 to 1, it first goes into or out of a base. Infinity if it doesn't. */
export function crosses(w: World, x: number, y: number, z: number, dx: number, dy: number, dz: number): number {
  let best = Infinity;
  for (const q of w.bases) {
    let a = -Infinity;
    let e = Infinity;
    for (const [o, d, lo, hi] of [
      [x, dx, q.x0, q.x1],
      [y, dy, q.y0, q.y1],
      [z, dz, q.z0, q.z1],
    ]) {
      if (!d) {
        if (o <= lo || o >= hi) e = -Infinity;
        continue;
      }
      const p = (lo - o) / d;
      const r = (hi - o) / d;
      a = Math.max(a, Math.min(p, r));
      e = Math.min(e, Math.max(p, r));
    }
    if (a >= e) continue;
    const t = a >= 0 ? a : e;
    // Starting on the very edge and heading away isn't crossing it.
    if (t >= 0 && t <= 1 && !(t === e && e < 1e-9)) best = Math.min(best, t);
  }
  return best;
}
export const inZone = (q: Zone, x: number, y: number, z: number) =>
  Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2 && y > q.y - 0.5 && y < q.y + q.h;
