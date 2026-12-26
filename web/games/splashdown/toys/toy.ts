// What a toy is: something about the island that answers to paint. Each kind is one entry in table.ts, which says where
// it goes, what it looks like, what it does and how it sounds.
// The server decides what becomes of them (toys.ts) and browsers show it (show.ts). Both use this file to know what a
// ball meets and whom a toy keeps out.
import { fits } from '../../../engine/body.ts';
import type { Player } from '../fight/players.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Post, World } from '../../../engine/world.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Jumper } from '../jumper.ts';
import type { Host, Spot } from '../parts.ts';
import type { Kind as Find } from '../gear.ts';

/** A box paint can land on, by its middle and its size, as the toy stands: its front to +z, and y up from its feet. */
export type Hold = readonly [x: number, y: number, z: number, w: number, h: number, d: number];
/** Something round that keeps people out, by its middle, how far out it goes and how tall it is. */
export type Round = readonly [x: number, z: number, r: number, tall: number];

/** Where a kind goes. Every match finds places afresh (place.ts). */
export type Where = {
  /** How many a match, at the least and at the most. */
  n: number | readonly [number, number];
  /** Names from PLACES to stand near, a different one for each until they run out. Anywhere at all if left out. */
  at?: readonly string[];
  /** How far out it needs flat, clear ground, in metres, and how tall it is. */
  room: number;
  tall: number;
  /**
   * Beside a road, out in the woods away from every place, afloat in the sea, or with its back against a wall, or under
   * a cliff as good as sheer for three quarters of how tall it is.
   */
  by?: 'road' | 'woods' | 'sea' | 'wall' | 'cliff';
  /** Hangs from a branch or whatever else is overhead, this far over the ground. */
  hung?: number;
  /** On a piece that is already part of the island, and where on it: every one of them, or `n` if there are more. */
  on?: string;
  off?: Hold | readonly [x: number, y: number, z: number];
  /**
   * That piece stands on legs which can be of any length, and are this long where it doesn't say, in metres. How long
   * they are is what `is` says.
   */
  legs?: number;
  /** Only on the ground of these colours, by their names in place.ts. */
  ground?: readonly string[];
  /** How many ways one may come, dealt at the start: `is` on the toy. */
  ways?: number;
};

/** One of them. The first line never changes unless it gets up and goes. */
export type Toy = {
  readonly i: number;
  readonly k: Kind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Which way it came, or how long its rope or the legs under it are in tenths of a metre. */
  is: number;
  /** How far on it is, the tick it was last splatted or 0, by whom, and which of its holds. */
  n: number;
  t: number;
  by: number;
  on: number;
  /** The sine and cosine of its yaw, and what of it stands in people's way, in the world's metres. */
  s: number;
  c: number;
  rounds: readonly Round[];
  /** Only the server's: how many finds it has given, when it may answer again, and whatever its kind keeps count of. */
  gave: number;
  next: number;
  mind: number[];
};
/** What a toy may do on the server. */
export type Works = {
  readonly host: Host;
  readonly toys: readonly Toy[];
  /** Throws something out in front of it for whoever is quickest. */
  pay(t: Toy, ...finds: Find[]): void;
  /** One of a few at random. */
  pick<T>(of: readonly T[]): T;
  /** In that many seconds, if the match is still on. */
  later(seconds: number, then: () => void): void;
  /** Whoever is nearest within reach. */
  nearest(t: Spot, reach: number, not?: Player): Player | null;
  /** Something about it changed, so everyone is told. */
  tell(t: Toy): void;
  /** Puts it somewhere else. */
  go(t: Toy, to: Spot, yaw: number): void;
  /** Splats another part of it, as if they had hit that too. */
  splat(by: Player, t: Toy, on: number): void;
  /** Shows them everyone on their map for that many seconds. */
  reveal(p: Player, seconds: number): void;
  /** The same of one person alone. */
  spot(p: Player, whom: Player, seconds: number): void;
  /** Someone has found out a secret. */
  learnt(p: Player, name: string): void;
  /** Marks a place on their own map with a cross, and takes it off everyone's once it has been dug up. */
  cross(p: Player, at: Spot): void;
  dug(at: Spot): void;
};
/** How a toy looks now. */
export type Look = {
  /** As on the toy. */
  readonly n: number;
  readonly on: number;
  readonly is: number;
  readonly i: number;
  /**
   * Seconds since it was last splatted, or very many: also for those who asked for less motion, so by then a toy has
   * come to rest.
   */
  readonly age: number;
  /** The same of one of its holds by itself. */
  since(on: number): number;
  /** The colour of whoever splatted it last. */
  readonly c: string;
  /**
   * Seconds, for whatever is never still, and the match's own clock in seconds, for what must be where the server has
   * it.
   */
  readonly now: number;
  readonly clock: number;
  /** How far off it is being looked at from, in metres. */
  readonly far: number;
  /** Where whoever `by` names is, from the toy's own feet and turned as it is, or null. */
  who(id: number): Spot | null;
  /** Where the first of another kind is, the same way. */
  kin(name: string): Spot | null;
  /** What is drawn from now on shines, or doesn't. */
  lit(on: boolean): Rig;
  /**
   * Draws light in the air, from the toy's feet: a box of it is brightest at its -z end and fades and narrows to
   * nothing at the other.
   */
  mist(): Rig;
};
/** What a toy can do in a browser besides being drawn. Places are from its feet, turned as it is. */
export type Effects = {
  /**
   * Plays a sound there. `carry` is how far off it can still be heard, in metres, and `by` whoever it goes about with,
   * by id.
   */
  play(s: Sound, loud?: number, carry?: number, by?: number): void;
  /** The same from somewhere else than the toy itself. */
  from(x: number, y: number, z: number, s: Sound, loud?: number, carry?: number): void;
  /** Throws out bits of a colour. */
  burst(x: number, y: number, z: number, c: string, n: number, wide?: number, stain?: boolean): void;
  /** Water where it lands, on the ground or in the sea. */
  wet(x: number, y: number, z: number, strength: number): void;
};
export type Kind = {
  name: string;
  where: readonly Where[];
  /**
   * Where paint lands on it. `clock` is the match's own time in seconds, for what moves. None of them once there is
   * nothing left to hit.
   */
  holds: readonly Hold[] | ((t: Toy, clock: number) => readonly Hold[]);
  /** What keeps people out. Left out of anything small enough to walk through. */
  solid?: readonly Round[] | ((t: Toy) => readonly Round[]);
  /** Seconds before it answers again. */
  rest?: number;
  /** What becomes of it, on the server. Its count goes up by one if this is left out. */
  does?(t: Toy, by: Player, on: number, w: Works): void;
  /** Once, as the match starts. */
  start?(t: Toy, w: Works): void;
  /** Six times a second. */
  turn?(t: Toy, w: Works): void;
  /** In place of the usual one splat, when something goes off within reach of it: whether it answered. */
  booms?(t: Toy, by: Player, at: readonly number[], reach: number, w: Works): boolean;
  /** What it may leave: with this chance, from this splat on, and only once. */
  gives?: { odds: number; from?: number; of: readonly Find[] };
  look(r: Rig, s: Look): void;
  /** As it is splatted: what is heard and thrown up. */
  hear?(s: Look, fx: Effects): void;
  /** Each frame, for as long as it takes, with how long that frame is: water running, bees. */
  runs?(s: Look, fx: Effects, dt: number): void;
  /** `runs` goes on whether or not anything has happened to it. */
  always?: boolean;
  /**
   * What it does to the sky or over the land for that many seconds after a splat, drawn from wherever on the island
   * someone is, and shining.
   */
  sky?: { long: number; look(r: Rig, s: Look): void };
  /** How far round its middle it reaches and how tall it is, and how far off it can be seen, in metres. */
  size?: number;
  tall?: number;
  seen?: number;
  /** Paint doesn't stay on it. */
  clean?: boolean;
  /** How big its shadow is, or 0 for what hangs or floats. */
  shade?: number;
  /** One of the bigger things or a secret, to test and judge apart. */
  big?: boolean;
};

/** To the nearest hundredth, which is all that is told of where a toy stands. */
export const cents = (n: number) => Math.round(n * 100) / 100;
export const newToy = (i: number, k: Kind, at: Spot, yaw: number, is: number): Toy =>
  settle({
    i,
    k,
    x: at.x,
    y: at.y,
    z: at.z,
    yaw,
    is,
    n: 0,
    t: 0,
    by: 0,
    on: 0,
    s: 0,
    c: 1,
    rounds: [],
    gave: 0,
    next: 0,
    mind: [],
  });
/** Works out what follows from where it is and how far on it is. After any change to either. */
export function settle(t: Toy): Toy {
  t.s = Math.round(Math.sin(t.yaw) * 1000) / 1000;
  t.c = Math.round(Math.cos(t.yaw) * 1000) / 1000;
  const { solid } = t.k;
  const own = typeof solid === 'function' ? solid(t) : (solid ?? []);
  t.rounds = own.map(([x, z, r, tall]) => [t.x + x * t.c + z * t.s, t.z - x * t.s + z * t.c, r, tall]);
  return t;
}
/** From its own metres to the world's. */
export const out = (t: Toy, x: number, y: number, z: number): Spot => ({
  x: t.x + x * t.c + z * t.s,
  y: t.y + y,
  z: t.z - x * t.s + z * t.c,
});
export const holdsOf = (t: Toy, clock: number) => (typeof t.k.holds === 'function' ? t.k.holds(t, clock) : t.k.holds);

/** Metres across each square of the field that toys are looked up by. */
const SQUARE = 16;
/** How far from its middle the furthest of its holds can be, in metres. */
const reach = (t: Toy) => (t.k.size ?? 1.5) + 0.5;
/** Everything there is, by where it is. */
export class Field {
  toys: Toy[] = [];
  private squares = new Map<number, Toy[]>();
  private key = (i: number, k: number) => (i + 500) * 1000 + k;
  set(toys: Toy[]) {
    this.toys = toys;
    this.squares.clear();
    for (const t of toys) {
      const r = reach(t);
      for (let i = Math.floor((t.x - r) / SQUARE); i <= Math.floor((t.x + r) / SQUARE); i++) {
        for (let k = Math.floor((t.z - r) / SQUARE); k <= Math.floor((t.z + r) / SQUARE); k++) {
          const at = this.key(i, k);
          const l = this.squares.get(at);
          if (l) l.push(t);
          else this.squares.set(at, [t]);
        }
      }
    }
  }
  near(x: number, z: number): readonly Toy[] | undefined {
    return this.squares.get(this.key(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
  }
  /** The first toy in a ball's way this tick: how far along, and which of its holds it met. */
  cast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    clock: number,
  ): { f: number; t: Toy; on: number } | null {
    let best: { f: number; t: Toy; on: number } | null = null;
    // No ball goes as far as a square in one tick, so both ends' squares are all there are, but for a corner cut.
    const a = this.near(ox, oz);
    const b = this.near(ox + dx, oz + dz);
    for (const l of a === b ? [a] : [a, b]) {
      if (!l) continue;
      for (const t of l) {
        const r = reach(t);
        const mx = t.x - ox;
        const mz = t.z - oz;
        if (Math.abs(mx - dx / 2) > r + Math.abs(dx) / 2 || Math.abs(mz - dz / 2) > r + Math.abs(dz) / 2) continue;
        // The ball's way as the toy stands.
        const x = -mx * t.c + mz * t.s;
        const z = -mx * t.s - mz * t.c;
        const y = oy - t.y;
        const vx = dx * t.c - dz * t.s;
        const vz = dx * t.s + dz * t.c;
        holdsOf(t, clock).forEach((h, on) => {
          const f = meets(h, x, y, z, vx, dy, vz);
          if (f !== null && (!best || f < best.f)) best = { f, t, on };
        });
      }
    }
    return best;
  }
}
/** In place of a hold that is no longer there, so that the rest keep their numbers. */
export const GONE: Hold = [0, -99, 0, 0, 0, 0];
/** A little more than a ball is across, so that nobody misses by a hair. */
const SLACK = 0.08;
/** How far along its way a ball at x, y, z going vx, vy, vz meets a hold, 0 to 1, or null. */
function meets(h: Hold, x: number, y: number, z: number, vx: number, vy: number, vz: number): number | null {
  let a = 0;
  let e = 1;
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? x : i === 1 ? y : z;
    const d = i === 0 ? vx : i === 1 ? vy : vz;
    const half = h[i + 3] / 2 + SLACK;
    const lo = h[i] - half;
    const hi = h[i] + half;
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const p = (lo - o) / d;
    const q = (hi - o) / d;
    a = Math.max(a, Math.min(p, q));
    e = Math.min(e, Math.max(p, q));
    if (a > e) return null;
  }
  return a;
}

// ---- Keeping people out

/**
 * The toys of the match being played in a world: the server has a world of its own for each match, and a browser only
 * ever plays one.
 */
const fields = new WeakMap<World, Field>();
export const furnish = (w: World, f: Field) => {
  fields.set(w, f);
};
export const fieldOf = (w: World): Field | undefined => fields.get(w);
/** Whether no toy stands within `r` of here, for whatever anyone sets down. */
export function clear(w: World, x: number, z: number, r: number): boolean {
  const f = fields.get(w);
  // Whatever is near enough is in the square of one of the corners.
  for (let i = 0; f && i < 4; i++) {
    for (const t of f.near(x + (i & 1 ? r : -r), z + (i & 2 ? r : -r)) ?? []) {
      for (const [a, b, q] of t.rounds) {
        if (Math.hypot(a - x, b - z) < q + r) return false;
      }
    }
  }
  return true;
}
/** How far a tick at most they are moved, a little faster than anyone runs, so that nobody is flung out of one. */
const SHOVE = 0.2;
/** And how much of that again goes sideways. */
const ROUND = 0.5;
/** As high as this is a step up onto it. */
const STEP = 0.55;
/** How wide someone is, as good as round, and how tall. */
const WIDE = 0.34;
const TALL = 1.7;
/**
 * What else stands about for the match, which some other part has set out and people are kept out of just as they are
 * of toys.
 */
const lumps = new WeakMap<World, { by: Map<string, readonly Post[]>; all: readonly Post[] }>();
const NONE: readonly Post[] = [];
/** `by` is which part that is, each having its own. */
export const strew = (w: World, all: readonly Post[], by = 'folk') => {
  const l = lumps.get(w) ?? { by: new Map<string, readonly Post[]>(), all: NONE };
  l.by.set(by, all);
  l.all = [...l.by.values()].flat();
  lumps.set(w, l);
};
/** All of it, or only what one part has set out. */
export const strewn = (w: World, by?: string): readonly Post[] => {
  const l = lumps.get(w);
  return (by ? l?.by.get(by) : l?.all) ?? NONE;
};
/**
 * Moves someone who has walked into a toy back out of it, the way they came in or round it, so that nobody is ever
 * stuck on one. The server and browsers both run it after every step on foot.
 */
export function keepOut(w: World, b: Jumper): void {
  for (const t of fields.get(w)?.near(b.x, b.z) ?? []) {
    for (const [x, z, r, tall] of t.rounds) shove(w, b, x, z, r, t.y, t.y + tall, t);
  }
  for (const l of strewn(w)) {
    if (Math.abs(l.x - b.x) < 2 && Math.abs(l.z - b.z) < 2) shove(w, b, l.x, l.z, l.r, l.y0, l.y1, l);
  }
}
/** Out of one round thing, `whole` being the middle of all that it is part of. */
function shove(
  w: World,
  b: Jumper,
  x: number,
  z: number,
  r: number,
  foot: number,
  top: number,
  whole: { x: number; z: number },
): void {
  const reach = r + WIDE;
  const dx = b.x - x;
  const dz = b.z - z;
  const d2 = dx * dx + dz * dz;
  if (d2 >= reach * reach || b.y >= top || b.y + TALL < foot) return;
  // Onto what is no taller than a step, and what they come down on top of.
  if (b.y > top - STEP && b.vy <= 0 && d2 < (r + 0.1) * (r + 0.1) && fits(w, b.x, top, b.z)) {
    b.y = top;
    b.vy = 0;
    b.ground = true;
    return;
  }
  // Straight out, and on round whichever side of the whole toy they are making for, so that walking on always gets them
  // past.
  const d = Math.sqrt(d2);
  const far = Math.min(SHOVE, reach - d);
  const ox = d > 0.01 ? dx / d : 1;
  const oz = d > 0.01 ? dz / d : 0;
  const side = b.vx * (b.z - whole.z) - b.vz * (b.x - whole.x) < 0 ? -1 : 1;
  const round = b.vx * ox + b.vz * oz > 0 ? side : -side;
  const nx = ox - oz * ROUND * round;
  const nz = oz + ox * ROUND * round;
  if (fits(w, b.x + nx * far, b.y, b.z + nz * far)) {
    b.x += nx * far;
    b.z += nz * far;
  } else if (fits(w, b.x + nx * far, b.y, b.z)) b.x += nx * far;
  else if (fits(w, b.x, b.y, b.z + nz * far)) b.z += nz * far;
}

/** Whatever of them robots have to go round, as they stand when the match starts. */
export const postsOf = (all: readonly Toy[]): Post[] =>
  all.flatMap(t => t.rounds.map(([x, z, r, tall]) => ({ x, z, r, y0: t.y, y1: t.y + tall })));

// ---- Telling browsers

/** Numbers each has in Told.toys and in Told.toyed. */
export const STANDS = 6;
export const DONE = 4;
export type Told = {
  /** Every toy there is, STANDS numbers each: its place in KINDS, x, y, z, yaw and `is`. */
  toys: number[];
  /** How each is, DONE numbers each: `n`, `t`, `by` and `on`. */
  toyed: number[];
};
/**
 * `cross` is where their old map says to dig, `sweep` the tick until which everyone shows on their map, `spied` the ids
 * of those who do besides, and `learnt` the secrets they have found out this match, by name.
 */
export type ToldOwn = { cross?: [x: number, z: number]; sweep?: number; spied?: number[]; learnt?: string[] };
