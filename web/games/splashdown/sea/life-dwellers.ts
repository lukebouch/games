// Who lives in the sea and what each does, drawn afresh every frame from the clock and a number of its own. None of
// them is told to anybody else, and none of them touches anybody.
import { cast, groundAt, overlaps, type World } from '../../../engine/world.ts';
import { hash } from '../../../engine/kit.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { LENGTH, type FishKind, type Shoals } from './life-fish.ts';
import type { Motes } from './life-motes.ts';
import { RAYS, angler, bell, crab, eel, octopus, puffer, pulse, ray, seahorse, trails, turtle } from './life-models.ts';
import { along, depthAt, free, roofed, round, type Round, type Want } from './life-paths.ts';

/**
 * What everything here is drawn with, and who is about to be kept clear of: one of these, changed in place every frame.
 */
export type Now = {
  /** Seconds, which stand still for those who asked for less motion, and since the last frame, which don't. */ t: number;
  dt: number;
  /** Where you look from. */ x: number;
  y: number;
  z: number;
  /** Everyone in the water near you, three numbers each, and how many there are. */ who: Float32Array;
  many: number;
  fish: Shoals;
  /** Boxes you can't see through, and those you can. */ solid: Boxes;
  soft: Boxes;
  motes: Motes;
  light(x: number, y: number, z: number, out: Float32Array): void;
  inView(x: number, y: number, z: number, r: number): boolean;
  /** Only water, `r` to every side and `h` up and down. Dear, so only for the few that ask. */ clear(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
  ): boolean;
  /** It has been startled into a cloud of ink. */ inked(x: number, y: number, z: number): void;
};
export type Dweller = {
  /** A ball that it is always in. */ x: number;
  y: number;
  z: number;
  r: number;
  /** How far off it can be seen. */ far: number;
  /** `k` is how much of its size it is at, so that it is never suddenly there. */ draw(n: Now, k: number): void;
  /** The light on it, looked up now and then. */ light: Float32Array;
};
/** One go at finding somewhere for something to live. Null if there was no room that time. */
export type Try = (w: World, go: number) => Dweller | null;

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const at = new Float32Array(8);
const push = new Float32Array(4);
const lights = () => new Float32Array([0, 0, 0, 1]);
/** Which way, and how hard, to get away from whoever is within `reach` of a place. */
function shy(n: Now, x: number, y: number, z: number, reach: number) {
  push.fill(0);
  for (let i = 0; i < n.many; i++) {
    const a = x - n.who[i * 3];
    const b = y - n.who[i * 3 + 1];
    const c = z - n.who[i * 3 + 2];
    const d = a * a + b * b + c * c;
    if (d >= reach * reach) continue;
    const l = Math.sqrt(d) || 0.01;
    const f = 1 - l / reach;
    push[0] += (a / l) * f;
    push[1] += (b / l) * f;
    push[2] += (c / l) * f;
    push[3] = Math.max(push[3], f);
  }
  return push[3] > 0;
}
const nearest = (n: Now, x: number, y: number, z: number) => {
  let d = Infinity;
  for (let i = 0; i < n.many; i++)
    d = Math.min(d, Math.hypot(x - n.who[i * 3], y - n.who[i * 3 + 1], z - n.who[i * 3 + 2]));
  return d;
};

// ---- Fish that go round together

export type Shoal = Want & {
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
  (o: Shoal): Try =>
  (w, go) => {
    const q = round(w, o, go);
    if (!q) return null;
    const { kind, n: many, speed, long, tight, size = 1, ball = false } = o;
    const far = o.far ?? 34;
    const light = lights();
    const l = LENGTH[kind] * size;
    const r = Float32Array.from({ length: many * 5 }, (_, i) => hash(i, o.seed, 311));
    const start = hash(o.seed, 5, 311) * q.long;
    return {
      x: q.x,
      y: q.y,
      z: q.z,
      r: q.r + 3,
      far,
      light,
      draw(n, k) {
        const lead = start + n.t * speed;
        for (let i = 0; i < many; i++) {
          const a = r[i * 5];
          const b = r[i * 5 + 1];
          const c = r[i * 5 + 2];
          const e = r[i * 5 + 3];
          const s = lead - a * long - 0.3 * sin(n.t * 0.5 + e * TAU);
          along(q, s, at);
          let hx = at[5];
          let hz = at[6];
          let climb = at[7] * 0.7;
          let roll = 0;
          const side = at[3];
          const up = at[4];
          const px = at[0];
          const py = at[1];
          const pz = at[2];
          const ring = Math.sqrt(b);
          let u: number;
          let v: number;
          let w2 = 0;
          if (ball) {
            // Round and round, those outside a little slower, all leaning in.
            const turn = c * TAU + (n.t * speed * 1.5) / (0.5 + ring);
            const R = ring * side * tight;
            u = cos(turn) * R;
            w2 = sin(turn) * R;
            v = (e - 0.5) * 2 * up * tight * Math.sqrt(1 - b * 0.8);
            const mx = -sin(turn);
            const mz = cos(turn);
            const X = -hz * mx + hx * mz;
            const Z = hx * mx + hz * mz;
            hx = X;
            hz = Z;
            climb = 0;
            roll = 0.5;
          } else {
            const turn = c * TAU + 0.35 * sin(n.t * 0.23 + c * 9);
            u = cos(turn) * ring * side * tight;
            v = sin(turn) * ring * up * tight;
          }
          let ox = -at[6] * u + at[5] * w2;
          let oz = at[5] * u + at[6] * w2;
          let oy = v;
          let beat = (n.t * (5 + speed * 3.4)) / Math.sqrt(l * 2.2) + e * TAU;
          if (shy(n, px + ox, py + oy, pz + oz, 3.4)) {
            // Out of the way, though never into a rock, and off in the direction they were pushed.
            const f = push[3] * 3.6;
            ox += push[0] * f;
            oy += push[1] * f * 0.7;
            oz += push[2] * f;
            const h = Math.hypot(hx + push[0] * 1.6, hz + push[2] * 1.6) || 1;
            hx = (hx + push[0] * 1.6) / h;
            hz = (hz + push[2] * 1.6) / h;
            beat += push[3] * 5;
            roll += push[3] * 0.5;
          }
          const m = Math.hypot(ox, oz);
          const room = Math.max(side, 0.05);
          if (m > room) {
            ox *= room / m;
            oz *= room / m;
          }
          oy = clamp(oy, -up, up);
          const x = px + ox;
          const y = py + oy;
          const z = pz + oz;
          const d = Math.hypot(x - n.x, y - n.y, z - n.z);
          const fade = clamp((far * (0.72 + 0.28 * e) - d) / 5, 0, 1) * k;
          if (fade <= 0.02) continue;
          n.fish.add(kind, x, y, z, hx, hz, climb, roll, size * (0.82 + 0.3 * b) * fade, beat, light, 0.86 + 0.24 * c);
        }
      },
    };
  };

// ---- Fish that keep to one place

/** A cloud of small fish over coral, or in it: they go in as you come up and out again once you have gone. */
export const cloud =
  (o: {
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
  }): Try =>
  (w, go) => {
    const h = (i: number) => hash(i, o.seed * 11 + go, 321);
    const a = h(1) * TAU;
    const d = o.exact === undefined ? o.r * Math.sqrt(h(2)) : 0;
    const X = o.x + cos(a) * d;
    const Z = o.z + sin(a) * d;
    const deep = depthAt(w, X, Z);
    const bed = groundAt(w, X, Z);
    if (deep < 2) return null;
    let base = o.exact ?? -Infinity;
    // The top of whatever stands there, if anything does.
    if (o.exact === undefined) {
      for (let y = bed; y < bed + deep - 1.5; y += 0.5) {
        if (overlaps(w, X - 0.3, y, Z - 0.3, X + 0.3, y + 0.4, Z + 0.3) && y > bed + 0.2) base = y + 0.45;
      }
    }
    if (base === -Infinity) return null;
    const y = base + o.high;
    if (!free(w, X, y, Z, o.wide * 0.7, o.high * 0.55)) return null;
    const { kind, n: many, size = 1 } = o;
    const far = o.far ?? 26;
    const light = lights();
    const r = Float32Array.from({ length: many * 5 }, (_, i) => hash(i, o.seed, 322));
    const l = LENGTH[kind] * size;
    const facing = h(3) * TAU;
    let fear = 0;
    return {
      x: X,
      y,
      z: Z,
      r: o.wide + 1,
      far,
      light,
      draw(n, k) {
        const d0 = nearest(n, X, y, Z);
        const scare = d0 < 1.5 + o.wide ? 1 : 0;
        fear += (scare - fear) * Math.min(1, n.dt * (scare ? 5 : 0.6));
        const flow = facing + 0.5 * sin(n.t * 0.13);
        for (let i = 0; i < many; i++) {
          const a = r[i * 5];
          const b = r[i * 5 + 1];
          const c = r[i * 5 + 2];
          const e = r[i * 5 + 3];
          const g = clamp(fear * 1.5 - c * 0.5, 0, 1);
          const own = a * TAU;
          const R = o.wide * 0.7 * Math.sqrt(b);
          const wx = 0.22 * sin(n.t * (0.7 + e) + a * 9);
          const wz = 0.22 * sin(n.t * (0.6 + c) + b * 9);
          const wy = 0.16 * sin(n.t * (0.9 + b) + e * 9);
          const x = X + (cos(own) * R + wx) * (1 - 0.6 * g);
          const z = Z + (sin(own) * R + wz) * (1 - 0.6 * g);
          const yy = y + ((c - 0.45) * o.high * 0.95 + wy) * (1 - g) - (o.high - 0.1) * g;
          const d = Math.hypot(x - n.x, yy - n.y, z - n.z);
          const fade = clamp((far * (0.7 + 0.3 * e) - d) / 4, 0, 1) * k;
          if (fade <= 0.02) continue;
          const face = flow + 0.9 * sin(n.t * (0.24 + 0.2 * e) + c * 9) + (e > 0.75 ? 2.4 : 0);
          n.fish.add(
            kind,
            x,
            yy,
            z,
            cos(face),
            sin(face),
            -0.5 * (g > 0.05 && g < 0.95 ? 1 : 0),
            0,
            size * (0.75 + 0.35 * c) * fade,
            (n.t * (6 + 9 * g)) / Math.sqrt(l * 2) + a * TAU,
            light,
            0.86 + 0.24 * b,
          );
        }
      },
    };
  };

// ---- The bigger ones

/**
 * How far the nose is up or down there: some of how steeply the round climbs, or a fat fish would stand on its head.
 */
const pitch = () => clamp(Math.atan(at[7]) * 0.8, -0.5, 0.5);
/**
 * Sets the pencil down where a round has got to, nose along it, leaning into its turns, and gives the light there.
 * `off` is how far it has gone round whoever is in its way, kept from frame to frame so that it does so smoothly, three
 * numbers for each that goes.
 */
function ride(n: Now, q: Round, s: number, size: number, lean: number, light: Float32Array, off: Float32Array, i = 0) {
  along(q, s + 1.2, at);
  const nx = at[5];
  const nz = at[6];
  along(q, s, at);
  const turn = at[5] * nz - at[6] * nx;
  const reach = 1.6 + 1.5 * size;
  const o = i * 3;
  const ease = Math.min(1, n.dt * 3.5);
  let x = 0;
  let y = 0;
  let z = 0;
  if (shy(n, at[0] + off[o] * 0.5, at[1] + off[o + 1] * 0.5, at[2] + off[o + 2] * 0.5, reach)) {
    // Off to a side, over or under, as far as is needed if the water there is clear, and otherwise only as far as there
    // is known to be room.
    const f = ((reach * push[3]) / (Math.hypot(push[0], push[1], push[2]) || 1)) * 1.3;
    x = push[0] * f;
    y = push[1] * f * 0.8;
    z = push[2] * f;
    if (!n.clear(at[0] + x, at[1] + y, at[2] + z, 0.5 * size, 0.25 * size)) {
      const m = Math.min(1, at[3] / (Math.hypot(x, z) || 1));
      x *= m;
      z *= m;
      y = clamp(y, -at[4], at[4]);
    }
  }
  off[o] += (x - off[o]) * ease;
  off[o + 1] += (y - off[o + 1]) * ease;
  off[o + 2] += (z - off[o + 2]) * ease;
  at[0] += off[o];
  at[1] += off[o + 1];
  at[2] += off[o + 2];
  n.solid.light = light;
  return n.solid.rig
    .reset()
    .move(at[0], at[1], at[2])
    .ry(Math.atan2(-at[5], -at[6]))
    .rx(pitch())
    .rz(clamp(-turn * lean, -0.7, 0.7))
    .scale(size);
}
export const glider =
  (o: Want & { is: keyof typeof RAYS; size: number; speed: number; n?: number; far?: number }): Try =>
  (w, go) => {
    const q = round(w, o, go);
    if (!q) return null;
    const light = lights();
    const many = o.n ?? 1;
    const off = new Float32Array(many * 3);
    const start = hash(o.seed, 9, 331) * q.long;
    return {
      x: q.x,
      y: q.y,
      z: q.z,
      r: q.r + o.size * 1.5,
      far: o.far ?? 40,
      light,
      draw(n, k) {
        for (let i = 0; i < many; i++) {
          const r = ride(
            n,
            q,
            start + n.t * o.speed - i * o.size * 2.4,
            o.size * k * (1 - 0.08 * i),
            2.6,
            light,
            off,
            i,
          );
          ray(r, RAYS[o.is], n.t * (o.is === 'manta' ? 0.45 : 0.8) + i * 0.7 + o.seed, o.is === 'manta');
        }
      },
    };
  };
export const paddler =
  (o: Want & { size: number; speed: number }): Try =>
  (w, go) => {
    const q = round(w, o, go);
    if (!q) return null;
    const light = lights();
    const off = new Float32Array(3);
    const start = hash(o.seed, 9, 332) * q.long;
    return {
      x: q.x,
      y: q.y,
      z: q.z,
      r: q.r + 1.5,
      far: 38,
      light,
      draw(n, k) {
        turtle(ride(n, q, start + n.t * o.speed, o.size * k, 2, light, off), n.t + o.seed);
      },
    };
  };
/** From somewhere dark, with its lamp out in front. */
export const lamplit =
  (o: Want & { speed: number }): Try =>
  (w, go) => {
    const q = round(w, o, go);
    if (!q) return null;
    const light = lights();
    const off = new Float32Array(3);
    const start = hash(o.seed, 9, 333) * q.long;
    return {
      x: q.x,
      y: q.y,
      z: q.z,
      r: q.r + 1,
      far: 28,
      light,
      draw(n, k) {
        const d = nearest(n, q.x, q.y, q.z);
        const s = start + n.t * o.speed;
        angler(ride(n, q, s, k, 2, light, off), n.t, d < q.r + 3 ? 0.8 : 0.2 + 0.2 * sin(n.t * 0.8));
        // The lamp is on the end of the rod, whichever way that tips.
        const p = pitch();
        const out = (0.64 * cos(p) - 0.55 * sin(p)) * k;
        const x = at[0] + at[5] * out;
        const y = at[1] + (0.64 * sin(p) + 0.55 * cos(p)) * k;
        const z = at[2] + at[6] * out;
        n.motes.add(x, y, z, 0.11 * k, 0.11 * k, 0.75, 1, 0.86, 0.5 + 0.12 * sin(n.t * 3), 0);
        n.motes.add(x, y, z, 0.26 * k, 0.26 * k, 0.2, 0.75, 0.6, 0.4, 0);
      },
    };
  };
export const worrier =
  (o: Want): Try =>
  (w, go) => {
    const q = round(w, o, go);
    if (!q) return null;
    const light = lights();
    const off = new Float32Array(3);
    const start = hash(o.seed, 9, 334) * q.long;
    let big = 0;
    let s = start;
    let was = 0;
    return {
      x: q.x,
      y: q.y,
      z: q.z,
      r: q.r + 1,
      far: 24,
      light,
      draw(n, k) {
        along(q, s, at);
        const d = nearest(n, at[0], at[1], at[2]);
        const want = d < 2.8 ? 1 : 0;
        big += (want - big) * Math.min(1, n.dt * (want ? 9 : 0.5));
        s += (n.t - was) * 0.5 * (1 - big) * (was ? 1 : 0);
        was = n.t;
        puffer(ride(n, q, s, k, 1, light, off).rz(big * 0.25 * sin(n.t * 3)), n.t, big);
      },
    };
  };

const JELLIES: [string, string, string][] = [
  ['#ff9fd8', '#ff5fb4', '#ffd6f2'],
  ['#8fd3ff', '#4a9dff', '#d8f4ff'],
  ['#c8a2ff', '#8f5cff', '#f0dcff'],
  ['#8ffff0', '#2fd9c4', '#dcfff8'],
];
/** Jellyfish hung in the water, each going up as it squeezes and sinking again, with a light in it. */
export const jellies =
  (o: {
    x: number;
    z: number;
    r: number;
    n: number;
    seed: number;
    size?: number;
    low?: number;
    /** Only where there is nothing overhead. */ open?: boolean;
  }): Try =>
  (w, go) => {
    const all: number[] = [];
    /** How far aside each can be washed. */ const room: number[] = [];
    const h = (i: number) => hash(i, o.seed + go * 31, 341);
    for (let i = 0; i < o.n * 2 && all.length < o.n * 5; i++) {
      const a = h(i) * TAU;
      const d = o.r * Math.sqrt(h(i + 40));
      const x = o.x + cos(a) * d;
      const z = o.z + sin(a) * d;
      const deep = depthAt(w, x, z);
      const size = (o.size ?? 1) * (0.55 + 0.75 * h(i + 80));
      if (deep < 3.5 * size + 0.8 || (o.open && roofed(w, x, z))) continue;
      const y = groundAt(w, x, z) + (o.low ?? 2.4) * size + (deep - 3.4 * size - 0.6) * h(i + 120) * 0.85;
      if (free(w, x, y - 0.4 * size, z, 0.7 * size, 1.5 * size)) {
        all.push(x, y, z, size, h(i + 160));
        room.push(free(w, x, y - 0.4 * size, z, 0.7 * size + 1.3, 1.5 * size) ? 1.3 : 0.25);
      }
    }
    if (all.length < 5) return null;
    const c = JELLIES[Math.floor(hash(o.seed, 1, 342) * 4)];
    const y = all.reduce((a, q, i) => a + (i % 5 === 1 ? q : 0), 0) / (all.length / 5);
    const light = lights();
    const glow = new Float32Array([0.42, 0.42, 0.42, 0.25]);
    const core = new Float32Array([0.5, 0.5, 0.5, 0]);
    return {
      x: o.x,
      y,
      z: o.z,
      r: o.r + 3,
      far: 40,
      light,
      draw(n, k) {
        for (let i = 0; i < all.length; i += 5) {
          const id = all[i + 4];
          const size = all[i + 3];
          const t = (n.t * (0.34 + 0.16 * id)) / Math.sqrt(size) + id * 7;
          const shut = pulse(t);
          let x = all[i] + 0.3 * sin(n.t * 0.2 + id * 9);
          let z = all[i + 2] + 0.3 * cos(n.t * 0.17 + id * 7);
          const yy = all[i + 1] + 0.35 * size * sin(n.t * 0.21 + id * 20) + 0.12 * size * shut;
          const d = Math.hypot(x - n.x, yy - n.y, z - n.z);
          const s = size * k * clamp((38 - d) / 6, 0, 1);
          if (s < 0.03) continue;
          // Whoever swims up to one washes it aside.
          if (shy(n, x, yy - 0.5 * size, z, 1.5 + size)) {
            const f = Math.min(room[i / 5], 1.7 * push[3]) / Math.max(Math.hypot(push[0], push[2]), 0.35 * push[3]);
            x += push[0] * f;
            z += push[2] * f;
          }
          n.soft.light = glow;
          bell(
            n.soft.rig
              .reset()
              .move(x, yy, z)
              .ry(id * 9 + n.t * 0.1)
              .rz(0.12 * sin(n.t * 0.3 + id * 5))
              .scale(s),
            c[0],
            c[1],
            shut,
          );
          n.solid.light = core;
          trails(
            n.solid.rig
              .reset()
              .move(x, yy, z)
              .ry(id * 9 + n.t * 0.1)
              .rz(0.12 * sin(n.t * 0.3 + id * 5))
              .scale(s),
            c[1],
            c[2],
            n.t + id * 30,
            shut,
            d < 18 ? 8 : 4,
          );
        }
      },
    };
  };

const STEEDS: [string, string][] = [
  ['#ffb13d', '#fff0c2'],
  ['#ff7f9e', '#ffe0ea'],
  ['#b7d84a', '#f3fbd0'],
  ['#9d7bff', '#e8ddff'],
];
/** A few sea horses holding still in the weed. */
export const steeds =
  (o: { x: number; z: number; r: number; n: number; seed: number }): Try =>
  (w, go) => {
    const all: number[] = [];
    const h = (i: number) => hash(i, o.seed + go * 31, 351);
    for (let i = 0; i < o.n * 3 && all.length < o.n * 5; i++) {
      const a = h(i) * TAU;
      const d = o.r * Math.sqrt(h(i + 40));
      const x = o.x + cos(a) * d;
      const z = o.z + sin(a) * d;
      const y = groundAt(w, x, z) + 0.8 + 1.1 * h(i + 80);
      if (depthAt(w, x, z) > 2.8 && free(w, x, y, z, 0.35, 0.5)) all.push(x, y, z, h(i + 120), 0.9 + 0.5 * h(i + 160));
    }
    if (!all.length) return null;
    const light = lights();
    return {
      x: o.x,
      y: all[1],
      z: o.z,
      r: o.r + 1.5,
      far: 20,
      light,
      draw(n, k) {
        n.solid.light = light;
        for (let i = 0; i < all.length; i += 5) {
          const id = all[i + 3];
          const c = STEEDS[Math.floor(id * 4)];
          seahorse(
            n.solid.rig
              .reset()
              .move(all[i] + 0.12 * sin(n.t * 0.5 + id * 9), all[i + 1] + 0.14 * sin(n.t * 0.8 + id * 7), all[i + 2])
              .ry(id * TAU + 0.5 * sin(n.t * 0.2 + id * 5))
              .scale(all[i + 4] * k),
            c[0],
            c[1],
            n.t + id * 9,
          );
        }
      },
    };
  };

/** Eels standing up out of the sand in a crowd, all facing the flow. They go down into it as you come. */
export const eels =
  (o: { x: number; z: number; seed: number }): Try =>
  (w, go) => {
    const all: number[] = [];
    const h = (i: number) => hash(i, o.seed + go * 31, 361);
    const X = o.x + (h(200) - 0.5) * 12;
    const Z = o.z + (h(201) - 0.5) * 12;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4;
      const d = 0.55 * Math.sqrt(i + 0.4);
      const x = X + cos(a) * d + 0.2 * (h(i) - 0.5);
      const z = Z + sin(a) * d + 0.2 * (h(i + 40) - 0.5);
      const y = groundAt(w, x, z);
      if (depthAt(w, x, z) > 2.5 && free(w, x, y + 0.6, z, 0.12, 0.5) && !roofed(w, x, z)) all.push(x, y, z, h(i + 80));
    }
    if (all.length < 48) return null;
    const light = lights();
    const up = new Float32Array(all.length / 4);
    const face = h(202) * TAU;
    const y = all[1] + 0.4;
    return {
      x: X,
      y,
      z: Z,
      r: 3.4,
      far: 24,
      light,
      draw(n, k) {
        n.solid.light = light;
        for (let i = 0; i < up.length; i++) {
          const id = all[i * 4 + 3];
          const d = nearest(n, all[i * 4], y, all[i * 4 + 2]);
          const want = d < 3.6 + 2 * id ? 0 : 0.5 + 0.45 * id;
          up[i] += (want - up[i]) * Math.min(1, n.dt * (want ? 0.7 + id : 7));
          eel(
            n.solid.rig
              .reset()
              .move(all[i * 4], all[i * 4 + 1] - 0.03, all[i * 4 + 2])
              .ry(face),
            id > 0.5 ? '#e0a94a' : '#6f7f8a',
            up[i] * k,
            n.t,
            id * 5,
          );
        }
      },
    };
  };

const SHELLS: [string, string][] = [
  ['#f0563b', '#ffb38a'],
  ['#e88a2e', '#ffe0a0'],
  ['#4f7fd6', '#c9ddff'],
  ['#f4efe6', '#ffffff'],
];
/** A crab with a bit of flat sand of its own to go to and fro on, sideways. */
export const scuttler =
  (o: { x: number; z: number; r: number; seed: number; pale?: boolean }): Try =>
  (w, go) => {
    const h = (i: number) => hash(i, o.seed + go * 31, 371);
    const a = h(1) * TAU;
    const d = o.r * Math.sqrt(h(2));
    const x = o.x + cos(a) * d;
    const z = o.z + sin(a) * d;
    const y = groundAt(w, x, z);
    const b = h(3) * TAU;
    const l = 1.1 + 1.3 * h(4);
    const dx = cos(b);
    const dz = sin(b);
    if (depthAt(w, x, z) < 1) return null;
    for (let s = -l; s <= l; s += 0.4) {
      if (
        Math.abs(groundAt(w, x + dx * s, z + dz * s) - y) > 0.01 ||
        !free(w, x + dx * s, y + 0.4, z + dz * s, 0.3, 0.3)
      )
        return null;
    }
    const light = lights();
    const id = h(5);
    const c = o.pale ? SHELLS[3] : SHELLS[Math.floor(id * 3)];
    const size = 0.55 + 0.45 * h(6);
    let up = 0;
    return {
      x,
      y: y + 0.3,
      z,
      r: l + 0.6,
      far: 22,
      light,
      draw(n, k) {
        // Off for a bit, still for a bit, and back.
        const u = n.t * 0.16 + id * 9;
        const i = Math.floor(u);
        const f = clamp((u - i) * 2.4, 0, 1);
        const go2 = f * f * (3 - 2 * f);
        const s = l * ((i & 1 ? 1 - go2 : go2) * 2 - 1);
        const near = nearest(n, x + dx * s, y, z + dz * s) < 2.6 ? 1 : 0;
        up += (near - up) * Math.min(1, n.dt * 7);
        n.solid.light = light;
        crab(
          n.solid.rig
            .reset()
            .move(x + dx * s, y + 0.02, z + dz * s)
            .ry(-b)
            .scale(size * k),
          c[0],
          c[1],
          f < 1 ? s * 11 : 0,
          0.15 + 0.75 * up + (f >= 1 ? 0.2 * Math.max(0, sin(n.t * 3 + id * 9)) : 0),
        );
      },
    };
  };

const COATS: [string, string][] = [
  ['#d2603a', '#f2a07a'],
  ['#8e4f9e', '#d49be0'],
  ['#c98f3f', '#f0cd8c'],
];
/** An octopus on the bed. Come close and it is off in a cloud of ink. It comes back when nobody is about. */
export const lurker =
  (o: { x: number; z: number; r: number; seed: number }): Try =>
  (w, go) => {
    const h = (i: number) => hash(i, o.seed + go * 31, 381);
    const a = h(1) * TAU;
    const d = o.r * Math.sqrt(h(2));
    const x = o.x + cos(a) * d;
    const z = o.z + sin(a) * d;
    const y = groundAt(w, x, z);
    const size = 0.9 + 0.4 * h(3);
    if (depthAt(w, x, z) < 3 || !free(w, x, y + 0.65, z, 0.55, 0.55)) return null;
    const light = lights();
    const c = COATS[Math.floor(h(4) * 3)];
    const face = h(5) * TAU;
    const dir = { x: 0, y: 0, z: 0, l: 0 };
    let gone = -1;
    let back = 1;
    return {
      x,
      y: y + 0.6,
      z,
      r: 7,
      far: 26,
      light,
      draw(n, k) {
        const near = nearest(n, x, y + 0.5, z);
        if (gone < 0 && near < 3.8 && back > 0.9) {
          shy(n, x, y + 0.5, z, 6);
          const m = Math.hypot(push[0], push[2]) || 1;
          dir.x = (push[0] / m) * 0.86;
          dir.z = (push[2] / m) * 0.86;
          dir.y = 0.5;
          const hit = cast(w, x, y + 0.7, z, dir.x, dir.y, dir.z, 7);
          dir.l = Math.max(0.3, Math.min((hit?.dist ?? 7) - 0.8, (depthAt(w, x, z) - 1.6) / dir.y, 6));
          gone = 0;
          n.inked(x, y + 0.6, z);
        }
        if (gone >= 0) {
          gone += n.dt;
          const u = gone / 1.1;
          const e = 1 - (1 - Math.min(1, u)) ** 3;
          if (u < 1) {
            n.solid.light = light;
            octopus(
              n.solid.rig
                .reset()
                .move(x + dir.x * dir.l * e, y + dir.y * dir.l * e, z + dir.z * dir.l * e)
                .ry(Math.atan2(dir.x, dir.z))
                .scale(size * k * clamp((1 - u) * 3, 0, 1)),
              c[1],
              '#fff1e6',
              n.t + gone * 5,
              Math.min(1, gone * 6),
            );
          }
          // The cloud spreads and thins.
          if (gone < 5) {
            n.soft.light = light;
            const v = gone / 5;
            for (let i = 0; i < 16; i++) {
              const a = i * 2.4 + gone * 0.2;
              const q = 1 - (2 * (i + 0.5)) / 16;
              const m = Math.sqrt(1 - q * q);
              const R = (0.35 + 1.7 * Math.sqrt(v)) * (0.6 + 0.4 * h(i + 20));
              const s = (0.5 + 0.9 * h(i + 40)) * Math.min(1, gone * 6) * (1 - v) ** 0.7 * k;
              n.soft.rig
                .reset()
                .move(
                  x + dir.x * 0.8 + cos(a) * m * R,
                  y + 0.8 + q * R * 0.6 + v * 0.5,
                  z + dir.z * 0.8 + sin(a) * m * R,
                )
                .ry(a)
                .rx(a * 0.7)
                .box(s, s, s, i % 3 ? '#231c33' : '#3a2d52');
            }
          }
          if (gone > 14 && near > 9) {
            gone = -1;
            back = 0;
          }
        } else {
          back = Math.min(1, back + n.dt * 0.8);
          n.solid.light = light;
          octopus(
            n.solid.rig
              .reset()
              .move(x, y, z)
              .ry(face + 0.3 * sin(n.t * 0.2))
              .scale(size * k * back),
            c[0],
            c[1],
            n.t + o.seed,
            0,
          );
        }
      },
    };
  };
