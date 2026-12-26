// Whoever stays about one place: jellyfish hung in the water, sea horses in the weed, and eels standing in the sand.
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { hash } from '../../../engine/kit.ts';
import { groundAt } from '../../../engine/world.ts';
import { TAU, chances, lights, nearest, push, shy, type Dweller, type Now, type Try } from './life-dwellers.ts';
import { bell, eel, pulse, seahorse, trails } from './life-models.ts';
import { depthAt, free, roofed } from './life-paths.ts';

const { sin, cos } = Math;

// ---- Jellyfish
type JelliesWish = {
  x: number;
  z: number;
  r: number;
  n: number;
  seed: number;
  size?: number;
  low?: number;
  /** Only where there is nothing overhead. */ open?: boolean;
};
/** `id` is a number of its own, 0 to 1, and `room` how far aside it can be washed, in metres. */
type Jelly = { x: number; y: number; z: number; size: number; id: number; room: number };
type JellyLook = { cap: string; rim: string; tips: string };
const JELLIES: readonly JellyLook[] = [
  { cap: '#ff9fd8', rim: '#ff5fb4', tips: '#ffd6f2' },
  { cap: '#8fd3ff', rim: '#4a9dff', tips: '#d8f4ff' },
  { cap: '#c8a2ff', rim: '#8f5cff', tips: '#f0dcff' },
  { cap: '#8ffff0', rim: '#2fd9c4', tips: '#dcfff8' },
];
/** Each has a light in it, which shines through its bell and brighter from under it. */
const GLOW = new Float32Array([0.42, 0.42, 0.42, 0.25]);
const CORE = new Float32Array([0.5, 0.5, 0.5, 0]);
/** Jellyfish hung in the water, each going up as it squeezes and sinking again. */
export const jellies =
  (o: JelliesWish): Try =>
  (w, go) => {
    const all: Jelly[] = [];
    const h = chances(o.seed, go, 341);
    for (let i = 0; i < o.n * 2 && all.length < o.n; i++) {
      const a = h(i) * TAU;
      const d = o.r * Math.sqrt(h(i + 40));
      const x = o.x + cos(a) * d;
      const z = o.z + sin(a) * d;
      const deep = depthAt(w, x, z);
      const size = (o.size ?? 1) * (0.55 + 0.75 * h(i + 80));
      if (deep < 3.5 * size + 0.8 || (o.open && roofed(w, x, z))) continue;
      const y = groundAt(w, x, z) + (o.low ?? 2.4) * size + (deep - 3.4 * size - 0.6) * h(i + 120) * 0.85;
      if (!free(w, x, y - 0.4 * size, z, 0.7 * size, 1.5 * size)) continue;
      const room = free(w, x, y - 0.4 * size, z, 0.7 * size + 1.3, 1.5 * size) ? 1.3 : 0.25;
      all.push({ x, y, z, size, id: h(i + 160), room });
    }
    return all.length ? new Jellies(o, all) : null;
  };

class Jellies implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly far = 40;
  readonly light = lights();
  private readonly all: readonly Jelly[];
  private readonly look: JellyLook;

  constructor(o: JelliesWish, all: readonly Jelly[]) {
    this.x = o.x;
    this.y = all.reduce((a, q) => a + q.y, 0) / all.length;
    this.z = o.z;
    this.r = o.r + 3;
    this.all = all;
    this.look = JELLIES[Math.floor(hash(o.seed, 1, 342) * 4)];
  }

  draw(n: Now, k: number) {
    for (const q of this.all) this.drawOne(n, k, q);
  }
  private drawOne(n: Now, k: number, { x: X, y: Y, z: Z, size, id, room }: Jelly) {
    const { cap, rim, tips } = this.look;
    const shut = pulse((n.t * (0.34 + 0.16 * id)) / Math.sqrt(size) + id * 7);
    let x = X + 0.3 * sin(n.t * 0.2 + id * 9);
    let z = Z + 0.3 * cos(n.t * 0.17 + id * 7);
    const y = Y + 0.35 * size * sin(n.t * 0.21 + id * 20) + 0.12 * size * shut;
    const d = Math.hypot(x - n.x, y - n.y, z - n.z);
    const s = size * k * clamp((38 - d) / 6, 0, 1);
    if (s < 0.03) return;
    // Whoever swims up to one washes it aside.
    if (shy(n, x, y - 0.5 * size, z, 1.5 + size)) {
      const f = Math.min(room, 1.7 * push[3]) / Math.max(Math.hypot(push[0], push[2]), 0.35 * push[3]);
      x += push[0] * f;
      z += push[2] * f;
    }
    n.soft.light = GLOW;
    bell(swayed(n.soft.rig.reset().move(x, y, z), n.t, id, s), cap, rim, shut);
    n.solid.light = CORE;
    trails(swayed(n.solid.rig.reset().move(x, y, z), n.t, id, s), rim, tips, n.t + id * 30, shut, d < 18 ? 8 : 4);
  }
}

/** Turning slowly and tipping from side to side, at `s` of its size. */
const swayed = (r: Rig, t: number, id: number, s: number) =>
  r
    .ry(id * 9 + t * 0.1)
    .rz(0.12 * sin(t * 0.3 + id * 5))
    .scale(s);

// ---- Sea horses
type SteedsWish = { x: number; z: number; r: number; n: number; seed: number };
type Steed = { x: number; y: number; z: number; id: number; size: number };
const STEEDS: readonly (readonly [body: string, belly: string])[] = [
  ['#ffb13d', '#fff0c2'],
  ['#ff7f9e', '#ffe0ea'],
  ['#b7d84a', '#f3fbd0'],
  ['#9d7bff', '#e8ddff'],
];
/** A few sea horses holding still in the weed. */
export const steeds =
  (o: SteedsWish): Try =>
  (w, go) => {
    const all: Steed[] = [];
    const h = chances(o.seed, go, 351);
    for (let i = 0; i < o.n * 3 && all.length < o.n; i++) {
      const a = h(i) * TAU;
      const d = o.r * Math.sqrt(h(i + 40));
      const x = o.x + cos(a) * d;
      const z = o.z + sin(a) * d;
      const y = groundAt(w, x, z) + 0.8 + 1.1 * h(i + 80);
      if (depthAt(w, x, z) > 2.8 && free(w, x, y, z, 0.35, 0.5))
        all.push({ x, y, z, id: h(i + 120), size: 0.9 + 0.5 * h(i + 160) });
    }
    return all.length ? new Steeds(o, all) : null;
  };

class Steeds implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly far = 20;
  readonly light = lights();
  private readonly all: readonly Steed[];

  constructor(o: SteedsWish, all: readonly Steed[]) {
    this.x = o.x;
    this.y = all[0].y;
    this.z = o.z;
    this.r = o.r + 1.5;
    this.all = all;
  }

  draw(n: Now, k: number) {
    n.solid.light = this.light;
    for (const { x, y, z, id, size } of this.all) {
      const [body, belly] = STEEDS[Math.floor(id * 4)];
      const r = n.solid.rig
        .reset()
        .move(x + 0.12 * sin(n.t * 0.5 + id * 9), y + 0.14 * sin(n.t * 0.8 + id * 7), z)
        .ry(id * TAU + 0.5 * sin(n.t * 0.2 + id * 5))
        .scale(size * k);
      seahorse(r, body, belly, n.t + id * 9);
    }
  }
}

// ---- Eels
type Eel = { x: number; y: number; z: number; id: number };
/** How many there may be together, and how many there have to be room for. */
const CROWD = 22;
const LEAST = 12;
/** Eels standing up out of the sand in a crowd, all facing the flow. They go down into it as you come. */
export const eels =
  (o: { x: number; z: number; seed: number }): Try =>
  (w, go) => {
    const all: Eel[] = [];
    const h = chances(o.seed, go, 361);
    const mx = o.x + (h(200) - 0.5) * 12;
    const mz = o.z + (h(201) - 0.5) * 12;
    for (let i = 0; i < CROWD; i++) {
      const a = i * 2.4;
      const d = 0.55 * Math.sqrt(i + 0.4);
      const x = mx + cos(a) * d + 0.2 * (h(i) - 0.5);
      const z = mz + sin(a) * d + 0.2 * (h(i + 40) - 0.5);
      const y = groundAt(w, x, z);
      if (depthAt(w, x, z) > 2.5 && free(w, x, y + 0.6, z, 0.12, 0.5) && !roofed(w, x, z))
        all.push({ x, y, z, id: h(i + 80) });
    }
    return all.length < LEAST ? null : new Eels(mx, mz, all, h(202) * TAU);
  };

class Eels implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r = 3.4;
  readonly far = 24;
  readonly light = lights();
  private readonly all: readonly Eel[];
  private readonly face: number;
  /** How much of each stands out of the sand, 0 to 1. */
  private readonly up: Float32Array;

  constructor(x: number, z: number, all: readonly Eel[], face: number) {
    this.x = x;
    this.y = all[0].y + 0.4;
    this.z = z;
    this.all = all;
    this.face = face;
    this.up = new Float32Array(all.length);
  }

  draw(n: Now, k: number) {
    const { all, up } = this;
    n.solid.light = this.light;
    for (let i = 0; i < all.length; i++) {
      const { x, y, z, id } = all[i];
      const want = nearest(n, x, this.y, z) < 3.6 + 2 * id ? 0 : 0.5 + 0.45 * id;
      up[i] += (want - up[i]) * Math.min(1, n.dt * (want ? 0.7 + id : 7));
      const r = n.solid.rig
        .reset()
        .move(x, y - 0.03, z)
        .ry(this.face);
      eel(r, id > 0.5 ? '#e0a94a' : '#6f7f8a', up[i] * k, n.t, id * 5);
    }
  }
}
