// The legends that go on two legs, Bigfoot and the Yeti: how both are put together and all that they do.
import type { Rig } from '../../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, TAU, blocks, mix, nowAndThen, type Block } from '../bones.ts';
import { leg, stride, type Leg } from '../gaits.ts';
import { WIND } from '../legends.ts';
import { coat } from '../splats.ts';
import { BOLT, HURL, LOOK, STAMP, WARN, YIELD } from '../way.ts';
import { hump, smooth, type Big } from './parts.ts';

export type Ape = {
  fur: readonly [string, string, string];
  skin: string;
  /** How high its hips are, and how far apart. */
  hip: number;
  out: number;
  body: readonly Block[];
  trim: readonly Block[];
  shoulder: readonly [x: number, y: number, z: number];
  arm: number;
  size: readonly [number, number, number];
  head(r: Rig, p: Big, mouth: number): void;
  /** What it throws. */
  throws(r: Rig, big: number): void;
  extra?(r: Rig, p: Big): void;
};
/** How far into each thing it does one is, 0 to 1. It is worked out once, for all of it to go by. */
const does = {
  roar: 0,
  /**
   * Coming down on both feet: how long it has been winding up for that, how far it crouches, how high up it is and how
   * far its arms go up.
   */
  wind: 0,
  crouch: 0,
  leap: 0,
  up: 0,
  /** Throwing something: picking it up, holding it over its head, and letting go. */
  stoop: 0,
  lift: 0,
  threw: 0,
  /** Behind its hands when it has given up, and looking out from between them. */
  hides: 0,
  peek: 0,
  /** Shading its eyes. */
  brow: 0,
  tired: 0,
};
function work(p: Big) {
  const { act, at } = p;
  const stamps = act === STAMP;
  const hurls = act === HURL;
  const wind = stamps ? at / WIND.stamp : 0;
  does.roar = act === WARN ? hump(at, 0, 0.3, 1.05, 1.3) : 0;
  does.wind = wind;
  does.crouch = stamps
    ? hump(wind, 0, 0.4, 0.46, 0.6) +
      hump(at, WIND.stamp - 0.02, WIND.stamp + 0.05, WIND.stamp + 0.25, WIND.stamp + 0.8)
    : 0;
  does.leap = stamps && wind > 0.5 && wind < 1 ? Math.sin((wind - 0.5) * 2 * Math.PI) * 1.9 : 0;
  does.up = stamps ? hump(wind, 0.3, 0.6, 0.9, 1) : 0;
  does.stoop = hurls ? hump(at, 0, 0.26, 0.34, 0.6) : 0;
  does.lift = hurls ? hump(at, 0.3, 0.62, WIND.hurl - 0.12, WIND.hurl) : 0;
  does.threw = hurls ? hump(at, WIND.hurl - 0.1, WIND.hurl, WIND.hurl + 0.15, WIND.hurl + 0.7) : 0;
  does.hides = hidesBy(p);
  does.peek = act === YIELD ? hump(at, 2.7, 2.9, 3.5, 3.7) : 0;
  does.brow = act === LOOK ? hump(at, 0.3, 0.6, 2.6, 3) : 0;
  does.tired = p.hurt > 0.55 && !p.over ? (p.hurt - 0.55) * 1.4 : 0;
}
/** How far it has its hands before its face, once it has given up. */
function hidesBy({ over, act, at }: Big): number {
  if (over && act === BOLT) return 1;
  return over && act === YIELD ? smooth((at - 0.5) / 0.6) : 0;
}

/** Where the hand being drawn is, from between its hips. */
const hand = { x: 0, y: 0, z: 0 };
/** Moves the hand toward a place, `k` of the way. */
function reach(k: number, x: number, y: number, z: number) {
  if (k <= 0) return;
  hand.x = mix(hand.x, x, k);
  hand.y = mix(hand.y, y, k);
  hand.z = mix(hand.z, z, k);
}
/**
 * An arm in two parts from its shoulder on side `s` to the hand, its elbow out to the side, back and down. Leaves the
 * rig at the hand, pushed.
 */
function arm(r: Rig, s: number, a: Ape) {
  const { arm: long, fur } = a;
  const sx = s * a.shoulder[0];
  const [, sy, sz] = a.shoulder;
  let x = hand.x - sx;
  let y = hand.y - sy;
  let z = hand.z - sz;
  const l = Math.hypot(x, y, z) || 1;
  const d = Math.min(l, long * 0.985);
  const k = d / l;
  x *= k;
  y *= k;
  z *= k;
  // Square to the way it reaches.
  let bx = s * 0.75;
  let by = -0.35;
  let bz = 0.55;
  const on = (bx * x + by * y + bz * z) / (d * d);
  bx -= x * on;
  by -= y * on;
  bz -= z * on;
  const b = Math.hypot(bx, by, bz) || 1;
  const out = Math.sqrt(Math.max(0, (long * long) / 4 - (d * d) / 4)) / b;
  const ex = sx + x / 2 + bx * out;
  const ey = sy + y / 2 + by * out;
  const ez = sz + z / 2 + bz * out;
  r.limb(sx, sy, sz, ex, ey, ez, 0.5, fur[0]).limb(ex, ey, ez, sx + x, sy + y, sz + z, 0.42, fur[1]);
  r.push().move(sx + x, sy + y, sz + z);
}

/** The longest a stride of either is, walking and trotting, for each metre of leg and each metre a second. */
const LONG = [1.95, 2.5];
const FAST = [0, 0.05];
const legsOf = new WeakMap<Ape, [near: Leg, far: Leg]>();
/** The legs of one, near by and from further off, worked out once. */
function kindsOfLeg(a: Ape) {
  const had = legsOf.get(a);
  if (had) return had;
  const [upper, lower] = a.fur;
  const near: Leg = {
    long: a.hip * 1.06,
    bend: -1,
    thick: 0.56,
    thin: 0.4,
    upper,
    lower,
    half: 0.5,
    haunch: upper,
    big: 1.3,
  };
  const both: [Leg, Leg] = [near, { ...near, haunch: null }];
  legsOf.set(a, both);
  return both;
}

export function ape(r: Rig, p: Big, a: Ape) {
  const beat = p.gait > 0 ? 1 : 0;
  const turn = (p.s / (a.hip * LONG[beat] + p.v * FAST[beat])) * TAU;
  work(p);
  const { act, at } = p;
  const { roar, crouch, leap, up, stoop, lift, threw, hides, tired } = does;
  const breath = Math.sin(p.t * (1.6 + tired * 5) + p.n) * (0.015 + tired * 0.04);
  const bob = Math.abs(Math.sin(turn)) * 0.1 * p.go;
  const cowers = hides && act === YIELD;
  const sink = crouch * 0.5 + stoop * 0.62 + p.go * 0.1 + tired * 0.12 + (cowers ? 0.12 : 0);
  const y = a.hip - sink + bob + leap;
  const lean =
    -0.1 * p.go -
    (beat ? 0.14 * p.go : 0) -
    tired * 0.24 -
    stoop * 0.85 +
    lift * 0.28 -
    threw * 0.6 +
    roar * 0.2 -
    crouch * 0.3 +
    up * 0.2 -
    hides * 0.12;
  for (let i = 0; i < 2; i++) foot(r, p, a, i, beat, y);
  r.push()
    .move(0, y + breath * 0.4, 0)
    .ry(Math.sin(turn) * 0.13 * p.go)
    .rx(lean)
    .rz(Math.sin(turn) * 0.05 * p.go + (cowers ? Math.sin(at * 9) * 0.025 : 0));
  blocks(r, a.body, p.far);
  blocks(r, a.trim, p.far);
  if (p.coat.length) coat(r, p, a.body, a.hip, a.size, 0.4);
  a.extra?.(r, p);
  for (const s of SIDES) {
    reachOut(p, a, s, turn, beat, breath);
    arm(r, s, a);
    r.box(0.44, 0.4, 0.42, a.skin);
    if (!p.far) r.box(0.5, 0.2, 0.48, a.fur[1], 0, 0.2, 0.02);
    r.pop();
  }
  const [, sy, z] = a.shoulder;
  if (act === HURL && at > 0.26 && at < WIND.hurl) {
    const k = smooth((at - 0.3) / 0.32);
    r.push().move(0, mix(-0.3, sy + a.arm * 0.74 + 0.6, k), mix(-1.2, 0, k));
    a.throws(r, 1);
    r.pop();
  }
  // Its head keeps level while the rest of it does as it does.
  r.push()
    .move(0, sy + 0.16, z - 0.24)
    .ry(p.turn * 0.9 + (act === YIELD && !hides ? Math.sin(at * 6) * 0.3 : 0))
    .rx(-lean * 0.75 + roar * 0.3 - hides * 0.25 - tired * 0.2);
  a.head(r, p, Math.max(roar, up * 0.7, threw * 0.6, tired * 0.7));
  r.pop().pop();
}
/** One leg from a hip `y` up, `i` being 0 for the left. */
function foot(r: Rig, p: Big, a: Ape, i: number, beat: number, y: number) {
  const s = SIDES[i];
  const { leap } = does;
  const f = stride(p, a.hip, s * a.out, 0, i, beat, 0.3);
  const air = leap > 0.05;
  const fy = air ? leap + 0.12 : f.y + f.up;
  const fz = air ? 0.25 : f.z;
  leg(r, kindsOfLeg(a)[p.far ? 1 : 0], s * a.out, y, 0.04, fy + 0.2, fz);
  if (p.far > 1) return;
  r.push()
    .move(s * a.out, fy, fz)
    .ry(-s * 0.1)
    .rx(f.up && !air ? -0.45 * Math.min(1, f.up * 3) : 0)
    .up(0.48, 0.24, 0.86, a.fur[1], 0, 0, -0.14);
  if (!p.far) {
    r.up(0.44, 0.16, 0.16, a.skin, 0, 0, -0.62);
    for (let k = 0; k < 4; k++) r.up(0.09, 0.12, 0.1, a.skin, -0.165 + k * 0.11, 0, -0.73);
  }
  r.pop();
}
/** Works out where its hand on side `s` is: swinging by its side, or wherever what it is doing has it. */
function reachOut(p: Big, a: Ape, s: number, turn: number, beat: number, breath: number) {
  const { roar, wind, crouch, up, stoop, lift, threw, hides, peek, brow } = does;
  const [x, sy, z] = a.shoulder;
  const right = s > 0;
  const swing = Math.sin(turn + (right ? 0 : Math.PI)) * p.go * (0.62 + 0.2 * beat);
  // It beats its chest as it roars.
  const drum = p.act === WARN ? Math.max(0, Math.sin(p.at * 19 + (right ? 0 : Math.PI))) : 0;
  hand.x = s * (x + 0.2 + breath);
  hand.y = sy - a.arm * 0.94 + Math.abs(swing) * 0.2;
  hand.z = z - 0.1 - swing;
  reach(roar, s * (0.42 + 0.7 * drum), sy - 0.45 + drum * 0.2, -0.72 - drum * 0.3);
  reach(up, s * 1.05, sy + a.arm * 0.86, -0.3);
  reach(crouch * (wind > 1 ? 1 : 0), s * 0.9, 0.1, -1.2);
  reach(stoop, s * 0.45, -0.35, -1.15);
  reach(lift, s * 0.62, sy + a.arm * 0.74, 0.1);
  reach(threw, s * 0.5, sy - 0.1, -a.arm * 0.95);
  if (right) reach(brow, 0.3, sy + 0.62, -0.72);
  const looks = right ? peek : 0;
  reach(hides, s * (0.2 + looks * 0.42), sy + 0.44 - looks * 0.18, -0.86);
}

/** A row of fur hanging in points: how many, across how much, and where it hangs from. */
type Fringe = { n: number; wide: number; y: number; z: number; long: number };
export const fringe = (c: string, { n, wide, y, z, long }: Fringe): Block[] =>
  Array.from({ length: n }, (_, i) => [
    (wide / n) * 0.86,
    long * (i % 2 ? 1 : 0.62),
    0.12,
    c,
    (i - (n - 1) / 2) * (wide / n),
    y - long * (i % 2 ? 0.5 : 0.31),
    z,
    0,
  ]);
/** A pair of eyes in front: how far out, up and ahead each is, how big, and the colour of the brows. */
export type Gaze = { x: number; y: number; z: number; big: number; brow: string };
/** Wide when it roars and shut when it has had enough. */
export function gaze(r: Rig, p: Big, { x, y, z, big: k, brow }: Gaze) {
  if (p.far > 1) return;
  const shut = p.over ? 1 : nowAndThen(p, 4.7, 0.14);
  for (const s of SIDES) {
    r.box(k * 1.5, shut ? k * 0.4 : k * 1.45, 0.05, shut ? brow : '#fffaf0', s * x, y, z);
    if (!shut) {
      r.box(k * 0.72, k * 0.86, 0.05, INK, s * x + p.turn * 0.03, y - k * 0.1, z - 0.025);
      if (!p.far) r.box(k * 0.26, k * 0.26, 0.05, GLINT, s * x + k * 0.16, y + k * 0.2, z - 0.045);
    }
    if (!p.far)
      r.push()
        .move(s * x, y + k * 1.1, z - 0.03)
        .rz(s * (p.cross ? 0.42 : -0.12))
        .box(k * 2.1, k * 0.55, 0.12, brow)
        .pop();
  }
}
