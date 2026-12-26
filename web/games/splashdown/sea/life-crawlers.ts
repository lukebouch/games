// Whoever lives on the bed itself: crabs that go to and fro, and an octopus that is off in a cloud of ink.
import { clamp } from '../../../kit/math.ts';
import { cast, groundAt, type World } from '../../../engine/world.ts';
import { TAU, chances, lights, nearest, push, shy, type Dweller, type Now, type Try } from './life-dwellers.ts';
import { crab, octopus } from './life-models.ts';
import { depthAt, free } from './life-paths.ts';

const { sin, cos } = Math;
type Colours = readonly [body: string, pale: string];
type Spot = { x: number; y: number; z: number };

// ---- Crabs
const SHELLS: readonly Colours[] = [
  ['#f0563b', '#ffb38a'],
  ['#e88a2e', '#ffe0a0'],
  ['#4f7fd6', '#c9ddff'],
];
/** As they are in the dark. */
const PALE: Colours = ['#f4efe6', '#ffffff'];
/** A crab with a bit of flat sand of its own to go to and fro on, sideways. */
export const scuttler =
  (o: { x: number; z: number; r: number; seed: number; pale?: boolean }): Try =>
  (w, go) => {
    const h = chances(o.seed, go, 371);
    const a = h(1) * TAU;
    const d = o.r * Math.sqrt(h(2));
    const x = o.x + cos(a) * d;
    const z = o.z + sin(a) * d;
    const y = groundAt(w, x, z);
    const yaw = h(3) * TAU;
    const long = 1.1 + 1.3 * h(4);
    if (depthAt(w, x, z) < 1 || !isFlat(w, { x, y, z }, yaw, long)) return null;
    const id = h(5);
    const look = { id, size: 0.55 + 0.45 * h(6), colours: o.pale ? PALE : SHELLS[Math.floor(id * 3)] };
    return new Scuttler({ x, y, z }, yaw, long, look);
  };
/** Whether there is level sand and clear water that far both ways along a line. */
function isFlat(w: World, { x, y, z }: Spot, yaw: number, long: number): boolean {
  const dx = cos(yaw);
  const dz = sin(yaw);
  for (let s = -long; s <= long; s += 0.4) {
    if (Math.abs(groundAt(w, x + dx * s, z + dz * s) - y) > 0.01) return false;
    if (!free(w, x + dx * s, y + 0.4, z + dz * s, 0.3, 0.3)) return false;
  }
  return true;
}

class Scuttler implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly far = 22;
  readonly light = lights();
  /** The middle of its line, which way that goes, and how far to each side. */
  private readonly middle: Spot;
  private readonly yaw: number;
  private readonly long: number;
  private readonly look: { id: number; size: number; colours: Colours };
  /** How far up its claws are, 0 to 1. */
  private up = 0;

  constructor(middle: Spot, yaw: number, long: number, look: { id: number; size: number; colours: Colours }) {
    this.x = middle.x;
    this.y = middle.y + 0.3;
    this.z = middle.z;
    this.r = long + 0.6;
    this.middle = middle;
    this.yaw = yaw;
    this.long = long;
    this.look = look;
  }

  draw(n: Now, k: number) {
    const { id, size, colours } = this.look;
    // Off for a bit, still for a bit, and back.
    const u = n.t * 0.16 + id * 9;
    const i = Math.floor(u);
    const f = clamp((u - i) * 2.4, 0, 1);
    const eased = f * f * (3 - 2 * f);
    const s = this.long * ((i & 1 ? 1 - eased : eased) * 2 - 1);
    const x = this.middle.x + cos(this.yaw) * s;
    const z = this.middle.z + sin(this.yaw) * s;
    const { y } = this.middle;
    const near = nearest(n, x, y, z) < 2.6 ? 1 : 0;
    this.up += (near - this.up) * Math.min(1, n.dt * 7);
    n.solid.light = this.light;
    const r = n.solid.rig
      .reset()
      .move(x, y + 0.02, z)
      .ry(-this.yaw)
      .scale(size * k);
    const waves = f >= 1 ? 0.2 * Math.max(0, sin(n.t * 3 + id * 9)) : 0;
    crab(r, colours[0], colours[1], f < 1 ? s * 11 : 0, 0.15 + 0.75 * this.up + waves);
  }
}

// ---- The octopus
const COATS: readonly Colours[] = [
  ['#d2603a', '#f2a07a'],
  ['#8e4f9e', '#d49be0'],
  ['#c98f3f', '#f0cd8c'],
];
/** As it is while it flees. */
const BLANCHED = '#fff1e6';
/**
 * How near it lets anyone come, in metres, for how many seconds it is seen to flee and its ink hangs there, and after
 * how many, with nobody within how many metres, it comes back.
 */
const STARTLED = 3.8;
const FLIGHT = 1.1;
const INKY = 5;
const AWAY = 14;
const ALONE = 9;
/** How many blocks its ink is. */
const PUFFS = 16;
/** An octopus on the bed. Come close and it is off in a cloud of ink. It comes back when nobody is about. */
export const lurker =
  (o: { x: number; z: number; r: number; seed: number }): Try =>
  (w, go) => {
    const h = chances(o.seed, go, 381);
    const a = h(1) * TAU;
    const d = o.r * Math.sqrt(h(2));
    const x = o.x + cos(a) * d;
    const z = o.z + sin(a) * d;
    const y = groundAt(w, x, z);
    if (depthAt(w, x, z) < 3 || !free(w, x, y + 0.65, z, 0.55, 0.55)) return null;
    return new Lurker(w, { x, y, z }, o.seed, h);
  };

class Lurker implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r = 7;
  readonly far = 26;
  readonly light = lights();
  private readonly w: World;
  private readonly home: Spot;
  private readonly seed: number;
  private readonly own: (i: number) => number;
  private readonly size: number;
  private readonly colours: Colours;
  private readonly face: number;
  /** Which way it fled, and how far, in metres. */
  private readonly way = { x: 0, y: 0, z: 0, far: 0 };
  /** Seconds since it fled, or below 0 while it is at home, and how much of its size it is at once it is back. */
  private gone = -1;
  private back = 1;

  constructor(w: World, home: Spot, seed: number, own: (i: number) => number) {
    this.x = home.x;
    this.y = home.y + 0.6;
    this.z = home.z;
    this.w = w;
    this.home = home;
    this.seed = seed;
    this.own = own;
    this.size = 0.9 + 0.4 * own(3);
    this.colours = COATS[Math.floor(own(4) * 3)];
    this.face = own(5) * TAU;
  }

  draw(n: Now, k: number) {
    const { x, y, z } = this.home;
    const near = nearest(n, x, y + 0.5, z);
    if (this.gone < 0 && near < STARTLED && this.back > 0.9) this.flee(n);
    if (this.gone < 0) {
      this.drawHome(n, k);
      return;
    }
    this.gone += n.dt;
    if (this.gone / FLIGHT < 1) this.drawFleeing(n, k, this.gone / FLIGHT);
    if (this.gone < INKY) this.drawInk(n, k, this.gone / INKY);
    if (this.gone > AWAY && near > ALONE) {
      this.gone = -1;
      this.back = 0;
    }
  }
  /** Off away from whoever is there, as far as there is room. */
  private flee(n: Now) {
    const { way, w } = this;
    const { x, y, z } = this.home;
    shy(n, x, y + 0.5, z, 6);
    const m = Math.hypot(push[0], push[2]) || 1;
    way.x = (push[0] / m) * 0.86;
    way.z = (push[2] / m) * 0.86;
    way.y = 0.5;
    const hit = cast(w, x, y + 0.7, z, way.x, way.y, way.z, 7);
    way.far = Math.max(0.3, Math.min((hit?.dist ?? 7) - 0.8, (depthAt(w, x, z) - 1.6) / way.y, 6));
    this.gone = 0;
    n.inked(x, y + 0.6, z);
  }
  private drawHome(n: Now, k: number) {
    const { x, y, z } = this.home;
    this.back = Math.min(1, this.back + n.dt * 0.8);
    n.solid.light = this.light;
    const r = n.solid.rig
      .reset()
      .move(x, y, z)
      .ry(this.face + 0.3 * sin(n.t * 0.2))
      .scale(this.size * k * this.back);
    octopus(r, this.colours[0], this.colours[1], n.t + this.seed, 0);
  }
  /** `u` is how much of its flight is over, 0 to 1. */
  private drawFleeing(n: Now, k: number, u: number) {
    const { way, gone } = this;
    const { x, y, z } = this.home;
    const e = 1 - (1 - Math.min(1, u)) ** 3;
    n.solid.light = this.light;
    const r = n.solid.rig
      .reset()
      .move(x + way.x * way.far * e, y + way.y * way.far * e, z + way.z * way.far * e)
      .ry(Math.atan2(way.x, way.z))
      .scale(this.size * k * clamp((1 - u) * 3, 0, 1));
    octopus(r, this.colours[1], BLANCHED, n.t + gone * 5, Math.min(1, gone * 6));
  }
  /** The cloud spreads and thins, `v` going from 0 to 1. */
  private drawInk(n: Now, k: number, v: number) {
    const { way, gone, own } = this;
    const { x, y, z } = this.home;
    n.soft.light = this.light;
    for (let i = 0; i < PUFFS; i++) {
      const a = i * 2.4 + gone * 0.2;
      const q = 1 - (2 * (i + 0.5)) / PUFFS;
      const m = Math.sqrt(1 - q * q);
      const r = (0.35 + 1.7 * Math.sqrt(v)) * (0.6 + 0.4 * own(i + 20));
      const s = (0.5 + 0.9 * own(i + 40)) * Math.min(1, gone * 6) * (1 - v) ** 0.7 * k;
      n.soft.rig
        .reset()
        .move(x + way.x * 0.8 + cos(a) * m * r, y + 0.8 + q * r * 0.6 + v * 0.5, z + way.z * 0.8 + sin(a) * m * r)
        .ry(a)
        .rx(a * 0.7)
        .box(s, s, s, i % 3 ? '#231c33' : '#3a2d52');
    }
  }
}
