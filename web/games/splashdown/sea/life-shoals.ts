// Small fish by the dozen: shoals that go round together, and clouds that keep to one bit of coral.
import { clamp } from '../../../kit/math.ts';
import { hash } from '../../../engine/kit.ts';
import { groundAt, overlaps, type World } from '../../../engine/world.ts';
import { TAU, lights, nearest, push, shy, type Dweller, type Now, type Try } from './life-dwellers.ts';
import { LENGTH, type FishKind } from './life-fish.ts';
import { along, depthAt, free, round, type Round, type Want } from './life-paths.ts';

const { sin, cos } = Math;
/** Numbers of its own that each fish has, 0 to 1. */
const EACH = 5;
const numbers = (many: number, seed: number, salt: number) =>
  Float32Array.from({ length: many * EACH }, (_, i) => hash(i, seed, salt));

// ---- Fish that go round together
type ShoalWish = Want & {
  kind: FishKind;
  n: number;
  speed: number;
  /** Metres from the first to the last. */ long: number;
  /** How much of the room there is they fill. */ tight: number;
  size?: number;
  far?: number;
  /** They go round each other in a ball as it moves along. */ ball?: boolean;
};
export const shoal =
  (o: ShoalWish): Try =>
  (w, go) => {
    const q = round(w, o, go);
    return q && new Shoal(o, q);
  };

/** How near anyone gets before a fish is off, in metres, and how far it goes. */
const SHY = 3.4;
const FLEES = 3.6;
/** Where the round has got to beside the fish being drawn (life-paths.ts along). */
const at = new Float32Array(8);
/**
 * The fish being drawn: how far aside, up and ahead of that it is, which way it faces, as a flat unit vector and a
 * climb, how far over it leans, and where its tail is. One for all, as hundreds are drawn every frame.
 */
const fish = { aside: 0, up: 0, ahead: 0, hx: 0, hz: 0, climb: 0, roll: 0, beat: 0 };

class Shoal implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly far: number;
  readonly light = lights();
  private readonly o: ShoalWish;
  private readonly round: Round;
  private readonly own: Float32Array;
  private readonly start: number;
  private readonly size: number;
  private readonly length: number;

  constructor(o: ShoalWish, q: Round) {
    this.x = q.x;
    this.y = q.y;
    this.z = q.z;
    this.r = q.r + 3;
    this.far = o.far ?? 34;
    this.o = o;
    this.round = q;
    this.size = o.size ?? 1;
    this.length = LENGTH[o.kind] * this.size;
    this.own = numbers(o.n, o.seed, 311);
    this.start = hash(o.seed, 5, 311) * q.long;
  }

  draw(n: Now, k: number) {
    const lead = this.start + n.t * this.o.speed;
    for (let i = 0; i < this.o.n; i++) this.drawFish(n, k, i * EACH, lead);
  }
  /** The one whose own numbers begin at `i`, the first of them being at `lead`. */
  private drawFish(n: Now, k: number, i: number, lead: number) {
    const { own, size, far } = this;
    const { kind, long, speed, ball } = this.o;
    const b = own[i + 1];
    const c = own[i + 2];
    const e = own[i + 3];
    along(this.round, lead - own[i] * long - 0.3 * sin(n.t * 0.5 + e * TAU), at);
    fish.beat = (n.t * (5 + speed * 3.4)) / Math.sqrt(this.length * 2.2) + e * TAU;
    if (ball) this.placeInBall(n, b, c, e);
    else this.placeInFile(n, b, c);
    const side = at[3];
    const up = at[4];
    let ox = -at[6] * fish.aside + at[5] * fish.ahead;
    let oy = fish.up;
    let oz = at[5] * fish.aside + at[6] * fish.ahead;
    if (shy(n, at[0] + ox, at[1] + oy, at[2] + oz, SHY)) {
      // Out of the way, though never into a rock, and off in the direction they were pushed.
      const f = push[3] * FLEES;
      ox += push[0] * f;
      oy += push[1] * f * 0.7;
      oz += push[2] * f;
      const h = Math.hypot(fish.hx + push[0] * 1.6, fish.hz + push[2] * 1.6) || 1;
      fish.hx = (fish.hx + push[0] * 1.6) / h;
      fish.hz = (fish.hz + push[2] * 1.6) / h;
      fish.beat += push[3] * 5;
      fish.roll += push[3] * 0.5;
    }
    const m = Math.hypot(ox, oz);
    const room = Math.max(side, 0.05);
    if (m > room) {
      ox *= room / m;
      oz *= room / m;
    }
    const x = at[0] + ox;
    const y = at[1] + clamp(oy, -up, up);
    const z = at[2] + oz;
    const d = Math.hypot(x - n.x, y - n.y, z - n.z);
    const fade = clamp((far * (0.72 + 0.28 * e) - d) / 5, 0, 1) * k;
    if (fade <= 0.02) return;
    const { hx, hz, climb, roll, beat } = fish;
    n.fish.add(kind, x, y, z, hx, hz, climb, roll, size * (0.82 + 0.3 * b) * fade, beat, this.light, 0.86 + 0.24 * c);
  }
  /** Round and round, those outside a little slower, all leaning in. */
  private placeInBall(n: Now, b: number, c: number, e: number) {
    const { tight, speed } = this.o;
    const ring = Math.sqrt(b);
    const turn = c * TAU + (n.t * speed * 1.5) / (0.5 + ring);
    const r = ring * at[3] * tight;
    fish.aside = cos(turn) * r;
    fish.ahead = sin(turn) * r;
    fish.up = (e - 0.5) * 2 * at[4] * tight * Math.sqrt(1 - b * 0.8);
    const mx = -sin(turn);
    const mz = cos(turn);
    fish.hx = -at[6] * mx + at[5] * mz;
    fish.hz = at[5] * mx + at[6] * mz;
    fish.climb = 0;
    fish.roll = 0.5;
  }
  /** One after another, each in a place of its own to the side of the way. */
  private placeInFile(n: Now, b: number, c: number) {
    const { tight } = this.o;
    const ring = Math.sqrt(b);
    const turn = c * TAU + 0.35 * sin(n.t * 0.23 + c * 9);
    fish.aside = cos(turn) * ring * at[3] * tight;
    fish.ahead = 0;
    fish.up = sin(turn) * ring * at[4] * tight;
    fish.hx = at[5];
    fish.hz = at[6];
    fish.climb = at[7] * 0.7;
    fish.roll = 0;
  }
}

// ---- Fish that keep to one place
type CloudWish = {
  kind: FishKind;
  n: number;
  x: number;
  z: number;
  r: number;
  seed: number;
  /** How high over what is under them. */ high: number;
  wide: number;
  size?: number;
  far?: number;
  /** Over this exact place, or over any bit of coral about it. */ exact?: number;
};
/** A cloud of small fish over coral, or in it: they go in as you come up and out again once you have gone. */
export const cloud =
  (o: CloudWish): Try =>
  (w, go) => {
    const h = (i: number) => hash(i, o.seed * 11 + go, 321);
    const a = h(1) * TAU;
    const d = o.exact === undefined ? o.r * Math.sqrt(h(2)) : 0;
    const x = o.x + cos(a) * d;
    const z = o.z + sin(a) * d;
    if (depthAt(w, x, z) < 2) return null;
    const base = o.exact ?? topOf(w, x, z);
    if (base === null || !free(w, x, base + o.high, z, o.wide * 0.7, o.high * 0.55)) return null;
    return new Cloud(o, x, base + o.high, z, h(3) * TAU);
  };
/** Just over whatever stands on the bed there, if anything does. */
function topOf(w: World, x: number, z: number): number | null {
  const bed = groundAt(w, x, z);
  const deep = depthAt(w, x, z);
  let top: number | null = null;
  for (let y = bed; y < bed + deep - 1.5; y += 0.5) {
    if (overlaps(w, x - 0.3, y, z - 0.3, x + 0.3, y + 0.4, z + 0.3) && y > bed + 0.2) top = y + 0.45;
  }
  return top;
}

class Cloud implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly far: number;
  readonly light = lights();
  private readonly o: CloudWish;
  private readonly own: Float32Array;
  private readonly size: number;
  private readonly length: number;
  /** Which way the water runs, which they face. */
  private readonly facing: number;
  /** How far they have gone in, 0 to 1. */
  private fear = 0;

  constructor(o: CloudWish, x: number, y: number, z: number, facing: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.r = o.wide + 1;
    this.far = o.far ?? 26;
    this.o = o;
    this.size = o.size ?? 1;
    this.length = LENGTH[o.kind] * this.size;
    this.own = numbers(o.n, o.seed, 322);
    this.facing = facing;
  }

  draw(n: Now, k: number) {
    const scare = nearest(n, this.x, this.y, this.z) < 1.5 + this.o.wide ? 1 : 0;
    this.fear += (scare - this.fear) * Math.min(1, n.dt * (scare ? 5 : 0.6));
    const flow = this.facing + 0.5 * sin(n.t * 0.13);
    for (let i = 0; i < this.o.n; i++) this.drawFish(n, k, i * EACH, flow);
  }
  /** The one whose own numbers begin at `i`. */
  private drawFish(n: Now, k: number, i: number, flow: number) {
    const { own, size, far } = this;
    const { kind, wide, high } = this.o;
    const a = own[i];
    const b = own[i + 1];
    const c = own[i + 2];
    const e = own[i + 3];
    /** How far this one has gone in. */
    const g = clamp(this.fear * 1.5 - c * 0.5, 0, 1);
    const turn = a * TAU;
    const r = wide * 0.7 * Math.sqrt(b);
    const wx = 0.22 * sin(n.t * (0.7 + e) + a * 9);
    const wz = 0.22 * sin(n.t * (0.6 + c) + b * 9);
    const wy = 0.16 * sin(n.t * (0.9 + b) + e * 9);
    const x = this.x + (cos(turn) * r + wx) * (1 - 0.6 * g);
    const z = this.z + (sin(turn) * r + wz) * (1 - 0.6 * g);
    const y = this.y + ((c - 0.45) * high * 0.95 + wy) * (1 - g) - (high - 0.1) * g;
    const d = Math.hypot(x - n.x, y - n.y, z - n.z);
    const fade = clamp((far * (0.7 + 0.3 * e) - d) / 4, 0, 1) * k;
    if (fade <= 0.02) return;
    const face = flow + 0.9 * sin(n.t * (0.24 + 0.2 * e) + c * 9) + (e > 0.75 ? 2.4 : 0);
    n.fish.add(
      kind,
      x,
      y,
      z,
      cos(face),
      sin(face),
      -0.5 * (g > 0.05 && g < 0.95 ? 1 : 0),
      0,
      size * (0.75 + 0.35 * c) * fade,
      (n.t * (6 + 9 * g)) / Math.sqrt(this.length * 2) + a * TAU,
      this.light,
      0.86 + 0.24 * b,
    );
  }
}
