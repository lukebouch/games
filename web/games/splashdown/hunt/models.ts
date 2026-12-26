// What treasure hunts are made of: the ways a clue is come by, a sketch rolled up on somebody's back, a spade and how
// it is swung, and the earth it leaves. All face +z, and none needs a browser. What comes up is in rising.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import { crab } from '../wildlife/small.ts';
import type { Pose } from '../wildlife/bones.ts';
import { BRASS, IRON, RED, STEEL, TAU, WHITE, ball, both, clamp, drum, ease, hash } from '../toys/craft.ts';

const PAPER = '#ecdcb0';
const SHADE = '#d3bb84';
const OLD = '#b3935c';
const INK = '#4b3b2b';
const CROSS = '#d4281c';
const GLASS = '#8fd4e6';
const GLASS2 = '#c9f0f5';
const CORK = '#b98352';
const WEED = '#5d7d3a';
const HANDLE = '#a9713f';
const RUST = '#8f5636';
/** What each kind of ground is made of: as it is turned over, in lumps, and at the bottom of a hole. */
export type Soil = readonly [light: string, mid: string, dark: string, deep: string];
export const EARTH: Soil = ['#a4744a', '#855a37', '#664428', '#2d1c12'];
/** Sand is the same colour all the way down, and snow comes up with what is under it. */
export const sandy = (cap: string): Soil => [tint(cap, 1.12), tint(cap, 0.9), tint(cap, 0.72), tint(cap, 0.34)];
export const snowy = (cap: string): Soil => [cap, EARTH[1], EARTH[2], EARTH[3]];

/** A sheet by its middle, facing +z, with as much of what is drawn on it as can be made out from there. */
function sheet(r: Rig, w: number, h: number, n: number, far: number) {
  r.box(w, h, 0.012, PAPER)
    .box(w * 0.9, 0.05, 0.013, SHADE, w * 0.04, h / 2, 0)
    .box(0.05, h * 0.86, 0.013, SHADE, -w / 2, -h * 0.05, 0)
    .box(w * 0.8, 0.04, 0.013, PAPER, -w * 0.06, -h / 2, 0)
    .box(0.04, h * 0.7, 0.013, PAPER, w / 2, h * 0.07, 0);
  if (far < 2) {
    const s = n % 2 ? 1 : -1;
    const k = w / 0.6;
    // A hill, something standing on it, and the lie of the land.
    r.box(w * 0.78, 0.014, 0.016, INK, 0, -h * 0.1, 0.002);
    for (const i of both)
      r.push()
        .move(s * w * 0.2 + i * 0.075 * k, h * 0.07, 0.002)
        .rz(-i * 0.95)
        .box(0.17 * k, 0.014, 0.016, INK)
        .pop();
    r.box(0.014, 0.15 * k, 0.016, INK, -s * w * 0.22, h * 0.07, 0.002)
      .box(0.014, 0.15 * k, 0.016, INK, -s * w * 0.12, h * 0.07, 0.002)
      .box(0.09 * k, 0.014, 0.016, INK, -s * w * 0.17, h * 0.07 + 0.075 * k, 0.002);
    if (!far) {
      for (let i = 0; i < 4; i++)
        r.box(
          w * (0.12 + 0.1 * hash(n, i)),
          0.01,
          0.015,
          OLD,
          (hash(n, i + 9) - 0.5) * w * 0.6,
          -h * (0.18 + 0.075 * i),
          0.002,
        );
    }
  }
  for (const i of both)
    r.push()
      .move(w * 0.14 * ((n % 3) - 1), -h * 0.23, 0.004)
      .rz(i * 0.78)
      .box(w * 0.36, 0.045, 0.02, CROSS)
      .pop();
}
/** A sheet rolled up and tied with a red ribbon, standing on its end. */
export function roll(r: Rig, long: number, thick: number) {
  drum(r, thick, long, PAPER);
  drum(r, thick * 0.72, 0.012, OLD, long);
  drum(r, thick * 0.3, 0.016, INK, long);
  drum(r, thick * 1.02, long * 0.05, SHADE, long * 0.9);
  drum(r, thick * 1.12, Math.max(0.035, long * 0.08), RED, long * 0.45);
  for (const s of both)
    r.push()
      .move(s * thick * 0.4, long * 0.45, thick * 1.05)
      .rz(s * 0.6)
      .box(0.03, long * 0.2, 0.012, RED, 0, -long * 0.08, 0)
      .pop();
}
/** The sun on something: `k` big, turned to nobody, as it is as long every way. */
export function glint(r: Rig, x: number, y: number, z: number, k: number, turn: number) {
  if (k > 0.02)
    r.push()
      .move(x, y, z)
      .rz(turn)
      .box(k, k * 0.07, k * 0.07, WHITE)
      .box(k * 0.07, k, k * 0.07, WHITE)
      .box(k * 0.07, k * 0.07, k, WHITE)
      .pop();
}

/**
 * A bottle with a sheet in it and a red pennant in its cork: bobbing from where the water comes up to, or on its side
 * in weed, where a wave has left it.
 */
export function bottle(r: Rig, t: number, afloat: boolean, n: number, far: number) {
  r.push().ry(n * 2.4);
  if (afloat) {
    r.move(0, -0.1 + Math.sin(t * 1.7 + n) * 0.03, 0)
      .rx(0.16 + Math.sin(t * 1.1 + n) * 0.13)
      .rz(Math.sin(t * 1.4 + n * 2) * 0.16);
  } else {
    if (far < 2) {
      for (let i = 0; i < 7; i++)
        r.push()
          .ry(i * 0.9 + n)
          .move(0.16 + 0.1 * hash(n, i), 0.025 + 0.006 * i, 0)
          .ry(hash(i, n))
          .box(0.5, 0.03, 0.07, i % 2 ? WEED : '#74924a')
          .pop();
    }
    r.move(-0.12, 0.17, 0).rz(-1.28).rx(0.2);
  }
  drum(r, 0.18, 0.1, GLASS);
  drum(r, 0.12, 0.34, PAPER, 0.1);
  if (far < 2) {
    drum(r, 0.13, 0.045, RED, 0.24);
    for (let i = 0; i < 4; i++)
      r.push()
        .ry((i * Math.PI) / 2 + 0.4)
        .box(0.05, 0.34, 0.02, i % 2 ? GLASS : GLASS2, 0, 0.27, 0.165)
        .pop();
  } else {
    drum(r, 0.17, 0.3, GLASS, 0.12);
  }
  drum(r, 0.18, 0.05, GLASS, 0.44);
  drum(r, 0.12, 0.07, GLASS2, 0.49);
  drum(r, 0.07, 0.15, GLASS, 0.55);
  drum(r, 0.09, 0.05, GLASS2, 0.67);
  drum(r, 0.06, 0.09, CORK, 0.71);
  // It wants to be seen from the beach.
  r.up(0.03, 0.62, 0.03, HANDLE, 0, 0.78, 0);
  for (let i = 0; i < 4; i++)
    r.box(
      0.12,
      0.27 - i * 0.065,
      0.02,
      i % 2 ? '#e8402f' : RED,
      0.07 + i * 0.115,
      1.24 - i * 0.012,
      Math.sin(t * 5 + n - i * 0.9) * 0.028 * i,
    );
  if (far < 2) {
    for (const s of both)
      r.push()
        .move(0.14, 1.24, Math.sin(t * 5 + n - 0.9) * 0.028)
        .rz(s * 0.78)
        .box(0.17, 0.035, 0.03, WHITE)
        .pop();
  }
  r.pop();
}
/** Pinned up by its top edge, the rest of it lifting in the wind, with a red ribbon from either pin to be seen by. */
export function pinned(r: Rig, t: number, n: number, far: number) {
  const w = 0.78;
  const h = 0.6;
  const blow = 0.1 + 0.07 * Math.sin(t * 2.3 + n) + 0.05 * Math.sin(t * 5.1);
  r.push()
    .move(0, h / 2, 0.02)
    .rz(((n % 5) - 2) * 0.025)
    .rx(-Math.max(0, blow))
    .move(0, -h / 2, 0);
  sheet(r, w, h, n, far);
  r.pop();
  for (const s of both) {
    ball(r, 0.036, BRASS, s * w * 0.42, h / 2 - 0.035, 0.05);
    r.push()
      .move(s * w * 0.47, h / 2 - 0.02, 0.05)
      .rz(s * 0.16);
    for (let i = 0; i < 4; i++)
      r.rz(s * 0.07 * Math.sin(t * 3.1 + n - i * 0.8))
        .rx(-0.05 - 0.12 * Math.max(0, Math.sin(t * 2.7 + s - i)))
        .box(0.085, 0.21, 0.014, i % 2 ? '#e8402f' : RED, 0, -0.1, 0)
        .move(0, -0.2, 0);
    r.pop();
  }
}
/** Lying on the ground, or on the water, its edges curling. */
export function loose(r: Rig, t: number, n: number, afloat: boolean, far: number) {
  const lift = 0.35 + 0.18 * Math.sin(t * 2.9 + n) + 0.1 * Math.sin(t * 7.3 + n);
  r.push()
    .move(0, afloat ? 0.03 + Math.sin(t * 1.6 + n) * 0.02 : 0.045, 0)
    .rx(-Math.PI / 2 + (afloat ? Math.sin(t * 1.2 + n) * 0.06 : 0.05));
  sheet(r, 0.62, 0.48, n, far);
  for (const s of both)
    r.push()
      .move(s * 0.31, 0, 0)
      .ry(-s * Math.max(0.1, lift + s * 0.12))
      .box(0.13, 0.46, 0.012, SHADE, s * 0.065, 0, 0)
      .pop();
  r.pop();
}
const RUNNER: Pose = {
  n: 0,
  look: 0,
  act: 0,
  rest: 1,
  v: 0,
  s: 0,
  off: 0,
  t: 0,
  gait: 0,
  go: 0,
  down: 0,
  lie: 0,
  alert: 1,
  warn: 0,
  spread: 0,
  turn: 0,
  lean: 0,
  climb: 0,
  floor: () => 0,
  wet: 0,
  coat: [],
  paint: () => WHITE,
  load: null,
  far: 0,
};
/**
 * A large crab with a sheet of paper held up over its head in both claws, very pleased about it. `go` is how fast it
 * scuttles, 0 to 1, and `s` metres along. It faces the way it goes, or if it stands, whoever is after it.
 */
export function thief(r: Rig, t: number, n: number, go: number, s: number, far: number) {
  RUNNER.n = n * 3;
  RUNNER.t = t;
  RUNNER.go = go;
  RUNNER.s = s / 1.9;
  RUNNER.far = far;
  RUNNER.v = go * 3;
  RUNNER.alert = 1;
  const wave = Math.sin(t * (go > 0.05 ? 13 : 4.2)) * (go > 0.05 ? 0.16 : 0.09);
  r.push().scale(1.9);
  r.push();
  if (go <= 0.05) r.ry(Math.PI);
  crab(r, RUNNER);
  r.pop();
  r.push()
    .move(0, 0.66 + Math.abs(wave) * 0.1, go > 0.05 ? 0 : 0.16)
    .ry(go > 0.05 ? (RUNNER.n & 2 ? -1.57 : 1.57) : 0)
    .rz(wave)
    .rx(-0.12);
  sheet(r, 0.42, 0.32, n, far);
  r.push().ry(Math.PI);
  sheet(r, 0.415, 0.315, n + 1, 2);
  r.pop().pop().pop();
}
/** Whoever has one on them has it under their belt, at the back. */
export function carried(r: Rig) {
  r.push().move(0.17, 0.72, 0.27).rz(-0.62).rx(0.12);
  roll(r, 0.55, 0.055);
  r.pop();
}

// ---- Digging
/** A spade by the end of its handle, pointing along -z, with `load` of earth on its blade, 0 to 1. */
export function spade(r: Rig, load = 0, soil: Soil = EARTH, old = false) {
  const steel = old ? RUST : STEEL;
  const wood = old ? '#8a7358' : HANDLE;
  r.box(0.2, 0.045, 0.045, wood)
    .box(0.05, 0.055, 0.055, old ? RUST : RED, -0.1)
    .box(0.05, 0.055, 0.055, old ? RUST : RED, 0.1)
    .box(0.042, 0.042, 0.78, wood, 0, 0, -0.39)
    .box(0.07, 0.06, 0.16, IRON, 0, 0, -0.74);
  r.box(0.27, 0.03, 0.22, steel, 0, 0, -0.9)
    .box(0.22, 0.03, 0.1, steel, 0, 0, -1.04)
    .box(0.12, 0.03, 0.07, steel, 0, 0, -1.12)
    .box(0.29, 0.05, 0.03, old ? RUST : '#e8eef4', 0, 0, -0.79);
  for (const s of both) r.box(0.025, 0.06, 0.24, old ? '#6f4028' : '#a9b4c0', s * 0.135, 0.015, -0.9);
  if (load > 0.05)
    r.box(0.24 * load, 0.12 * load, 0.24 * load, soil[1], 0, 0.06 * load, -0.95).box(
      0.15 * load,
      0.1 * load,
      0.15 * load,
      soil[0],
      0.03,
      0.14 * load,
      -0.93,
    );
}
type P3 = readonly [number, number, number];
/**
 * A stroke of digging, by how far through it is: where the handle is held and where the blade's tip is, from between
 * their feet as they face it along -z, `s` being the side the earth goes to, how far over they lean, and how much is on
 * the blade.
 */
const KEYS: readonly { u: number; hold: P3; tip: P3; lean: number; load: number }[] = [
  { u: 0, hold: [-0.1, 1.2, -0.22], tip: [0.12, 0.42, -0.95], lean: -0.12, load: 0 },
  { u: 0.3, hold: [-0.02, 1.62, -0.36], tip: [0.06, 0.62, -0.72], lean: 0.1, load: 0 },
  { u: 0.5, hold: [0, 1.0, -0.42], tip: [0.02, -0.13, -0.68], lean: -0.31, load: 0 },
  { u: 0.62, hold: [0, 0.8, -0.2], tip: [0.02, 0.02, -0.98], lean: -0.36, load: 0.9 },
  { u: 0.8, hold: [-0.16, 0.98, -0.3], tip: [0.74, 1.18, -0.86], lean: -0.1, load: 1 },
  { u: 0.87, hold: [-0.2, 1.05, -0.3], tip: [0.95, 1.36, -0.5], lean: -0.04, load: 0 },
  { u: 1, hold: [-0.1, 1.2, -0.22], tip: [0.12, 0.42, -0.95], lean: -0.12, load: 0 },
];
/** How long a stroke has earth coming off it, as a share of it. */
export const FLUNG = 0.84;
export type Swing = { hold: [number, number, number]; tip: [number, number, number]; lean: number; load: number };
export function swing(u: number, s: number, out: Swing): Swing {
  let i = 0;
  while (i < KEYS.length - 2 && u > KEYS[i + 1].u) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const q = clamp((u - a.u) / (b.u - a.u));
  const k = q * q * (3 - 2 * q);
  for (let j = 0; j < 3; j++) {
    const f = j ? 1 : s;
    out.hold[j] = (a.hold[j] + (b.hold[j] - a.hold[j]) * k) * f;
    out.tip[j] = (a.tip[j] + (b.tip[j] - a.tip[j]) * k) * f;
  }
  out.lean = a.lean + (b.lean - a.lean) * k;
  out.load = a.load + (b.load - a.load) * k;
  return out;
}
/** The spade as they swing it. */
export function swung(r: Rig, w: Swing, soil: Soil) {
  const x = w.tip[0] - w.hold[0];
  const y = w.tip[1] - w.hold[1];
  const z = w.tip[2] - w.hold[2];
  const l = Math.hypot(x, y, z) || 1;
  r.push()
    .move(w.hold[0], w.hold[1], w.hold[2])
    .ry(Math.atan2(-x, -z))
    .rx(Math.asin(y / l));
  spade(r, w.load, soil);
  r.pop();
}

/** Where the ground has been dug before, `n` being which one: a little darker, a little higher, and nothing growing. */
export function patch(r: Rig, soil: Soil, n: number) {
  r.push().ry(n);
  drum(r, 0.52, 0.03, soil[1], -0.01);
  drum(r, 0.36, 0.05, soil[0], -0.01);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + n;
    const d = 0.2 + 0.45 * hash(n, i);
    const s = 0.06 + 0.07 * hash(i, n);
    r.push()
      .move(Math.cos(a) * d, 0.02, Math.sin(a) * d)
      .ry(a)
      .box(s, s * 0.8, s, soil[i % 3])
      .pop();
  }
  r.pop();
}
/**
 * Holes by where they are, which is all that is known of one before the first spadeful, so that no two look the same.
 */
export const whichOf = (x: number, z: number) => Math.abs(Math.round(x * 2) * 7 + Math.round(z * 2) * 3);
/** Which side of a hole its earth goes to, from whoever digs. */
export const sideOf = (n: number) => (n % 2 ? 1 : -1);
/** Where the middle of that heap is, from the hole. */
export const HEAP = [1.05, -0.3] as const;
/** The hole, with `dug` spadefuls out of it of the five, and those in a heap beside it. */
export function hole(r: Rig, soil: Soil, dug: number, n: number, far: number) {
  const wide = 0.26 + 0.11 * dug;
  const s = sideOf(n);
  const heap = 0.24 + 0.09 * dug;
  drum(r, wide + 0.1, 0.05, soil[2], -0.02);
  drum(r, wide, 0.045, soil[3], 0);
  // A lip all round, which makes it look as deep as it is.
  if (far < 2) {
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10 + n;
      const k = 0.8 + 0.4 * hash(n, i);
      r.push()
        .move(Math.cos(a) * (wide + 0.05), 0.03, Math.sin(a) * (wide + 0.05))
        .ry(-a + 0.3 * k)
        .rz(0.35)
        .box(0.14 * k, (0.09 + 0.018 * dug) * k, wide * 0.62, soil[i % 2])
        .pop();
    }
  }
  r.push()
    .move(s * HEAP[0], 0, HEAP[1])
    .ry(n);
  drum(r, heap * 1.15, 0.05 * dug, soil[2], -0.02);
  drum(r, heap * 0.86, 0.095 * dug, soil[1], -0.02);
  drum(r, heap * 0.5, 0.135 * dug, soil[0], -0.02);
  if (!far) {
    for (let i = 0; i < dug * 3; i++) {
      const a = i * 2.4 + n;
      const d = heap * (0.5 + 0.8 * hash(i, n));
      const k = 0.08 + 0.08 * hash(n, i);
      r.push()
        .move(Math.cos(a) * d, Math.max(0.02, 0.12 * dug * (1 - d / heap / 1.2)), Math.sin(a) * d)
        .ry(a)
        .rx(a)
        .box(k, k, k, soil[i % 3])
        .pop();
    }
  }
  r.pop();
}
/** What a spadeful is like on its way to the heap, `t` seconds after it left the blade. From the hole. */
export function clods(r: Rig, soil: Soil, t: number, n: number, dug: number, far = 0) {
  const s = sideOf(n);
  const big = [1, 1.35, 1.9][far];
  if (t > 0 && t < 1.2) {
    for (let i = 0; i < 17; i++) {
      const high = i > 12;
      const long = high ? 0.95 + 0.25 * hash(i, dug) : 0.5 + 0.35 * hash(i, dug);
      const u = t / long;
      if (u >= 1) continue;
      const a = hash(dug, i) * TAU;
      const d = 0.42 * hash(i, n + dug);
      const k = (0.07 + 0.1 * hash(n, i + dug)) * Math.min(1, (1 - u) * 5) * big;
      const wild = i > 9 ? 1.6 : 1;
      const x = s * (0.55 + (HEAP[0] * wild - 0.55) * u) + Math.cos(a) * d * u;
      const z = 0.1 + (HEAP[1] * wild - 0.1) * u + Math.sin(a) * d * u;
      r.push()
        .move(x, 1.05 * (1 - u) + (high ? 7.5 + 4.5 * hash(i, dug + 3) : 1.5 + 2.1 * hash(i, 3)) * u * (1 - u), z)
        .ry(a + t * 9)
        .rx(t * 11)
        .box(k, k, k, soil[i % 3])
        .pop();
    }
  }
}

/** Seconds that the dust of a spadeful hangs over the heap. */
export const HANGS = 3.2;
/**
 * What is lighter goes on up, over whatever stands about, so that somebody digging is seen from well off: more of it
 * and higher the further that is, in metres, and none from near, where it would only be in the way.
 */
export function dust(r: Rig, soil: Soil, t: number, n: number, seed: number, d: number) {
  const s = sideOf(n);
  const u = t / HANGS;
  const much = Math.min(2, (d - 9) * 0.045);
  const up = Math.min(5.5, 2.2 + d * 0.06);
  if (much <= 0) return;
  for (let i = 0; i < 6; i++) {
    const a = hash(seed, i) * TAU + t * 0.8;
    const h = up * (0.3 + 0.14 * i) * (1 - (1 - u) ** 2.4);
    const out = (0.12 + 0.55 * u) * (0.6 + 0.6 * hash(i, n));
    const k = (0.2 + 0.75 * u) * (1 - u ** 3) * much * (0.65 + 0.5 * hash(n, seed + i));
    r.push()
      .move(s * HEAP[0] * 0.8 + Math.cos(a) * out + s * u * 0.5, 0.5 + h, HEAP[1] * 0.8 + Math.sin(a) * out)
      .ry(a)
      .rx(i + t * 0.5)
      .box(k, k, k, soil[i % 3 ? 1 : 2])
      .pop();
  }
}

/**
 * Something small and green that has made up its mind who its mother is, facing -z like whoever it follows. `go` is how
 * fast, 0 to 1, and `s` metres along.
 */
export function hatchling(r: Rig, t: number, go: number, s: number, n: number) {
  const step = s * 9;
  const hop = Math.abs(Math.sin(step)) * 0.05 * go;
  const look = Math.sin(t * 1.3 + n) * 0.35 * (1 - go);
  const blink = (t + n) % 3.1 < 0.12;
  const G = '#5fbf6a';
  const G2 = '#8fdc84';
  const D = '#3f9a55';
  r.push().move(0, hop, 0);
  for (const e of both) {
    const k = Math.sin(step + (e > 0 ? Math.PI : 0)) * go;
    r.limb(e * 0.085, 0.2, 0.03, e * 0.09, 0.03 + Math.max(0, k) * 0.07, -k * 0.1, 0.07, D).box(
      0.09,
      0.04,
      0.13,
      D,
      e * 0.09,
      0.02 + Math.max(0, k) * 0.07,
      -k * 0.1 - 0.03,
    );
  }
  r.box(0.24, 0.24, 0.3, G, 0, 0.31, 0.02).box(0.18, 0.2, 0.2, G2, 0, 0.29, -0.08);
  r.push()
    .move(0, 0.3, 0.16)
    .ry(Math.sin(step) * 0.3 * go + Math.sin(t * 5) * 0.15)
    .rx(0.3)
    .box(0.15, 0.14, 0.18, G, 0, 0, 0.07)
    .box(0.09, 0.09, 0.17, D, 0, 0.0, 0.22)
    .pop();
  for (const e of both) r.limb(e * 0.11, 0.34, -0.1, e * 0.15, 0.27 + Math.sin(t * 8 + e) * 0.02 * go, -0.2, 0.04, D);
  r.push()
    .move(0, 0.44, -0.08)
    .ry(look)
    .rx(-0.06 + 0.12 * Math.sin(step) * go);
  r.box(0.27, 0.25, 0.26, G, 0, 0.13, -0.04)
    .box(0.2, 0.13, 0.16, G2, 0, 0.07, -0.2)
    .box(0.22, 0.02, 0.17, D, 0, 0.09, -0.2);
  for (const e of both) {
    r.box(0.03, blink ? 0.015 : 0.09, 0.08, '#23233a', e * 0.135, 0.17, -0.09);
    if (!blink) r.box(0.034, 0.03, 0.03, WHITE, e * 0.136, 0.195, -0.105);
    r.box(0.02, 0.02, 0.02, '#23233a', e * 0.05, 0.12, -0.285);
  }
  // It still has a piece of the shell on.
  r.push().move(0.02, 0.27, -0.03).rz(-0.16);
  drum(r, 0.16, 0.07, '#fbf3dc');
  for (let i = 0; i < 5; i++)
    r.push()
      .ry((i * TAU) / 5)
      .move(0, 0, 0.12)
      .rz(0.78)
      .box(0.07, 0.07, 0.03, '#fbf3dc')
      .pop();
  drum(r, 0.1, 0.05, '#fbf3dc', 0.06);
  r.box(0.06, 0.03, 0.05, '#4fb3a5', 0.05, 0.1, 0.02);
  r.pop();
  r.pop().pop();
}
/**
 * Over the edge of the ground and up to where it belongs, a little past that and back: how high something `deep` metres
 * long is while it comes out, `t` seconds in. Below 0 until it is all out.
 */
export const heft = (t: number, from: number, over: number, deep: number) => {
  const k = ease(t, over, from);
  return -deep * (1 - k) + (k > 0 ? Math.sin(clamp((t - from) / over) * Math.PI) * 0.16 : 0);
};
