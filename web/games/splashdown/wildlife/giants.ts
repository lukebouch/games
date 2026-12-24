// What the legends look like (legends.ts), and what they leave about: footprints, snowmen, a hut. Each is drawn from what it is doing and how long it has been, so what is coming is there to be seen before it comes.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, beast, blocks, clamp01, coat, egg, eyes, leg, mix, nowAndThen, stem, stride, wings, type Block, type Bones, type Pose, type Wing } from './bones.ts';
import { BLOWS, LEGENDS, LETS, WIND } from './legends.ts';
import { TICK } from '../../../shared/protocol.ts';
import { BOLT, CHARGE, HIDE, HURL, LOOK, SPOUT, STAMP, WARN, YIELD } from './way.ts';

/** An animal's pose, and besides that how many seconds it has been doing what it is, how much it has had of it, 0 to 1, whether it is cross and whether it has given up. */
export type Big = Pose & { at: number; hurt: number; cross: number; over: boolean };
const PI = Math.PI, smooth = (u: number) => { u = clamp01(u); return u * u * (3 - 2 * u); };
/** Up from 0 at `a` to 1 at `b`, and down again between `c` and `d`. */
const hump = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const LET = LETS * TICK;

/** An arm in two parts from a shoulder to a hand, its elbow out to the side, back and down. */
function arm(r: Rig, s: number, sx: number, sy: number, sz: number, hx: number, hy: number, hz: number, long: number, t: number, thin: number, upper: string, lower: string) {
  let x = hx - sx, y = hy - sy, z = hz - sz; const l = Math.hypot(x, y, z) || 1, d = Math.min(l, long * 0.985), k = d / l;
  x *= k; y *= k; z *= k;
  // Square to the way it reaches.
  let bx = s * 0.75, by = -0.35, bz = 0.55; const on = (bx * x + by * y + bz * z) / (d * d);
  bx -= x * on; by -= y * on; bz -= z * on;
  const b = Math.hypot(bx, by, bz) || 1, out = Math.sqrt(Math.max(0, long * long / 4 - d * d / 4)) / b, ex = sx + x / 2 + bx * out, ey = sy + y / 2 + by * out, ez = sz + z / 2 + bz * out;
  r.bone(sx, sy, sz, ex, ey, ez, t * 1.3, t, upper); r.bone(ex, ey, ez, sx + x, sy + y, sz + z, t, thin * 1.15, lower);
  return r.push().move(sx + x, sy + y, sz + z);
}

// ---- On two legs: Bigfoot and the Yeti
type Ape = {
  fur: readonly [string, string, string]; skin: string; /** How high its hips are, and how far apart. */ hip: number; out: number;
  body: readonly Block[]; trim: readonly Block[]; shoulder: readonly [x: number, y: number, z: number]; arm: number; size: readonly [number, number, number];
  head(r: Rig, p: Big, mouth: number): void; /** What it throws. */ throws(r: Rig, big: number): void; extra?(r: Rig, p: Big): void;
};
/** Where one hand is, from between its hips. */
const hand = [0, 0, 0];
function ape(r: Rig, p: Big, a: Ape) {
  const { act, at } = p, beat = p.gait > 0 ? 1 : 0, turn = p.s / (a.hip * [1.95, 2.5][beat] + p.v * [0, 0.05][beat]) * PI * 2, tired = p.hurt > 0.55 && !p.over ? (p.hurt - 0.55) * 1.4 : 0;
  // How far into each thing it does it is.
  const roar = act === WARN ? hump(at, 0, 0.3, 1.05, 1.3) : 0, wind = act === STAMP ? at / WIND.stamp : 0, crouch = act === STAMP ? hump(wind, 0, 0.4, 0.46, 0.6) + hump(at, WIND.stamp - 0.02, WIND.stamp + 0.05, WIND.stamp + 0.25, WIND.stamp + 0.8) : 0;
  const leap = act === STAMP && wind > 0.5 && wind < 1 ? Math.sin((wind - 0.5) * 2 * PI) * 1.9 : 0, up = act === STAMP ? hump(wind, 0.3, 0.6, 0.9, 1) : 0;
  const stoop = act === HURL ? hump(at, 0, 0.26, 0.34, 0.6) : 0, lift = act === HURL ? hump(at, 0.3, 0.62, WIND.hurl - 0.12, WIND.hurl) : 0, threw = act === HURL ? hump(at, WIND.hurl - 0.1, WIND.hurl, WIND.hurl + 0.15, WIND.hurl + 0.7) : 0;
  const hides = p.over && (act === YIELD || act === BOLT) ? act === BOLT ? 1 : smooth((at - 0.5) / 0.6) : 0, peek = act === YIELD ? hump(at, 2.7, 2.9, 3.5, 3.7) : 0, brow = act === LOOK ? hump(at, 0.3, 0.6, 2.6, 3) : 0;
  const breath = Math.sin(p.t * (1.6 + tired * 5) + p.n) * (0.015 + tired * 0.04), bob = Math.abs(Math.sin(turn)) * 0.1 * p.go, sink = crouch * 0.5 + stoop * 0.62 + p.go * 0.1 + tired * 0.12 + (hides && act === YIELD ? 0.12 : 0);
  const y = a.hip - sink + bob + leap, lean = -0.1 * p.go - (beat ? 0.14 * p.go : 0) - tired * 0.24 - stoop * 0.85 + lift * 0.28 - threw * 0.6 + roar * 0.2 - crouch * 0.3 + up * 0.2 - hides * 0.12;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, f = stride(p, a.hip, s * a.out, 0, i, beat, 0.3), air = leap > 0.05;
    const fy = air ? leap + 0.12 : f.y + f.up, fz = air ? 0.25 : f.z;
    leg(r, s * a.out, y, 0.04, fy + 0.2, fz, a.hip * 1.06, -1, 0.56, 0.4, a.fur[0], a.fur[1], 0.5, p.far ? null : a.fur[0], 1.3);
    if (p.far < 2) {
      r.push().move(s * a.out, fy, fz).ry(-s * 0.1).rx(f.up && !air ? -0.45 * Math.min(1, f.up * 3) : 0).ball(0.52, 0.34, 0.98, a.fur[1], 0, 0.13, -0.14);
      if (!p.far) for (let k = 0; k < 3; k++) r.ball(0.17, 0.17, 0.26, a.skin, -0.15 + k * 0.15, 0.085, -0.56 - (k === 1 ? 0.03 : 0));
      r.pop();
    }
  }
  r.push().move(0, y + breath * 0.4, 0).ry(Math.sin(turn) * 0.13 * p.go).rx(lean).rz(Math.sin(turn) * 0.05 * p.go + (hides && act === YIELD ? Math.sin(at * 9) * 0.025 : 0));
  blocks(r, a.body, p.far); blocks(r, a.trim, p.far);
  if (p.coat.length) coat(r, p, a.body, a.hip, a.size, 0.4);
  a.extra?.(r, p);
  const [x, sy, z] = a.shoulder;
  for (const s of SIDES) {
    const swing = Math.sin(turn + (s > 0 ? 0 : PI)) * p.go * (0.62 + 0.2 * beat), drum = act === WARN ? Math.max(0, Math.sin(at * 19 + (s > 0 ? 0 : PI))) : 0;
    hand[0] = s * (x + 0.2 + breath); hand[1] = sy - a.arm * 0.94 + Math.abs(swing) * 0.2; hand[2] = z - 0.1 - swing;
    const to = (k: number, hx: number, hy: number, hz: number) => { if (k > 0) { hand[0] = mix(hand[0], hx, k); hand[1] = mix(hand[1], hy, k); hand[2] = mix(hand[2], hz, k); } };
    to(roar, s * (0.42 + 0.7 * drum), sy - 0.45 + drum * 0.2, -0.72 - drum * 0.3); to(up, s * 1.05, sy + a.arm * 0.86, -0.3); to(crouch * (wind > 1 ? 1 : 0), s * 0.9, 0.1, -1.2);
    to(stoop, s * 0.45, -0.35, -1.15); to(lift, s * 0.62, sy + a.arm * 0.74, 0.1); to(threw, s * 0.5, sy - 0.1, -a.arm * 0.95);
    if (s > 0) to(brow, 0.3, sy + 0.62, -0.72);
    to(hides, s * (0.2 + (s > 0 ? peek * 0.42 : 0)), sy + 0.44 - (s > 0 ? peek * 0.18 : 0), -0.86);
    const h = arm(r, s, s * x, sy, z, hand[0], hand[1], hand[2], a.arm, 0.5, 0.42, a.fur[0], a.fur[1]);
    h.ball(0.5, 0.46, 0.48, a.skin);
    r.pop();
  }
  if (act === HURL && at > 0.26 && at < WIND.hurl) { const k = smooth((at - 0.3) / 0.32); r.push().move(0, mix(-0.3, sy + a.arm * 0.74 + 0.6, k), mix(-1.2, 0, k)); a.throws(r, 1); r.pop(); }
  // Its head keeps level while the rest of it does as it does.
  r.push().move(0, sy + 0.16, z - 0.24).ry(p.turn * 0.9 + (act === YIELD && !hides ? Math.sin(at * 6) * 0.3 : 0)).rx(-lean * 0.75 + roar * 0.3 - hides * 0.25 - tired * 0.2);
  a.head(r, p, Math.max(roar, up * 0.7, threw * 0.6, tired * 0.7));
  r.pop().pop();
}
/** Fur hanging in points from under a row, `n` of them, across `w`. */
const fringe = (c: string, n: number, w: number, y: number, z: number, h: number, d = 0.16): Block[] => Array.from({ length: n }, (_, i) => { const k = h * (i % 2 ? 1 : 0.7), x = (i - (n - 1) / 2) * (w / n); return egg(w / n * 1.15, k * 1.5, d, c, x, y - k * 0.4, z * (1 - (x / w) ** 2 * 1.1), 0); });
/** Two eyes in front, wide when it roars and shut when it has had enough. */
function gaze(r: Rig, p: Big, x: number, y: number, z: number, k: number, brow: string) {
  if (p.far > 1) return;
  const shut = p.over ? 1 : nowAndThen(p, 4.7, 0.14);
  for (const s of SIDES) {
    r.ball(k * 1.6, shut ? k * 0.4 : k * 1.6, 0.09, shut ? brow : '#fffaf0', s * x, y, z);
    if (!shut) { r.ball(k * 0.85, k * 0.95, 0.06, INK, s * x + p.turn * 0.03, y - k * 0.05, z - 0.028); if (!p.far) r.ball(k * 0.3, k * 0.3, 0.05, GLINT, s * x + k * 0.16, y + k * 0.2, z - 0.045); }
    if (!p.far) r.push().move(s * x, y + k * 1.1, z - 0.03).rz(s * (p.cross ? 0.42 : -0.12)).pill(k * 2.2, k * 0.6, 0.14, brow).pop();
  }
}

const FOOT = ['#7a4a2b', '#5e351f', '#b5763c'] as const;
const BIGFOOT: Ape = {
  fur: FOOT, skin: '#e3b878', hip: 1.55, out: 0.42, shoulder: [0.86, 1.14, 0.02], arm: 1.95, size: [1.4, 2.1, 3.6],
  body: [egg(1.9, 1.3, 1.24, FOOT[0], 0, 0.88, 0.02), egg(1.5, 1.3, 1.14, FOOT[0], 0, 0.25, 0.02)],
  trim: [
    egg(1.16, 1.3, 0.5, FOOT[2], 0, 0.55, -0.4, 1),
    ...fringe(FOOT[1], 5, 1.6, 0.66, 0.6, 0.5), ...fringe(FOOT[1], 5, 1.3, -0.1, 0.5, 0.5), ...fringe(FOOT[1], 5, 1.3, -0.14, -0.48, 0.46),
    // What it has walked through.
    egg(0.24, 0.08, 0.18, '#7fb34a', 0.5, 1.42, 0.2, 0), egg(0.18, 0.08, 0.24, '#e3a83c', -0.46, 1.43, 0.2, 0), egg(0.18, 0.16, 0.06, '#7fb34a', 0.4, 0.9, 0.58, 0),
  ],
  head(r, p, mouth) {
    r.ball(0.98, 1.12, 0.96, FOOT[0], 0, 0.36, 0.02);
    if (p.far < 2) r.ball(0.72, 0.66, 0.3, '#e3b878', 0, 0.3, -0.36).pill(0.86, 0.19, 0.24, FOOT[1], 0, 0.58, -0.4);
    // A ranger's hat it found, much too small for it, to know it by from any distance.
    if (!p.over || p.act === YIELD) { r.push().move(0.08, 0.9, 0.02).rz(-0.13).rx(0.05).can(0.92, 0.06, 0.92, '#d5b277', 0, 0.02, 0, 1, 0.8).can(0.48, 0.28, 0.48, '#d5b277', 0, 0.16, 0, 0.8, 0.5); if (!p.far) r.can(0.5, 0.08, 0.5, '#5e351f', 0, 0.08, 0).ball(0.12, 0.12, 0.05, '#ffd34d', 0, 0.13, -0.24); r.pop(); }
    gaze(r, p, 0.16, 0.38, -0.47, 0.11, FOOT[1]);
    if (p.far) return;
    // A nose as wide as its face, a beard, and a mouth that opens to roar.
    r.ball(0.28, 0.2, 0.22, '#c48a4e', 0, 0.26, -0.52).ball(0.8, 0.5, 0.4, FOOT[2], 0, -0.08 - mouth * 0.16, -0.32);
    r.ball(0.4, 0.07 + mouth * 0.26, 0.14, '#4a1f22', 0, 0.08 - mouth * 0.08, -0.48); if (mouth > 0.2) for (const s of SIDES) r.ball(0.08, 0.11, 0.06, '#fff6e0', s * 0.1, 0.12, -0.53);
    for (const s of SIDES) r.ball(0.16, 0.26, 0.18, '#e3b878', s * 0.48, 0.32, 0);
    for (let i = 0; i < 3; i++) r.push().move((i - 1) * 0.2, -0.24 - mouth * 0.16, -0.36).rx(PI).pill(0.24, 0.4, 0.18, FOOT[2], 0, i === 1 ? 0.1 : 0, 0, 0.3).pop();
  },
  throws: (r, k) => log(r, k),
};
/** A log with its bark on, for throwing. */
export function log(r: Rig, k: number) {
  r.push().ry(PI / 2).push().rx(PI / 2).can(0.68 * k, 2.3 * k, 0.68 * k, '#6b4226', 0, 0, 0, 1, 0.1); for (const s of SIDES) r.can(0.56 * k, 0.05, 0.56 * k, '#e6c08c', 0, s * 1.15 * k, 0); r.pop();
  r.bone(0, 0.2 * k, 0.4 * k, 0.1 * k, 0.75 * k, 0.6 * k, 0.2 * k, 0.13 * k, '#6b4226'); r.ball(0.4 * k, 0.3 * k, 0.4 * k, '#6fa24c', 0.1 * k, 0.85 * k, 0.65 * k).pop();
}

const ICE = ['#f3f7fd', '#d3e0f0', '#ffffff'] as const, COLD = '#84aed8', WOOL = ['#d8443c', '#fff3dc'] as const;
const YETI: Ape = {
  fur: ICE, skin: COLD, hip: 1.4, out: 0.52, shoulder: [1.02, 1.16, 0.02], arm: 1.9, size: [1.7, 2.5, 3.7],
  body: [egg(2.26, 1.4, 1.42, ICE[0], 0, 0.92, 0.02), egg(2.2, 1.6, 1.6, ICE[0], 0, 0.24, 0.04)],
  trim: [
    egg(1.36, 1.3, 0.5, ICE[1], 0, 0.36, -0.6, 1),
    ...fringe(ICE[1], 5, 1.9, 0.72, 0.68, 0.5), ...fringe(ICE[1], 6, 1.9, -0.16, 0.72, 0.52), ...fringe(ICE[1], 6, 1.9, -0.2, -0.68, 0.5),
  ],
  extra(r, p) {
    // Somebody's scarf, streaming out behind it.
    r.push().move(0, 1.4, -0.06).rx(-0.05).can(1.7, 0.32, 1.36, WOOL[0], 0, 0, 0, 0.94, 0.9); if (p.far < 2) r.can(1.72, 0.1, 1.38, WOOL[1], 0, 0, 0, 1, 0.6); r.pop(); if (p.far > 1) return;
    r.push().move(0.5, 1.34, 0.62).rx(0.5 + p.go * 0.7 + Math.sin(p.t * 3) * 0.08).soft(0.4, 1.2, 0.1, WOOL[0], 0, -0.6, 0, 0.8); if (!p.far) for (let i = 0; i < 2; i++) r.soft(0.42, 0.18, 0.12, WOOL[1], 0, -0.5 - i * 0.42, 0, 0.6); r.pop();
  },
  head(r, p, mouth) {
    r.ball(1.14, 1.12, 1.02, ICE[0], 0, 0.42, 0);
    if (p.far < 2) r.ball(0.84, 0.74, 0.3, COLD, 0, 0.34, -0.4).pill(0.98, 0.2, 0.26, ICE[2], 0, 0.64, -0.44);
    for (const s of SIDES) { r.bone(s * 0.46, 0.7, -0.02, s * 0.76, 0.92, -0.04, 0.24, 0.18, '#e6d6b2'); r.bone(s * 0.76, 0.92, -0.04, s * 0.78, 1.26, -0.1, 0.18, 0.05, '#e6d6b2'); }
    gaze(r, p, 0.19, 0.42, -0.5, 0.12, ICE[1]);
    if (p.far) return;
    r.ball(0.24, 0.17, 0.2, '#4f7fb3', 0, 0.3, -0.55).ball(0.52, 0.09 + mouth * 0.3, 0.14, '#27385c', 0, 0.12 - mouth * 0.08, -0.52);
    for (const s of SIDES) r.can(0.1, 0.19, 0.08, '#ffffff', s * 0.17, 0.12 - mouth * 0.18, -0.57, 0.2);
    // Icicles for a beard.
    for (let i = 0; i < 5; i++) { const l = 0.36 + (i * 7 % 3) * 0.12; r.push().move((i - 2) * 0.17, 0.06 - mouth * 0.14 - Math.abs(i - 2) * -0.03, -0.4).rx(PI).can(0.19, l, 0.19, i & 1 ? '#bfe3ff' : ICE[2], 0, l / 2, 0, 0.1).pop(); }
  },
  throws: (r, k) => snowball(r, 0.95 * k, 0),
};
/** A snowball `d` across, rolled over by `turn`. */
export function snowball(r: Rig, d: number, turn: number) {
  r.push().rx(-turn).ball(d, d, d, ICE[0]);
  // Lumps in it, to see it roll by.
  for (let i = 0; i < 4; i++) r.push().rx(i * 1.7 + 0.4).rz(i * 2.1).ball(d * 0.5, d * 0.16, d * 0.4, ICE[i & 1 ? 1 : 2], 0, d * 0.45, 0).pop(); r.pop();
}
function yeti(r: Rig, p: Big) {
  const curl = p.over ? p.act === YIELD ? smooth((p.at - 4) / 1) : 1 : 0;
  if (curl) {
    // Rolled up in a ball of snow, all but its hands and feet, and away downhill.
    const d = mix(1.6, 2.9, curl), turn = p.s / (d / 2);
    r.push().move(0, d / 2, 0); snowball(r, d, turn);
    r.rx(-turn); for (const s of SIDES) { r.ball(0.44, 0.44, 0.9, COLD, s * 0.5, -d * 0.44, 0.5).ball(0.46, 0.42, 0.56, COLD, s * 0.9, d * 0.36, -0.7); r.ball(0.4, 0.34, 0.34, WOOL[0], s * 0.2, d * 0.48, 0.2); } r.pop();
    return;
  }
  if (p.act === CHARGE) {
    // On its belly, arms out in front, like a penguin.
    const k = smooth(p.at / 0.3); r.move(0, mix(0, 0.62, k), mix(0, 1.6, k)).rx(-k * 1.36).rz(Math.sin(p.at * 11) * 0.05);
  }
  ape(r, p, YETI);
}

// ---- In the lake
const MOSS = ['#3f8f6a', '#2f6e54', '#3f8f6a'] as const, BELLY = '#d9e6a6', WEED = ['#86b84b', '#6a9c3d', '#a7cf63'] as const;
const HUMP: readonly Block[] = [egg(2.8, 2.5, 4.3, MOSS[0], 0, 0.42, 0)];
const HUMPS: readonly Block[] = [
  egg(2.3, 1.1, 3.5, BELLY, 0, -0.35, 0, 1), egg(1.7, 0.5, 2.1, WEED[1], -0.1, 1.5, 0.1, 1), egg(0.9, 0.36, 1, WEED[2], 0.35, 1.62, -0.4, 0), egg(0.7, 0.24, 0.9, WEED[1], 1.1, 1.05, 0.7, 0), egg(0.7, 0.24, 0.8, WEED[1], -1.1, 1.05, -0.7, 0),
];
function mossy(r: Rig, p: Big) {
  const { act, at } = p, u = act === SPOUT ? at / WIND.spout : 0, puff = act === SPOUT ? hump(u, 0, 0.85, 1, 1.12) : 0, blows = act === SPOUT ? hump(at, WIND.spout - 0.12, WIND.spout, WIND.spout + BLOWS - 0.1, WIND.spout + BLOWS + 0.3) : 0;
  const roar = act === WARN ? hump(at, 0, 0.25, 1, 1.3) : 0, slap = act === STAMP ? hump(at, 0, WIND.stamp * 0.7, WIND.stamp * 0.86, WIND.stamp) : 0, tired = p.hurt > 0.5 && !p.over ? (p.hurt - 0.5) : 0;
  const over = p.over ? act === YIELD ? smooth(at / 1.1) : 1 : 0, sunk = act === HIDE ? smooth(at / 2.6) * 3.4 : 0, t = p.t, swim = Math.sin(t * 1.3 + p.s * 0.8) * 0.07;
  r.move(0, swim - sunk + (act === STAMP ? hump(at, WIND.stamp - 0.05, WIND.stamp, WIND.stamp + 0.1, WIND.stamp + 0.6) * 0.3 : 0), 0).rz(over * PI + (over < 1 ? 0 : Math.sin(t * 1.1) * 0.06)).rx(slap * 0.16 - puff * 0.1);
  if (over) r.move(0, -over * 1.1, 0);
  blocks(r, HUMP, p.far); blocks(r, HUMPS, p.far);
  if (p.coat.length) coat(r, p, HUMP, 0, [3.4, 2.4, 1.7], 0.52);
  // What has grown on its back: a little pine, reeds, a lily and a nest.
  if (!p.far && !over) {
    r.push().move(0.2, 1.6, 0.6).rz(0.12).can(0.12, 0.5, 0.12, '#7a5638', 0, 0.2, 0); for (let i = 0; i < 2; i++) r.can(0.8 - i * 0.2, 0.6, 0.8 - i * 0.2, '#3f7d43', 0, 0.62 + i * 0.36, 0, 0.08, 0.3); r.pop();
    for (let i = 0; i < 3; i++) r.push().move(-0.5 + i * 0.14, 1.5, -0.7 + (i % 2) * 0.2).rz(Math.sin(t * 1.2 + i) * 0.08 + (i - 1) * 0.12).pill(0.06, 0.8 + (i % 2) * 0.2, 0.06, WEED[1], 0, 0.36, 0).pill(0.13, 0.3, 0.13, '#7c4a2a', 0, 0.72 + (i % 2) * 0.1, 0).pop();
    r.can(0.56, 0.05, 0.56, '#4d9a58', 0.65, 1.52, -0.9).ball(0.26, 0.2, 0.26, '#ffc0d8', 0.65, 1.6, -0.9).can(0.5, 0.18, 0.5, '#8f6f45', -0.35, 1.72, 0.9, 1.15, 0.5).ball(0.28, 0.26, 0.4, '#fff4dc', -0.35, 1.88, 0.9).ball(0.19, 0.19, 0.19, '#fff4dc', -0.35, 2.05, 0.77 + Math.sin(t * 2) * 0.02).can(0.05, 0.05, 0.12, '#ff9f2e', -0.35, 2.04, 0.65);
  }
  // Two more humps and a tail, following on.
  const wave = (k: number) => Math.sin(t * 1.5 - k * 0.9 + p.s * 0.9) * 0.16;
  r.push().move(0, wave(1) - 0.1, 2.9).ball(1.9, 1.7, 2.8, MOSS[0], 0, 0.32, 0); if (!p.far) r.ball(1.1, 0.3, 1.3, WEED[1], 0, 1.06, 0.1); r.pop();
  r.push().move(0, wave(2) - 0.15 + slap * 0.5, 4.5).rx(slap * 0.75).ball(1.3, 1.1, 1.9, MOSS[0], 0, 0.25, 0).move(0, 0.25, 0.6).rx(0.35 + slap * 0.5 + wave(3) * 0.6); r.bone(0, 0, 0, 0, 0, 1.45, 0.72, 0.36, MOSS[0]); r.move(0, 0, 1.4).rx(0.2 + slap * 0.4);
  // Two flukes.
  for (const s of SIDES) r.push().move(s * (0.42 + slap * 0.15), 0, 0.42).ry(s * 0.8).ball(0.72, 0.18, 1.5 + slap * 0.4, MOSS[1]).pop();
  r.pop();
  // Flippers, paddling, or waved about in the air.
  for (const s of SIDES) for (const z of [-1, 1.2]) r.push().move(s * 1.15, 0.15, z).rz(-s * (0.3 + Math.sin(t * 2.2 + p.s + z) * 0.3 + (over ? Math.sin(at * 5 + z * 3 + s) * 0.4 : 0))).ball(1.9, 0.26, 0.86, MOSS[1], s * 0.62, 0, 0).pop();
  // A neck of short pieces, each turned a little on the last.
  const n = p.far > 1 ? 4 : 7, sway = Math.sin(t * 0.9) * 0.05, long = 4.3 / n;
  r.push().move(0, 0.8, -1.55).ry(p.turn * 0.25 * (1 - over));
  // Straight up is a quarter turn: how far each turns makes the bow of it.
  const base = mix(0.75 + tired * -0.5 + puff * 0.55 - blows * 0.5 + roar * 0.2 + slap * -0.2, -0.05, over), bow = mix(0.1 + puff * 0.08 - blows * 0.12 + roar * 0.05 - tired * 0.12, 0.02, over);
  let up = base; r.rx(base);
  for (let i = 0; i < n; i++) {
    const w = 1.1 - i / n * 0.42; r.bone(0, 0, 0.12, 0, 0, -long - 0.08, w, w - 0.05, MOSS[0]);
    if (p.far < 2) r.push().move(0, -w * 0.3, -long / 2).pill(w * 0.6, w * 0.5, long * 1.5, BELLY).pop();
    if (!p.far && i & 1) r.push().move(0, w / 2, -long / 2).rx(Math.sin(t * 1.6 + i) * 0.1).ball(0.4, 0.34, 0.62, WEED[1]).pop();
    r.move(0, 0, -long).rx(bow + Math.sin(t * 0.8 - i * 0.6) * 0.02 + sway * 0.3).ry(sway * 0.5 + p.turn * 0.08 * (1 - over)); up += bow;
  }
  // Its head, level, its cheeks full of lake and then its mouth open.
  const gape = Math.max(roar, blows, tired * 0.8, over ? 0.35 : 0), cheek = 1 + puff * 0.75;
  r.rx(-up + mix(0.05 + puff * 0.35 - blows * 0.1 + roar * 0.25 - tired * 0.5, 0, over)).ry(p.turn * 0.4 * (1 - over));
  r.ball(1.12, 0.92, 1.4, MOSS[0], 0, 0.12, -0.35).push().move(0, 0.06, -0.8).rx(gape * 0.12).ball(1.02, 0.6, 1.4, MOSS[0], 0, 0.02, -0.2);
  if (!p.far) for (const s of SIDES) r.ball(0.12, 0.12, 0.14, INK, s * 0.2, 0.2, -0.72); r.pop();
  r.push().move(0, -0.18, -0.3).rx(-gape * 0.62).ball(0.92, 0.3, 1.6, BELLY, 0, -0.06, -0.58); if (p.far < 2) r.ball(0.66, 0.12, 1.2, '#d9707e', 0, 0.06, -0.55);
  if (over && !p.far) r.ball(0.4, 0.12, 0.9, '#e88a94', 0.2, 0.1, -1.3);
  // A beard of weed.
  if (!p.far) for (let i = 0; i < 4; i++) r.push().move((i - 1.5) * 0.2, -0.1, -0.9 + (i & 1) * 0.3).rx(Math.sin(t * 1.4 + i) * 0.12 + PI).pill(0.2, 0.7 + (i * 3 % 3) * 0.14, 0.12, WEED[1], 0, 0.26, 0, 0.35).pop();
  r.pop();
  if (p.far < 2) for (const s of SIDES) {
    if (puff > 0.05) r.ball(0.44 * cheek, 0.56 * cheek, 0.8 * cheek, MOSS[2], s * (0.42 + 0.16 * puff), -0.02, -0.6);
    // Eyes up on top, a mossy brow over each, and two small horns.
    const shut = nowAndThen(p, 5.1, 0.16) || over;
    r.ball(0.44, 0.44, 0.44, MOSS[0], s * 0.34, 0.5, -0.42);
    if (over) r.push().move(s * 0.34, 0.54, -0.61).rz(0.78).pill(0.3, 0.07, 0.06, INK).pill(0.07, 0.3, 0.06, INK).pop();
    else { r.ball(0.32, shut ? 0.07 : 0.32, 0.14, shut ? MOSS[1] : '#fff9e4', s * 0.34, 0.54, -0.6); if (!shut) r.ball(0.16, 0.2, 0.08, INK, s * 0.34, 0.53, -0.645).ball(0.055, 0.055, 0.04, GLINT, s * 0.34 + 0.03, 0.58, -0.68); }
    r.push().move(s * 0.34, 0.72, -0.46).rz(s * (p.cross ? 0.35 : -0.1)).pill(0.5, 0.17, 0.44, WEED[p.cross ? 1 : 0]).pop();
    r.push().move(s * 0.3, 0.42, 0.06).rx(0.5).rz(-s * 0.2).can(0.18, 0.48, 0.18, '#e8dcb0', 0, 0.2, 0, 0.35, 0.4).pop();
  }
  r.pop();
}

// ---- On the beach
const CRAB = ['#ee7a2f', '#ee7a2f', '#ffa04a'] as const, STRIPE = ['#e4493f', '#fff6e4'] as const;
const HUT: readonly Block[] = [[3.7, 2.5, 3.5, STRIPE[1], 0, 1.25, 0, 2, 0.05]];
/** A beach hut, its floor at the rig's place and its door to the front. */
export function hut(r: Rig, p: Pose | null, far: number, open: number) {
  blocks(r, HUT, 0);
  if (far > 1) { r.box(3.74, 2.4, 1.6, STRIPE[0], 0, 1.3, 0).box(1.6, 2.4, 3.54, STRIPE[0], 0, 1.3, 0); }
  else for (const s of SIDES) { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.98; r.box(0.49, 2.5, 0.06, STRIPE[0], x, 1.25, s * 1.76); r.box(0.06, 2.5, 0.46, STRIPE[0], s * 1.86, 1.25, x * 0.94); } }
  r.soft(3.9, 0.22, 3.7, '#a97c52', 0, 0.02, 0, 0.4);
  // Gable ends, a roof of two halves, and a flag.
  for (const s of SIDES) { if (far < 2) for (let i = 0; i < 4; i++) r.box(3.5 - i * 0.95, 0.3, 0.08, i & 1 ? STRIPE[0] : STRIPE[1], 0, 2.62 + i * 0.29, s * 1.72); r.push().move(s * 1.02, 3.12, 0).rz(-s * 0.62).box(2.7, 0.18, 4.1, '#4a90b8').box(2.72, 0.08, 4.14, '#fff6e4', 0, -0.1, 0); if (!far) for (let i = 0; i < 4; i++) r.box(0.1, 0.05, 4.12, '#3b7a9f', (i - 1.5) * 0.62, 0.1, 0); r.pop(); }
  if (p && p.coat.length) coat(r, p, HUT, 0, [3.6, 3.7, 2.6], 0.55);
  if (far > 1) return;
  r.box(0.3, 0.2, 4.2, '#fff6e4', 0, 3.86, 0).push().move(0, 3.9, -1.7).up(0.08, 1.2, 0.08, '#d8d2c4').box(0.03, 0.4, 0.7, '#ffd34d', 0, 1, 0.4 + Math.sin((p?.t ?? 0) * 4) * 0.03).pop();
  // The door, a round window over it, a ring to throw and a string of floats.
  r.box(1.3, 1.95, 0.05, '#fff6e4', 0, 1.02, -1.8).push().move(-0.55, 1, -1.84).ry(-open * 1.9).box(1.1, 1.8, 0.08, '#2f82c4', 0.55, 0, 0);
  if (!far) r.ball(0.12, 0.12, 0.12, '#ffd34d', 0.95, 0, -0.06).box(0.5, 0.06, 0.03, '#256aa3', 0.55, 0.5, -0.05).box(0.5, 0.06, 0.03, '#256aa3', 0.55, -0.4, -0.05);
  r.pop().box(1.1, 1.8, 0.03, '#3a2a30', 0, 1, -1.8).push().move(0, 2.72, -1.8).rx(PI / 2).can(0.56, 0.07, 0.56, '#fff6e4').can(0.38, 0.1, 0.38, '#8fd0ec').pop();
  if (far) return;
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; r.push().move(1.92, 1.5, 0.3).rx(a).pill(0.14, 0.2, 0.44, i & 1 ? STRIPE[0] : '#ffffff', 0, 0.44, 0).pop(); }
  for (let i = 0; i < 5; i++) r.ball(0.24, 0.24, 0.24, ['#ffd34d', '#5fc06a', '#f08a3c'][i % 3], -1.4 + i * 0.7, 2.44 - Math.sin(i / 4 * PI) * 0.2, -1.88);
}
function hermit(r: Rig, p: Big) {
  const { act, at, t } = p, roar = act === WARN ? hump(at, 0, 0.3, 1.1, 1.4) : 0, slam = act === STAMP ? hump(at, 0, WIND.stamp * 0.65, WIND.stamp * 0.88, WIND.stamp) : 0, hit = act === STAMP ? hump(at, WIND.stamp - 0.02, WIND.stamp, WIND.stamp + 0.2, WIND.stamp + 0.6) : 0;
  const bare = p.over ? act === YIELD ? smooth((at - 1) / 0.5) : 1 : 0, tired = p.hurt > 0.5 && !p.over ? p.hurt - 0.5 : 0, sunk = act === HIDE ? smooth(at / 2.4) * 3 : 0;
  // Nobody about: it is a beach hut, with two eyes looking out from under it.
  const shut = !p.cross && !p.over && p.go < 0.3 && act !== WARN && act !== STAMP ? 1 - p.go / 0.3 : 0, y = mix(1.35, 0.25, shut) + roar * 0.45 + slam * 0.5 - hit * 0.5 - tired * 0.6 + Math.abs(Math.sin(p.s * 1.6)) * 0.16 * p.go;
  r.move(0, -sunk, 0);
  if (shut < 0.9) for (const s of SIDES) for (let i = 0; i < 3; i++) {
    // Legs out to both sides, each planted a while and then on to the next place, the way it goes being sideways.
    const u = ((p.s * 0.42 + i * 0.37 + (s > 0 ? 0.5 : 0)) % 1 + 1) % 1, on = u < 0.6 ? 1 : 0, go = (on ? 0.5 - u / 0.6 : (u - 0.6) / 0.4 - 0.5) * 1.5 * p.go, up = on ? 0 : Math.sin((u - 0.6) / 0.4 * PI) * 0.8 * p.go;
    const x = s * mix(3, 1.6, shut) + go * (p.lean < 0 ? -1 : 1), z = (i - 1) * 1.35 + 0.3, fy = p.floor(x, z) + up, kx = s * mix(2.35, 1.4, shut), ky = y + 1.1 - shut * 0.8;
    r.bone(s * 1.35, y + 0.1, z * 0.6, kx, ky, z * 0.9, 0.5, 0.44, CRAB[0]); r.bone(kx, ky, z * 0.9, x, fy + 0.04, z, 0.44, 0.12, CRAB[1]); if (p.far < 2) r.ball(0.2, 0.36, 0.2, '#5a2a24', x, fy + 0.14, z);
  }
  r.push().move(0, y, 0).rz(Math.sin(p.s * 1.6) * 0.05 * p.go + (act === YIELD ? Math.sin(at * 14) * 0.04 * (1 - bare) : 0)).rx(roar * 0.12 + slam * 0.22 - hit * 0.2);
  r.ball(3.4, 1.5, 3, CRAB[0], 0, 0.35, -0.3); if (p.far < 2) r.ball(2.9, 0.9, 2.5, '#ffd9b0', 0, 0, -0.35);
  if (!bare) { r.push().move(0, 0.7, 0.35).rx(-0.05).rz(Math.sin(t * 0.9) * 0.012 + Math.sin(p.s * 1.6 - 0.6) * 0.05 * p.go); hut(r, p, p.far, 0); r.pop(); }
  else {
    // What it kept in there, pink and curled, and nobody was meant to see it.
    for (let i = 0; i < 5; i++) { const a = i * 0.62; r.ball(1.6 - i * 0.24, 1.15 - i * 0.14, 1.05 - i * 0.08, i & 1 ? '#ffb7b0' : '#f79a98', 0, 0.75 + Math.sin(a) * 1.1, 0.7 + (1 - Math.cos(a)) * 0.9); }
  }
  // Eyes on stalks.
  for (const s of SIDES) {
    const wide = 0.62 + roar * 0.2, a = Math.sin(t * 1.1 + s) * 0.12, look = p.turn * 0.2; r.push().move(s * 0.55, 0.7, -1.5).rz(-s * (0.12 + a)).rx(-0.12 + tired).pill(0.22, mix(1.15, 0.8, shut), 0.22, CRAB[1], 0, mix(0.52, 0.35, shut), 0).move(look, mix(1.25, 0.9, shut), 0).ball(0.64, wide * 1.08, 0.6, '#fffaf0');
    if (p.far < 2) r.ball(0.3, 0.36, 0.12, INK, look, 0, -0.27).ball(0.11, 0.11, 0.06, GLINT, look + 0.06, 0.09, -0.325);
    if (!p.far) { r.ball(0.7, 0.34, 0.66, CRAB[0], 0, 0.26 - (p.over ? 0.1 : 0), 0.04); if (p.cross) r.push().move(0, 0.36, -0.2).rz(s * 0.4).pill(0.74, 0.17, 0.34, CRAB[1]).pop(); }
    r.pop();
  }
  if (!p.far) { r.ball(0.9, 0.12 + roar * 0.34, 0.24, '#5a1f24', 0, 0.2, -1.72); for (const s of SIDES) r.push().move(s * 0.35, 0.1, -1.7).rx(Math.sin(t * 6 + s) * 0.2).pill(0.15, 0.55, 0.15, CRAB[2], 0, -0.1, 0).pop(); for (const s of SIDES) r.limb(s * 0.3, 0.7, -1.5, s * 1.3, 1.6 + Math.sin(t * 2 + s) * 0.2, -2.2, 0.06, CRAB[1]); }
  // Claws: one big, one very big. They clack when it is cross, and one of them has a flag in it at the end.
  if (shut < 0.85) for (const s of SIDES) {
    const k = s > 0 ? 1.3 : 0.95, high = roar * 1.5 + slam * 2.6 - hit * 1 + (p.over && s > 0 && !sunk ? 1.6 : 0), clack = p.cross || roar ? Math.max(0, Math.sin(t * (roar ? 17 : 5) + s)) : 0.25, x = s * (1.9 + roar * 0.4 - hit * 0.4), hy = 0.6 + high, z = -2.1 - hit * 0.5 + slam * 0.6;
    r.bone(s * 1.3, 0.3, -1.1, s * 2.1, 0.5 + high * 0.45, -1.5, 0.54, 0.46, CRAB[0]); r.bone(s * 2.1, 0.5 + high * 0.45, -1.5, x, hy, z, 0.46, 0.4, CRAB[1]);
    r.push().move(x, hy, z).ry(s * 0.32).rx(0.25 + high * 0.28).ball(1.2 * k, 1 * k, 1.3 * k, CRAB[0], 0, 0, -0.4 * k).push().move(0, 0.2 * k, -0.85 * k).rx(clack * 0.75).ball(0.86 * k, 0.52 * k, 1.5 * k, CRAB[2], 0, 0.05, -0.4 * k); if (p.far < 2) r.ball(0.6 * k, 0.3 * k, 1.2 * k, '#fff2d8', 0, -0.1 * k, -0.42 * k); r.pop();
    r.ball(0.66 * k, 0.4 * k, 1.35 * k, CRAB[1], 0, -0.26 * k, -1.0 * k);
    if (p.over && s > 0) r.push().move(0, 0.1, -1.2).rz(Math.sin(at * 7) * 0.35).can(0.09, 2, 0.09, '#a97c52', 0, 1, 0).soft(1.1, 0.75, 0.05, '#ffffff', 0.58, 1.6, 0, 0.3).pop();
    r.pop();
  }
  r.pop();
}

// ---- In the sky
const NIGHT = ['#2f3a86', '#5a3f8f', '#9ab8f0'] as const, FIRE = '#ffd23f', PLUCKED = ['#f6aca2', '#e88f88'] as const;
const SKIN: readonly Block[] = [egg(1.6, 1.45, 3.6, NIGHT[0], 0, 0, 0)];
const SPAN: Wing = { at: [0.6, 0.25, -0.3], inner: 2.5, outer: 2.9, broad: 2.1, tip: 1.5, c: [NIGHT[0], NIGHT[1]], beat: 0.55, glide: 0.45, fingers: NIGHT[0], edge: FIRE };
const BALD: Wing = { at: [0.5, 0.2, -0.3], inner: 1.5, outer: 1.3, broad: 0.7, tip: 0.5, c: PLUCKED, beat: 3.6, glide: 0 };
function thunderbird(r: Rig, p: Big) {
  const bare = p.over && (p.at > LET || p.act !== YIELD) && p.hurt >= 1, t = p.t, angry = p.cross;
  r.rx(Math.sin(t * 0.7) * 0.04 - p.climb * 0.3).rz(p.lean * 0.8 + (p.over && !bare ? Math.sin(t * 9) * 0.5 : 0));
  if (bare) {
    r.ball(1.25, 1.15, 2.7, PLUCKED[0]);
    // What it wears under all that.
    r.ball(1.36, 1.24, 1.3, '#ffffff', 0, -0.02, 0.6); if (p.far < 2) for (let i = 0; i < 6; i++) { const a = i * 1.05; r.ball(0.26, 0.26, 0.26, '#e4493f', Math.cos(a) * 0.55, Math.sin(a) * 0.5, 0.42 + (i & 1) * 0.35); }
    for (let i = 0; i < 3; i++) r.push().move((i - 1) * 0.2, 0.2, 1.4).ry((i - 1) * -0.4).ball(0.2, 0.07, 0.9, NIGHT[1], 0, 0, 0.3).pop();
    for (const s of SIDES) r.limb(s * 0.25, -0.4, 0.5, s * 0.3, -1.2 + Math.sin(t * 16 + s) * 0.2, 0.7, 0.12, '#f0a030');
    wings(r, p, BALD);
  } else {
    blocks(r, SKIN, p.far); if (p.coat.length) coat(r, p, SKIN, 0.75, [4.4, 1.5, 1.5], 0.42);
    r.ball(1.36, 1.1, 2.9, NIGHT[2], 0, -0.24, -0.12);
    if (p.far < 2) for (let i = 0; i < 3; i++) r.push().move(0, -0.72 + Math.abs(i - 1) * 0.1, -0.7 + i * 0.6).pill(0.8 - Math.abs(i - 1) * 0.15, 0.14, 0.16, FIRE).pop();
    // A tail like a fan, each feather tipped with gold.
    const n = p.far > 1 ? 3 : 5; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * (n > 3 ? 0.28 : 0.4); r.push().move(0, 0, 1.9).ry(-a).rx(-0.08 + Math.abs(a) * 0.1).move(0, 0, -0.4).ball(n > 3 ? 0.66 : 0.9, 0.1, 2.9, i & 1 ? NIGHT[1] : NIGHT[0], 0, 0, 1.2).ball(n > 3 ? 0.46 : 0.66, 0.12, 0.8, FIRE, 0, 0, 2.3).pop(); }
    wings(r, p, SPAN);
    // Lightning worked into its wings.
    if (p.far < 2) for (const s of SIDES) { r.push().move(s * 0.6, 0.25, -0.3).rz(s * (Math.sin(t * SPAN.beat * PI * 2 + p.n * 2.1) * 0.62 + 0.1) * p.spread); for (let i = 0; i < 4; i++) r.push().move(s * (0.5 + i * 0.52), 0.09, i & 1 ? -0.3 : 0.25).ry(i & 1 ? 0.7 : -0.7).pill(0.17, 0.1, 1.05, FIRE).pop(); r.pop(); }
    for (const s of SIDES) r.push().move(s * 0.4, -0.6, 0.7).rx(0.7).ball(0.42, 0.8, 0.46, NIGHT[1], 0, -0.1, 0).pill(0.15, 0.5, 0.15, '#f0a030', 0, -0.5, 0).ball(0.44, 0.16, 0.6, '#f0a030', 0, -0.72, -0.1).pop();
  }
  // Its head: a hooked beak, a crest, and eyes that light up.
  const open = angry ? 0.3 + Math.max(0, Math.sin(t * 5)) * 0.3 : 0.05, c = bare ? PLUCKED : NIGHT;
  r.push().move(0, 0.35, -1.5).rx(-0.1).ry(p.turn * 0.5).ball(1, 0.96, 1.2, c[0], 0, 0.1, -0.16).push().move(0, 0.1, -0.55); stem(r, 0.52, 0.42, 0.78, '#ffb52e', 0.6); r.pop().push().move(0, 0.06, -1.22).rx(PI - 0.35).can(0.3, 0.46, 0.3, '#ffb52e', 0, 0.12, 0, 0.1, 0.6).pop().push().move(0, -0.12, -0.5).rx(-open).ball(0.4, 0.18, 0.9, '#f0951e', 0, -0.04, -0.3).pop();
  for (const s of SIDES) { r.ball(0.14, 0.3, 0.32, angry ? '#fff7b0' : '#ffffff', s * 0.42, 0.2, -0.36); if (!angry && p.far < 2) r.ball(0.08, 0.17, 0.17, INK, s * 0.475, 0.2, -0.4); if (p.far < 2) r.push().move(s * 0.42, 0.4, -0.38).rx(-0.4).pill(0.17, 0.15, 0.6, c[1]).pop(); }
  if (!bare) for (let i = 0; i < 3; i++) r.push().move(0, 0.48 - i * 0.04, -0.1 + i * 0.26).rx(0.75 + i * 0.2 + angry * -0.4).ball(0.17 - i * 0.02, 1 - i * 0.14, 0.32, i & 1 ? FIRE : NIGHT[1], 0, 0.35, 0).pop();
  else r.push().move(0, 0.5, 0).rz(0.3).ball(0.1, 0.6, 0.2, NIGHT[1], 0, 0.25, 0).pop();
  r.pop();
  // Weather that comes with it.
  if (!bare) for (let i = 0, n = p.far > 1 ? 3 : 6; i < n; i++) {
    const a = i * PI * 2 / n + t * 0.3, d = 2.7 + (i % 3) * 0.6, k = p.far > 1 ? 1.5 : 1.1 - (i % 3) * 0.16;
    r.push().move(Math.cos(a) * d, -1.1 - (i % 3) * 0.2, 0.8 + Math.sin(a) * d).ry(a * 0.4).ball(2.2 * k, 0.8 * k, 1.6 * k, '#747b9c'); if (p.far < 2) r.ball(1.3 * k, 0.95 * k, 1.2 * k, '#747b9c', 0.2, 0.36 * k, 0); r.pop();
  }
}

// ---- And the one nobody can catch
const GOLD = ['#ffc62e', '#ffe388', '#ffe388'] as const;
const JACKALOPE: Bones = {
  hip: 0.36, fore: 0.22, hind: 0.24, out: 0.15, thick: 0.13, thin: 0.085, hoof: [0.07, 0.2], legs: [GOLD[0], GOLD[0], GOLD[0]], haunch: [GOLD[0], 1.9], bound: 0.55,
  neck: { y: 0.2, z: -0.24, long: 0.15, up: 0.75, w: 0.24, h: 0.26, c: GOLD[0] }, low: 0.5, size: [1, 0.6, 0.9],
  skin: [egg(0.48, 0.54, 0.86, GOLD[0], 0, 0.09, 0.04)], trim: [egg(0.27, 0.27, 0.26, '#ffffff', 0, 0.17, 0.49), egg(0.3, 0.34, 0.3, '#ffffff', 0, 0.02, -0.26, 1)],
  head(r, q) {
    const p = q as Big, off = p.over && (p.act !== YIELD || p.at > LET), t = p.t;
    r.ball(0.38, 0.35, 0.46, GOLD[0], 0, 0.08, -0.1).ball(0.23, 0.17, 0.2, '#ffffff', 0, 0.01, -0.25).ball(0.085, 0.07, 0.06, '#e8705a', 0, 0.08 + Math.sin(t * 17) * 0.006, -0.335);
    eyes(r, p, 0.34, 0.13, -0.13, 0.09);
    const lay = p.gait > 1 ? p.go * 1.1 : p.over ? 0.9 : 0;
    for (const s of SIDES) {
      r.push().move(s * 0.1, 0.22, 0.06).rz(-s * (0.14 + 0.4 * nowAndThen(p, 3.1 + s, 0.5, s))).rx(0.2 + lay).ball(0.145, 0.54, 0.09, GOLD[0], 0, 0.24, 0).ball(0.08, 0.4, 0.05, '#ff9f8a', 0, 0.25, -0.028).pop();
      // Antlers, until it owes them to somebody.
      if (!off) { r.push().move(s * 0.1, 0.22, -0.06).rz(-s * 0.4); r.bone(0, -0.02, 0, 0, 0.52, 0, 0.07, 0.03, GOLD[1]); for (let i = 0; i < 2; i++) r.bone(0, 0.17 + i * 0.16, 0, s * 0.03, 0.33 + i * 0.16, i ? 0.16 : -0.16, 0.055, 0.022, GOLD[1]); r.pop(); }
    }
  },
};
function jackalope(r: Rig, p: Big) {
  const { act, at } = p, bow = act === YIELD ? hump(at, LET, LET + 0.4, 4.6, 5) : 0, sunk = act === HIDE ? smooth(at / 0.9) : 0, up = p.go < 0.05 && !sunk ? Math.max(act === LOOK ? hump(at, 0, 0.2, 9, 10) : 0, act === YIELD ? 1 - bow * 0.5 : 0) : 0;
  r.move(0, -sunk * 1.1, 0);
  // Up on its hind legs to look at you, thumping one foot, and not in the least worried.
  if (up) r.move(0, up * 0.16, 0).rx(up * 0.9 - bow * 0.75).rz(act === LOOK ? Math.sin(p.t * 3) * 0.04 : 0);
  beast(r, p, JACKALOPE);
}

const DRAW = [mossy, (r: Rig, p: Big) => ape(r, p, BIGFOOT), yeti, hermit, thunderbird, jackalope] as const;
/** Draws one of LEGENDS, standing at the rig's place and facing the way it does. */
/** Each as large as it is, taking its steps in its own metres. */
export function giant(r: Rig, kind: number, p: Big) { const { big } = LEGENDS[kind]; p.s /= big; p.v /= big; DRAW[kind](r.scale(big), p); }

// ---- What they leave about
/** One footprint, or a mark like one, of whichever it is. `n` is which of them. */
export function print(r: Rig, kind: number, n: number) {
  const s = n & 1 ? 1 : -1;
  if (kind === 1 || kind === 2) {
    // Long as an arm, with toes.
    const c = kind === 1 ? '#4a3526' : '#b9cbe0'; r.move(s * 0.42, 0, 0).ry(-s * 0.12).ball(0.48, 0.03, 0.96, c, 0, 0.012, 0.06);
    for (let i = 0; i < 4; i++) r.ball(0.11, 0.03, 0.17, c, -0.165 + i * 0.11, 0.012, -0.36 - (i === 1 || i === 2 ? 0.08 : 0));
  } else if (kind === 0) { r.move(s * 0.55, 0, 0).ry(-s * 0.2); for (let i = 0; i < 3; i++) r.push().ry((i - 1) * 0.45).ball(0.22, 0.03, 0.95, '#3f6b52', 0, 0.012, -0.3).pop(); r.ball(0.6, 0.03, 0.5, '#3f6b52', 0, 0.012, 0.1); }
  else if (kind === 3) for (let i = 0; i < 3; i++) r.ball(0.28, 0.03, 0.28, '#b08a55', s * 2.4, 0.012, (i - 1) * 1.1 + (n % 3) * 0.2);
  else if (kind === 4) { for (let i = 0; i < 4; i++) r.push().ry(i * 0.8 + n).ball(0.3, 0.03, 1.7 + (i % 2) * 0.7, i & 1 ? '#3a3533' : '#55483f', 0, 0.012 + i * 0.002, 0).pop(); }
  else r.ball(0.14, 0.03, 0.24, GOLD[1], s * 0.12, 0.014, 0).ball(0.14, 0.03, 0.24, GOLD[0], s * 0.1, 0.014, 0.3);
}
/** Somebody has been practising. */
export function snowman(r: Rig, n: number) {
  const k = 0.85 + (n * 7 % 4) * 0.12; r.ry(n * 2.3).scale(k);
  r.ball(1.24, 1.08, 1.24, ICE[0], 0, 0.44, 0).ball(0.92, 0.84, 0.92, ICE[0], 0, 1.12, 0).ball(0.64, 0.62, 0.64, ICE[0], 0, 1.66, 0).push().move(0, 1.62, -0.28).rx(-PI / 2).can(0.12, 0.36, 0.12, '#f08a3c', 0, 0.16, 0, 0.1).pop();
  for (const s of SIDES) r.ball(0.09, 0.09, 0.06, INK, s * 0.13, 1.74, -0.29).limb(s * 0.36, 1.2, 0, s * 0.95, 1.55 + s * 0.12, -0.1, 0.06, '#6b4a30').limb(s * 0.8, 1.45, -0.08, s * 0.92, 1.8, -0.2, 0.04, '#6b4a30');
  for (let i = 0; i < 3; i++) r.ball(0.09, 0.09, 0.07, INK, 0, 0.97 + i * 0.15, -0.44 - (i === 1 ? 0.02 : 0));
  if (n % 2) r.can(0.72, 0.05, 0.72, '#3a3742', 0, 1.9, 0).can(0.44, 0.38, 0.44, '#3a3742', 0, 2.09, 0, 1.08).can(0.46, 0.09, 0.46, '#d8443c', 0, 1.97, 0); else r.can(0.72, 0.17, 0.72, WOOL[0], 0, 1.42, 0, 0.9, 0.9).pill(0.18, 0.46, 0.09, WOOL[0], 0.2, 1.22, -0.42);
}
