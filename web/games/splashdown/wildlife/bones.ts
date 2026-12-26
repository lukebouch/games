// How animals are put together and move: legs that plant their feet and step up onto things, necks that reach down,
// wings that fold, and paint that stays where it landed. What each kind looks like is in beasts.ts, small.ts and
// fowl.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Kind as Find } from '../gear.ts';

/** What a model needs to know of the animal it draws. One is filled in over and over (show.ts). */
export type Pose = {
  /** Its number, so that no two keep time with each other, and what it is in its herd. */ n: number;
  look: number;
  /** As in way.ts At: what it is doing and for how long it has been, how fast it goes, and metres along its way. */ act: number;
  rest: number;
  v: number;
  s: number;
  off: number;
  /** Seconds, for whatever only has to go on moving. */ t: number;
  /** 0 walks, 1 trots, 2 gallops; and how much of a stride it takes, 0 standing to 1. */ gait: number;
  go: number;
  /** Eased, 0 to 1: head to the ground, lying down, staring at somebody, about to charge, wings open. */ down: number;
  lie: number;
  alert: number;
  warn: number;
  spread: number;
  /** How far its head is turned to the left, and how far it leans into a turn, in radians. */ turn: number;
  lean: number;
  /** How steeply it climbs, in radians. */ climb: number;
  /** How high the ground is under a spot beside it, `z` behind it and `x` to its right, over where it is drawn from. */ floor(
    x: number,
    z: number,
  ): number;
  /** How much of it is under water, in metres. */ wet: number;
  /** The paint on it, as herds.ts packs it, and the colour of each number. */ coat: readonly number[];
  paint(c: number): string;
  /** What it is carrying off. */ load: Find | null;
  /** 0 near by, 1 a way off, 2 far away. */ far: number;
  /** How steeply its body slopes, in radians, for one that is told that rather than going by its feet, and what is on its back, drawn from between its hips. */ tilt?: number;
  tack?(r: Rig, p: Pose): void;
};
export const INK = '#23233a';
export const GLINT = '#ffffff';
export const SIDES = [-1, 1] as const;
const TAU = Math.PI * 2;
export const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/**
 * Now and then, by the clock: 1 for `long` seconds out of about every `each`, and never at the same time as another.
 */
export const nowAndThen = (p: Pose, each: number, long: number, k = 0) => {
  const u = (p.t + p.n * 7.31 + k * 3.7) % each;
  return u < long ? Math.sin((u / long) * Math.PI) : 0;
};

/**
 * A box of a body: wide, high, long, its colour, and where its middle is. The last is the furthest `far` it is drawn
 * at, everywhere if left out.
 */
export type Block = readonly [
  w: number,
  h: number,
  d: number,
  c: string,
  x: number,
  y: number,
  z: number,
  far?: number,
];
export function blocks(r: Rig, all: readonly Block[], far: number) {
  for (const b of all) {
    if (far <= (b[7] ?? 2)) r.box(b[0], b[1], b[2], b[3], b[4], b[5], b[6]);
  }
}

// ---- Paint
/**
 * Draws the paint on it over `skin`, the blocks a ball meets, whose places are from `base` metres over the ground.
 * `size` is how long, wide and high the kind is, and `blob` how big a splat of it is.
 */
export function coat(
  r: Rig,
  p: Pose,
  skin: readonly Block[],
  base: number,
  size: readonly [number, number, number],
  blob = Math.min(0.4, 0.03 + 0.2 * size[2]),
) {
  const a = blob * (p.far ? 1.25 : 1);
  for (let i = 0; i < p.coat.length; i++) {
    const n = p.coat[i];
    const side = (n >> 5) & 7;
    const u = (((n >> 8) & 15) / 15 - 0.5) * 0.92;
    const v = (((n >> 12) & 15) / 15 - 0.5) * 0.92;
    const c = p.paint(n & 31);
    const flat = side === 2 ? 1 : side > 2 ? 2 : 0;
    const way = side === 0 || side === 4 ? -1 : 1;
    // Where it is on the two of its axes that lie in the side it hit.
    let x = flat === 1 ? v * size[1] : 0;
    let y = (v + 0.5) * size[2] - base;
    let z = u * size[0];
    let best = Infinity;
    let out = 0;
    let hit: Block | null = null;
    if (flat === 2) x = (((i * 0.37) % 1) - 0.5) * size[1] * 0.6;
    for (const b of skin) {
      const ox = Math.max(0, Math.abs(x - b[4]) - b[0] / 2);
      const oy = Math.max(0, Math.abs(y - b[5]) - b[1] / 2);
      const oz = Math.max(0, Math.abs(z - b[6]) - b[2] / 2);
      const off = flat === 0 ? oy + oz : flat === 1 ? ox + oz : ox + oy;
      const face = flat === 0 ? way * b[4] + b[0] / 2 : flat === 1 ? b[5] + b[1] / 2 : way * b[6] + b[2] / 2;
      if (off < best - 1e-6 || (off <= best + 1e-6 && face > out)) {
        best = off;
        out = face;
        hit = b;
      }
    }
    if (!hit) return;
    const inside = (at: number, mid: number, half: number) => Math.max(mid - half, Math.min(mid + half, at));
    x = inside(x, hit[4], Math.max(0, hit[0] / 2 - a * 0.4));
    y = inside(y, hit[5], Math.max(0, hit[1] / 2 - a * 0.4));
    z = inside(z, hit[6], Math.max(0, hit[2] / 2 - a * 0.4));
    // A blob, longer one way than the other, with a drop flung off it and a run down the side. Each lies a hair over
    // the last, so that none fight.
    const k = 0.8 + ((n * 13) % 7) / 14;
    const f = i % 2 ? 1 : -1;
    const on = 0.024 + (i % 5) * 0.007;
    const daub = (w: number, h: number, t: number, du: number, dv: number) => {
      if (flat === 0) r.box(t * 2, h, w, c, way * out, y + dv, z + du);
      else if (flat === 1) r.box(h, t * 2, w, c, x + dv, out, z + du);
      else r.box(w, h, t * 2, c, x + du, y + dv, way * out);
    };
    daub(a * k * 1.2, a * k * 0.86, on, 0, 0);
    if (p.far) continue;
    daub(a * k * 0.8, a * k * 1.24, on + 0.003, a * 0.06 * f, 0);
    if (i % 3) daub(a * k * 0.3, a * k * 0.3, on, a * 0.86 * f, a * 0.52);
    if (flat !== 1 && i % 2) daub(a * 0.22, a * k * 0.8, on + 0.004, a * -0.24 * f, a * -0.7);
  }
}

// ---- Legs
/**
 * Where in a stride each foot comes down: front left and right, hind left and right, for a walk, a trot, a gallop and a
 * bound.
 */
const BEATS = [
  [0.25, 0.75, 0, 0.5],
  [0, 0.5, 0.5, 0],
  [0.5, 0.62, 0, 0.12],
  [0.5, 0.56, 0, 0.05],
] as const;
/**
 * How much of a stride each foot is on the ground, and how long a stride is for each metre of leg, and for each metre a
 * second.
 */
const DUTY = [0.62, 0.46, 0.28, 0.24];
const LONG = [1.95, 2.5, 4.2, 5];
const FAST = [0, 0.05, 0.14, 0.18];
/** How far it goes in one stride, in metres, `hip` being how long its legs are. */
export const strideOf = (hip: number, v: number, beat: number) => hip * LONG[beat] + v * FAST[beat];
/** How far its body is up over where it stands, in metres, and how far it rocks back, in radians, `round` a stride. */
export const rocking = { y: 0, back: 0 };
export function rock(p: Pose, hip: number, beat: number, round: number, bound = 0) {
  rocking.y =
    (beat === 3
      ? bound * Math.max(0, Math.sin(round + 0.7))
      : beat === 2
        ? 0.09 * hip * Math.sin(round + 0.7)
        : 0.018 * hip * Math.sin(round * 2)) * p.go;
  rocking.back = beat > 1 ? 0.13 * Math.sin(round + 2.2) * p.go : 0;
}
/** One foot of a stride: how far behind its hip it is, and how high off the ground under it, whatever that is. */
const step = { z: 0, y: 0, up: 0 };
/** `hip` is how long its legs are, `x`, `z` where its hip is, and `beat` which of BEATS it keeps. */
export function stride(p: Pose, hip: number, x: number, z: number, i: number, beat: number, lift: number) {
  const long = strideOf(hip, p.v, beat);
  const duty = DUTY[beat];
  const at = (((p.s / long + BEATS[beat][i]) % 1) + 1) % 1;
  const reach = ((duty * long) / 2) * p.go;
  if (at < duty || p.go < 0.02) {
    step.z = reach * ((at / duty) * 2 - 1) * (p.go < 0.02 ? 0 : 1);
    step.y = p.floor(x, z + step.z);
    step.up = 0;
    return step;
  }
  const u = (at - duty) / (1 - duty);
  const left = z + reach + u * (long * p.go - 2 * reach);
  const lands = z - reach - (1 - u) * (long * p.go - 2 * reach);
  const k = u * u * (3 - 2 * u);
  step.z = mix(reach, -reach, k);
  step.up = Math.sin(u * Math.PI) * lift * hip * p.go;
  step.y = mix(p.floor(x, left), p.floor(x, lands), k);
  return step;
}
/** Where the last leg drawn ended, as it only reaches so far. */
const end = { y: 0, z: 0 };
/** A leg in two parts from a hip to a foot, its joint bent the way of `bend`: -1 forward, 1 back. */
export function leg(
  r: Rig,
  x: number,
  hy: number,
  hz: number,
  fy: number,
  fz: number,
  long: number,
  bend: number,
  t: number,
  thin: number,
  upper: string,
  lower: string,
  half = 0.5,
  haunch: string | null = null,
  big = 1.6,
) {
  const y = fy - hy;
  const z = fz - hz;
  const a = long * half;
  const b = long - a;
  const d = Math.min(Math.hypot(y, z) || 0.001, long * 0.999);
  const l = Math.hypot(y, z) || 0.001;
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along)) * bend;
  const uy = y / l;
  const uz = z / l;
  // Square to the way down, on the side it bends to.
  const ky = hy + uy * along + uz * out;
  const kz = hz + uz * along - uy * out;
  end.y = hy + uy * d;
  end.z = hz + uz * d;
  r.limb(x, hy, hz, x, ky, kz, t, upper).limb(x, ky, kz, x, end.y, end.z, thin, lower);
  if (haunch) r.limb(x, hy + long * 0.12, hz, x, mix(hy, ky, 0.55), mix(hz, kz, 0.55), t * big, haunch);
}

export type Bones = {
  /** How high its hips are, how far ahead of its middle and behind it, and how far out its legs are. */ hip: number;
  fore: number;
  hind: number;
  out: number;
  /** How thick its legs are, above and below, and its hooves or paws: high and long. */ thick: number;
  thin: number;
  hoof: readonly [h: number, d: number];
  /** The colours of its legs above and below, and of its feet. */ legs: readonly [string, string, string];
  /** Where its neck leaves the body, from between its hips, how long it is, how steeply it holds it, and how thick and what colour it is. */ neck: {
    y: number;
    z: number;
    long: number;
    up: number;
    w: number;
    h: number;
    c: string;
  };
  /** What colour its thighs are, and how much thicker than its legs. */ haunch?: readonly [string, number];
  /** How much of its height it sinks when it lies down. */ low?: number;
  /** It bounds rather than gallops, this many metres up. */ bound?: number;
  /** It rears up before it charges. */ rears?: true;
  /** What of it is painted by a ball. */ skin: readonly Block[];
  size: readonly [number, number, number];
  /** The rest of its body, its head from where the neck ends, and its tail from between its hips, `y` and `z` first. */ trim?: readonly Block[];
  head(r: Rig, p: Pose): void;
  tail?(r: Rig, p: Pose): void;
  extra?(r: Rig, p: Pose): void;
  /** What grows along its neck, which goes `long` that way from the rig. */ mane?(r: Rig, long: number, p: Pose): void;
};
const FZ = [0, 0, 0, 0];
const FY = [0, 0, 0, 0];
const FU = [0, 0, 0, 0];
/** Anything on four legs, from a rabbit to a bison, standing at the rig's place and facing the way it does. */
export function beast(r: Rig, p: Pose, b: Bones) {
  const beat = p.gait === 2 && b.bound ? 3 : p.gait;
  const long = b.hip * 1.03;
  const air = p.off > 0;
  for (let i = 0; i < 4; i++) {
    const x = i & 1 ? b.out : -b.out;
    const z = i < 2 ? -b.fore : b.hind;
    if (air) {
      FZ[i] = (i < 2 ? -0.45 : 0.5) * b.hip;
      FY[i] = b.hip * 0.3;
      FU[i] = 0;
      continue;
    }
    const f = stride(p, b.hip, x, z, i, beat, beat > 1 ? 0.45 : 0.24);
    FZ[i] = f.z;
    FY[i] = f.y;
    FU[i] = f.up;
  }
  // Pawing the ground: one front foot reaches out and scrapes back.
  const paw = p.warn > 0.2 && p.off === 0 ? (p.rest * 1.7) % 1 : -1;
  if (paw >= 0) {
    FZ[0] =
      (paw < 0.35 ? mix(0.3, -0.42, paw / 0.35) : mix(-0.42, 0.3, (paw - 0.35) / 0.4 > 1 ? 1 : (paw - 0.35) / 0.4)) *
      b.hip;
    FU[0] = paw < 0.35 ? Math.sin((paw / 0.35) * Math.PI) * 0.3 * b.hip : 0;
  }
  const front = (FY[0] + FY[1]) / 2;
  const back = (FY[2] + FY[3]) / 2;
  const round = (p.s / strideOf(b.hip, p.v, beat)) * TAU;
  const rear = b.rears && p.act === 4 ? clamp01(p.rest * 5) * clamp01((0.85 - p.rest) * 4) : 0;
  rock(p, b.hip, beat, round, b.bound);
  let pitch =
    (p.tilt ?? Math.atan2(front - back, b.fore + b.hind) * 0.85) +
    rocking.back -
    p.down * 0.09 -
    p.warn * 0.11 +
    (air ? p.climb : 0);
  const breath = p.go < 0.1 ? Math.sin(p.t * 1.7 + p.n) * 0.006 * b.hip : 0;
  let y = (p.tilt === undefined ? (front + back) / 2 : 0) + b.hip * (1 - p.lie * (b.low ?? 0.62)) + rocking.y + breath;
  let z0 = 0;
  if (rear) {
    pitch += rear * 1.02;
    y += Math.sin(rear * 1.02) * b.hind;
    z0 = (1 - Math.cos(rear * 1.02)) * b.hind * 0.6;
  }
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  if (p.lie > 0.55) {
    // Folded under it.
    for (const s of SIDES) {
      r.box(b.thick * 1.2, b.thick, b.hip * 0.62, b.legs[1], s * b.out * 1.15, y - b.hip * 0.18, -b.fore * 0.8);
      r.box(b.thick * 1.3, b.thick * 1.3, b.hip * 0.6, b.legs[0], s * b.out * 1.25, y - b.hip * 0.14, b.hind * 0.72);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const s = i & 1 ? 1 : -1;
      const x = s * b.out;
      const hz = i < 2 ? -b.fore : b.hind;
      const hy = y - hz * sin;
      const z = hz * cos + z0;
      if (p.far > 1) {
        r.limb(x, hy, z, x, FY[i] + FU[i], hz + FZ[i], b.thick, b.legs[1]);
        continue;
      }
      let fy = FY[i] + FU[i];
      let fz = hz + FZ[i];
      if (rear && i < 2) {
        const wave = Math.sin(p.rest * 14 + i * 2) * 0.12;
        fy = hy - b.hip * (0.3 - wave) * rear;
        fz = z - b.hip * 0.55 * rear;
      }
      if (p.far) {
        r.limb(x, hy, z, x, fy + b.hoof[0] / 2, fz, (b.thick + b.thin) / 2, b.legs[0]);
      } else {
        leg(
          r,
          x,
          hy,
          z,
          fy + b.hoof[0] * 0.6,
          fz,
          long,
          i < 2 ? -1 : 1,
          b.thick,
          b.thin,
          b.legs[0],
          b.legs[1],
          i < 2 ? 0.52 : 0.48,
          i > 1 || rear ? (b.haunch?.[0] ?? b.skin[1][3]) : null,
          b.haunch?.[1],
        );
        r.push()
          .move(x, end.y - b.hoof[0] * 0.6, end.z)
          .rx(FU[i] ? -0.5 * Math.min(1, FU[i] / (0.2 * b.hip)) : 0)
          .up(b.thin * 1.32, b.hoof[0], b.hoof[1], b.legs[2], 0, 0, -b.hoof[1] * 0.12)
          .pop();
      }
    }
  }
  r.push()
    .move(0, y, z0)
    .rx(pitch)
    .rz(p.lean + (p.lie > 0.5 ? 0.07 * (p.n & 1 ? 1 : -1) : 0));
  blocks(r, b.skin, p.far);
  if (b.trim) blocks(r, b.trim, p.far);
  if (p.coat.length) coat(r, p, b.skin, b.hip, b.size);
  if (b.tail) {
    r.push();
    b.tail(r, p);
    r.pop();
  }
  // Down far enough for its mouth to be in the grass, up and level when it has seen somebody.
  const n = b.neck;
  const high = b.hip + n.y;
  const graze = -Math.asin(Math.min(0.97, Math.max(0.2, (high - n.h * 0.3) / (n.long * 1.55))));
  const nod = Math.sin(round * (beat > 1 ? 1 : 2) + 1) * 0.05 * p.go;
  const munch = p.down > 0.7 ? Math.sin(p.t * 2.3 + p.n) * 0.05 : 0;
  const up =
    mix(mix(mix(n.up, n.up + 0.22, p.alert), graze, p.down), n.up * 0.4 - 0.42, p.warn) -
    rear * 0.4 -
    p.lie * 0.05 -
    (beat > 1 ? p.go * n.up * 0.45 : 0) +
    nod +
    munch;
  r.push()
    .move(0, n.y, n.z)
    .ry(p.turn * 0.55)
    .rx(up - pitch * 0.7);
  const reach = n.long * (1 + p.down * 0.22);
  if (b.mane) b.mane(r, reach, p);
  r.box(n.w, n.h, reach + n.h * 0.4, n.c, 0, 0, -reach / 2 + n.h * 0.1)
    .move(0, 0, -reach)
    .rx(-up + mix(mix(0, -0.95, p.down), -0.5, p.warn))
    .ry(p.turn * 0.45);
  b.head(r, p);
  r.pop();
  if (b.extra) b.extra(r, p);
  if (p.tack) p.tack(r, p);
  r.pop();
}
/** A pair of eyes on the sides of a head `w` wide, closed now and then, with a brow down over them when it is angry. */
export function eyes(r: Rig, p: Pose, w: number, y: number, z: number, k: number, white = false) {
  if (p.far > 1) return;
  const shut = (p.lie > 0.8 && p.act === 6) || nowAndThen(p, 4.3, 0.13) > 0;
  for (const s of SIDES) {
    if (white && !shut) r.box(0.02, k * 1.5, k * 1.5, '#fff8ea', (s * w) / 2, y, z);
    r.box(0.035, shut ? k * 0.25 : k, k, INK, (s * w) / 2, y, z);
    if (!p.far && !shut) r.box(0.04, k * 0.36, k * 0.36, GLINT, (s * w) / 2, y + k * 0.22, z - k * 0.2);
    if (p.warn > 0.4 && !p.far)
      r.push()
        .move(s * (w / 2 + 0.005), y + k * 0.75, z)
        .rx(-0.5)
        .box(0.05, k * 0.5, k * 1.9, INK)
        .pop();
  }
}
/** Ears, or anything else there are two of, that flick now and then. `lay` lays them back. */
export function ears(
  r: Rig,
  p: Pose,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  inner: string | null,
  out: number,
  lay = 0,
) {
  if (p.far > 1) return;
  for (const s of SIDES) {
    r.push()
      .move(s * x, y, z)
      .rz(-s * (out + 0.3 * nowAndThen(p, 3.1 + s, 0.22, s)))
      .rx(-lay)
      .up(w, h, d, c);
    if (inner && !p.far) r.up(w * 0.55, h * 0.72, 0.02, inner, 0, h * 0.1, -d / 2);
    r.pop();
  }
}

// ---- On two legs, and on the wing
export type Wing = {
  /** From the middle, over the hips, and along, to where it is joined on. */ at: readonly [
    x: number,
    y: number,
    z: number,
  ];
  /** How long each half of one is, how broad where it is joined on and at the tip, and their colours. */ inner: number;
  outer: number;
  broad: number;
  tip: number;
  c: readonly [string, string];
  /** Beats a second, and how much of the time it only glides. */ beat: number;
  glide: number;
  /** Feathers spread like fingers at the tip, and a stripe along the back edge. */ fingers?: string;
  edge?: string;
};
/** Both of its wings: folded along its sides, or beating. */
export function wings(r: Rig, p: Pose, w: Wing) {
  const open = p.spread;
  const glides = (w.glide && Math.sin(p.t * 0.9 + p.n * 1.9) < w.glide * 2 - 1) || p.t === 0;
  const turn = p.t * w.beat * TAU + p.n * 2.1;
  const flap = glides ? 0.16 : Math.sin(turn) * 0.62 + 0.1;
  const tip = glides ? 0.1 : Math.sin(turn - 0.9) * 0.55;
  const k = 0.5 + 0.5 * open;
  const a = w.inner * k;
  const b = w.outer * k;
  const thick = 0.05 + 0.05 * (1 - open);
  for (const s of SIDES) {
    r.push()
      .move(s * w.at[0], w.at[1], w.at[2])
      .ry(-s * (1 - open) * 1.5)
      .rz(s * open * flap);
    if (open < 0.4) r.rz(-s * (0.4 - open) * 0.5);
    r.box(
      a * 1.05,
      thick + 0.12 * (1 - open),
      w.broad * (0.45 + 0.55 * open),
      w.c[0],
      (s * a) / 2,
      0,
      w.broad * 0.12 * open,
    );
    if (w.edge && p.far < 2)
      r.box(a * 1.04, thick * 0.8, w.broad * 0.3, w.edge, (s * a) / 2, -0.008, w.broad * 0.5 * open);
    r.move(s * a, 0, 0).rz(s * open * tip);
    r.box(
      b,
      thick * 0.9 + 0.08 * (1 - open),
      mix(w.broad * 0.4, w.tip, open),
      w.c[1],
      (s * b) / 2,
      0,
      w.broad * 0.1 * open,
    );
    if (w.fingers && open > 0.5 && !p.far) {
      for (let i = 0; i < 4; i++)
        r.push()
          .move(s * b, 0, (i - 1.2) * w.tip * 0.26)
          .ry(-s * (i - 1.2) * 0.2)
          .rz(s * 0.16)
          .box(b * 0.5, thick * 0.6, w.tip * 0.15, w.fingers, s * b * 0.24)
          .pop();
    }
    r.pop();
  }
}
/** Two thin legs, hips `hip` up, taking steps, tucked away in the air, with feet of three toes or webs. */
export function shanks(r: Rig, p: Pose, hip: number, x: number, t: number, c: string, foot: number, y0: number) {
  if (p.off > 0.05 || p.spread > 0.7) {
    if (!p.far) {
      for (const s of SIDES) r.box(t, t, hip * 0.8, c, s * x, y0 - 0.02, hip * 0.5);
    }
    return;
  }
  if (p.far > 1) return;
  const long = hip * (2.2 + p.gait * 0.9) + p.v * 0.03;
  const duty = 0.6 - p.gait * 0.1;
  for (const s of SIDES) {
    const at = (((p.s / long + (s < 0 ? 0 : 0.5)) % 1) + 1) % 1;
    const reach = ((duty * long) / 2) * p.go;
    const u = at < duty ? 0 : (at - duty) / (1 - duty);
    const z = p.go < 0.02 ? 0 : at < duty ? reach * ((at / duty) * 2 - 1) : mix(reach, -reach, u);
    const up = Math.sin(u * Math.PI) * hip * 0.4 * p.go;
    const y = p.floor(s * x, z);
    r.limb(s * x, y0, 0, s * x, y + up + 0.02, z, t, c);
    if (!p.far)
      r.push()
        .move(s * x, y + up, z)
        .rx(up ? 0.6 : 0)
        .up(foot, 0.03, foot * 1.15, c, 0, 0, -foot * 0.35)
        .pop();
  }
}
