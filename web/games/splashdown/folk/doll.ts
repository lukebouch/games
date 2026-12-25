// The body that all of the island's people share: short legs, a big head and a face, so that nobody takes one of them
// for a player. It moves them, and looks.ts dresses it.
// It looks along -z with its feet at the rig, its right to +x.
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import {
  CROSS,
  DANCE,
  DOWN,
  DUCK,
  GIVE,
  HABIT,
  HAIL,
  HOVER,
  IDLE,
  NAP,
  OFF,
  PACK,
  POINT,
  RISE,
  SAIL,
  SULK,
  WATCH,
  WORK,
} from './act.ts';
/** Seconds from one hop of somebody who dances to the next, when there is no tune to go by. */
export const HOP = 0.85;

/**
 * Their joints. LEAN is forward and SWAY to their right, TURN is round to the left, SIT is how far down they are, from
 * 0 to 1, and LIFT how far off the ground, in metres; HEAD turns left, NOD up and TIP to the right; then for each arm
 * how far forward and up it is lifted, how far out, and how far bent.
 */
export const LEAN = 0;
export const SWAY = 1;
export const TURN = 2;
export const SIT = 3;
export const LIFT = 4;
export const HEAD = 5;
export const NOD = 6;
export const TIP = 7;
export const LL = 8;
export const LO = 9;
export const LB = 10;
export const RL = 11;
export const RO = 12;
export const RB = 13;
export const JOINTS = 14;
export type Joints = Float32Array;
export type Pose = {
  j: Joints;
  /** 0 near by, 1 a way off and 2 far away: how much of them to draw. */
  far: number;
  /** Which of those together this is, 0 being whoever leads. */
  n: number;
  /** Seconds, which stand still for those who asked for less motion. */
  t: number;
  /** How far on in a stride they are, in radians, and how much of one they take, 0 to 1. */
  step: number;
  pace: number;
  act: number;
  /** Seconds since they got there, below 0 on the way. */
  rest: number;
  /** Seconds since they last said something, and what of their words is out, 0 to 1. */
  talk: number;
  cross: boolean;
  shut: boolean;
  wet: boolean;
  cold: boolean;
  dark: boolean;
  /** Something of theirs is missing, and has been asked for. */
  less: string;
  coat: readonly number[];
  paint(c: number): string;
  /** What is drawn from now on shines, or doesn't. */
  glow(on: boolean): void;
  /** Where the tip of whatever they fish with was last drawn, in the world. */
  tip: Float64Array;
};
export const newPose = (): Pose => ({
  j: new Float32Array(JOINTS),
  far: 0,
  n: 0,
  t: 0,
  step: 0,
  pace: 0,
  act: IDLE,
  rest: 1,
  talk: 9,
  cross: false,
  shut: false,
  wet: false,
  cold: false,
  dark: false,
  less: '',
  coat: [],
  paint: () => '#ffffff',
  glow() {},
  tip: new Float64Array(3),
});

export type Look = {
  /**
   * How large they are drawn, how high their hips are over the ground, and their shoulders and neck over those, in
   * metres.
   */
  big?: number;
  hip: number;
  chest: number;
  neck: number;
  /** How far out their shoulders are, their feet, and how far they stick out in front, for paint to land on. */
  wide: number;
  apart: number;
  deep: number;
  sleeve: string;
  cuff?: string;
  hand: string;
  /** How thick an arm is, and how long. */
  thick?: number;
  arm?: number;
  /** From the hip down. `s` is -1 for the left. */
  leg(r: Rig, p: Pose, s: number, hip: number): void;
  /** From the hips up. */
  trunk(r: Rig, p: Pose): void;
  /** From the neck up. */
  head(r: Rig, p: Pose): void;
  /** In the hand on that side: the forearm goes down, and the palm looks ahead. */
  hold?(r: Rig, p: Pose, s: number): void;
  /** What they do all day, and what else. `j` has them standing. */
  work(j: Joints, p: Pose): void;
  habit(j: Joints, p: Pose): void;
  /** What they wear round their neck in the snow, and hold up in the rain, unless they don't mind it. */
  scarf: string;
  brolly?: string;
};

/** From 0 to 1 and back, `each` seconds for all of it. */
export const beat = (t: number, each: number) => 0.5 - 0.5 * Math.cos((t / each) * Math.PI * 2);
/** Quick at first and then held, `f` being how far through they are. */
export const swing = (f: number) => 1 - (1 - clamp(f, 0, 1)) ** 3;

/** Where their joints ought to be for what they are doing. They ease there (settle). */
export function strike(k: Look, p: Pose, j: Joints) {
  const { t, act, rest, pace } = p;
  const going = rest < 0;
  const breath = Math.sin(t * 1.7 + p.n * 2) * 0.02;
  j.fill(0);
  j[LO] = j[RO] = 0.12;
  j[LB] = j[RB] = 0.22;
  j[LEAN] = breath;
  // Arms go with the legs, or are flung up by whoever is running.
  const go = Math.sin(p.step) * pace;
  j[LL] = -go * 0.55;
  j[RL] = go * 0.55;
  if (going) {
    j[LEAN] += 0.06 + pace * 0.07;
    j[SWAY] = Math.cos(p.step) * 0.035 * pace;
    if (act === DUCK || act === WATCH) {
      j[LL] = 2.7 + go * 0.3;
      j[RL] = 2.7 - go * 0.3;
      j[LO] = j[RO] = 0.35;
      j[LB] = j[RB] = 0.5;
      j[LEAN] = 0.24;
    }
    if (act === OFF) {
      j[RL] = 0.05;
      j[RO] = 0.3;
      j[RB] = 0;
      j[SWAY] -= 0.05;
    }
    return;
  }
  switch (act) {
    case WORK:
      k.work(j, p);
      break;
    case HABIT:
      k.habit(j, p);
      break;
    case DUCK:
      j[SIT] = 0.85;
      j[LEAN] = 0.5;
      j[LL] = j[RL] = 2.75;
      j[LO] = j[RO] = 0.5;
      j[LB] = j[RB] = 0.95;
      j[NOD] = -0.3 + Math.max(0, Math.sin(t * 1.1)) * 0.3;
      j[SWAY] = Math.sin(t * 22) * 0.012;
      break;
    case CROSS:
      j[RL] = 2.35 + Math.sin(t * 17) * 0.3;
      j[RO] = 0.25;
      j[RB] = 0.7;
      j[LO] = 0.62;
      j[LB] = 1.7;
      j[LL] = -0.3;
      j[LEAN] = 0.14;
      j[LIFT] = Math.max(0, Math.sin(t * 8.5)) * 0.04;
      break;
    case SULK:
      j[LL] = j[RL] = 0.75;
      j[LO] = j[RO] = -0.18;
      j[LB] = j[RB] = 1.75;
      j[NOD] = 0.3;
      j[LEAN] = -0.1;
      break;
    case DANCE: {
      const b = (t * Math.PI * 2) / HOP;
      j[LIFT] = Math.abs(Math.sin(b / 2)) * 0.13;
      j[SWAY] = Math.sin(b / 2) * 0.15;
      j[TURN] = Math.sin(b / 4) * 0.7;
      j[LL] = 1.9 + Math.sin(b / 2) * 0.9;
      j[RL] = 1.9 - Math.sin(b / 2) * 0.9;
      j[LO] = j[RO] = 0.45;
      j[LB] = j[RB] = 0.6;
      j[TIP] = Math.sin(b / 2) * 0.2;
      break;
    }
    case HAIL:
      j[RL] = 2.75;
      j[RO] = 0.35 + Math.sin(t * 11) * 0.32;
      j[RB] = 0.25;
      j[TIP] = 0.1;
      break;
    case GIVE: {
      const u = swing(rest / 0.6);
      j[LL] = j[RL] = 1.35 * u;
      j[LO] = j[RO] = -0.08;
      j[LB] = j[RB] = 0.3;
      j[LEAN] = 0.14 * u;
      j[NOD] = 0.1;
      break;
    }
    case POINT:
      j[RL] = 1.6 + Math.sin(t * 6) * 0.05;
      j[RO] = 0;
      j[RB] = 0;
      j[LO] = 0.6;
      j[LB] = 1.7;
      j[LL] = -0.3;
      break;
    case WATCH:
      j[RL] = 2.2;
      j[RO] = 0.1;
      j[RB] = 1.45;
      j[NOD] = 0.06;
      j[HEAD] = Math.sin(t * 0.5) * 0.6;
      break;
    case PACK: {
      const u = beat(t, 0.55);
      j[SIT] = 0.6;
      j[LEAN] = 0.55;
      j[LL] = 0.9 + u * 0.8;
      j[RL] = 0.9 + (1 - u) * 0.8;
      j[NOD] = -0.2;
      break;
    }
    case HOVER:
    case RISE:
      j[RL] = 2.7;
      j[RO] = 0.3 + Math.sin(t * 5) * 0.3;
      j[RB] = 0.2;
      j[LL] = 0.7;
      j[LB] = 0.5;
      break;
    case SAIL: {
      const u = Math.sin(t * 2.3);
      j[SIT] = 0.9;
      j[LEAN] = -u * 0.32;
      j[LL] = j[RL] = 1.15 + u * 0.35;
      j[LO] = j[RO] = 0.1;
      j[LB] = j[RB] = 0.35 - u * 0.3;
      break;
    }
    case DOWN:
      j[LL] = j[RL] = 1.2 + Math.sin(t * 5) * 0.2;
      j[LB] = j[RB] = 0.4;
      break;
    case NAP:
      break;
  }
}
/** Eases them toward it, `k` of the way. */
export function settle(j: Joints, to: Joints, k: number) {
  for (let i = 0; i < JOINTS; i++) j[i] += (to[i] - j[i]) * k;
}

/** Turns the rig to where a hand is, with whatever is in it, and draws the arm on the way. */
function arm(r: Rig, k: Look, p: Pose, s: number) {
  const { j } = p;
  const l = s < 0 ? LL : RL;
  const t = k.thick ?? 0.17;
  const long = (k.arm ?? 0.54) / 2;
  r.push()
    .move(s * k.wide, k.chest - t * 0.4, 0)
    .rz(s * j[l + 1])
    .rx(j[l]);
  if (p.far > 1) {
    r.box(t, long * 2, t, k.sleeve, 0, -long, 0).pop();
    return;
  }
  r.box(t * 1.08, long + t * 0.6, t * 1.08, k.sleeve, 0, -long / 2, 0)
    .move(0, -long, 0)
    .rx(j[l + 2]);
  r.box(t, long, t, k.sleeve, 0, -long / 2, 0);
  if (!p.far) r.box(t * 1.2, 0.06, t * 1.2, k.cuff ?? tint(k.sleeve, 0.78), 0, -long + 0.03, 0);
  r.box(t * 0.86, 0.13, t * 0.86, k.hand, 0, -long - 0.05, 0);
  if (!p.far) r.box(0.045, 0.08, 0.06, k.hand, -s * t * 0.45, -long - 0.02, -t * 0.32);
  if (k.hold) {
    r.move(0, -long - 0.06, 0);
    k.hold(r, p, s);
  }
  r.pop();
}

/** All of them that is themselves. What they stand in, sit on or lie in is drawn by whoever calls this (props.ts). */
export function doll(r: Rig, k: Look, p: Pose) {
  const { j } = p;
  const hip = k.hip * (1 - 0.6 * j[SIT]);
  const bob = Math.abs(Math.cos(p.step)) * 0.05 * p.pace;
  if (k.big) r.scale(k.big);
  if (p.coat.length) stains(r, k, p);
  r.move(0, j[LIFT] + bob, 0).ry(j[TURN]);
  for (const s of [-1, 1]) {
    r.push()
      .move(s * k.apart, hip, 0)
      .rx(Math.sin(p.step) * s * -0.62 * p.pace + j[SIT] * 0.75);
    if (j[LIFT] > 0.02 && p.act === DANCE) r.rx(s * Math.sin(p.t * 3.7) * 0.4);
    k.leg(r, p, s, k.hip);
    r.pop();
  }
  r.push().move(0, hip, 0).rz(-j[SWAY]).rx(-j[LEAN]);
  k.trunk(r, p);
  if (p.cold && p.far < 2) scarf(r, k, p);
  if (p.wet && k.brolly && p.act !== DUCK && p.act !== PACK && p.act !== SAIL) brolly(r, k, p);
  arm(r, k, p, -1);
  arm(r, k, p, 1);
  r.push().move(0, k.neck, 0).ry(j[HEAD]).rz(-j[TIP]).rx(j[NOD]);
  k.head(r, p);
  r.pop().pop();
}

export type Face = {
  skin: string;
  /** How high their eyes are over the neck, how far apart, and how far forward their face is. */
  at: number;
  apart?: number;
  front: number;
  brow: string;
  /** What colour their nose is, how big. */
  nose?: string;
  snout?: number;
  cheeks?: string;
  /** Half shut, from one thing and another. */
  tired?: boolean;
  mouth?: number | null;
};
/** Eyes that shut, brows that show what they think, a nose, and a mouth that goes while they speak. */
export function face(r: Rig, p: Pose, f: Face) {
  const { at, front: z, apart = 0.12 } = f;
  const open = p.shut ? 0.02 : f.tired ? 0.07 : 0.12;
  if (p.far > 1) return;
  for (const s of [-1, 1]) {
    if (p.shut) {
      r.box(0.12, 0.022, 0.03, tint(f.skin, 0.55), s * apart, at - 0.03, -z);
    } else {
      r.box(0.125, open, 0.03, '#ffffff', s * apart, at - (0.12 - open) / 2, -z).box(
        0.06,
        Math.min(open, 0.085),
        0.02,
        '#26222b',
        s * apart - s * 0.015,
        at - (0.12 - open) / 2,
        -z - 0.016,
      );
      if (f.tired && !p.far)
        r.box(0.14, 0.05, 0.045, tint(f.skin, 0.9), s * apart, at + 0.035, -z).box(
          0.1,
          0.018,
          0.03,
          tint(f.skin, 0.78),
          s * apart,
          at - 0.085,
          -z,
        );
    }
    if (p.far) continue;
    r.push()
      .move(s * apart, at + (p.cross ? 0.085 : 0.115), -z - 0.012)
      .rz(s * (p.cross ? -0.45 : f.tired ? 0.22 : 0.08))
      .box(0.15, 0.04, 0.035, f.brow)
      .pop();
    if (f.cheeks) r.box(0.08, 0.05, 0.02, f.cheeks, s * (apart + 0.05), at - 0.11, -z);
  }
  const n = f.snout ?? 0.09;
  r.box(n, n, n * 1.1, f.nose ?? tint(f.skin, 0.9), 0, at - 0.065, -z - n * 0.4);
  if (f.mouth === null || p.far) return;
  const m = f.mouth ?? at - 0.17;
  const say = p.talk < 1.6 ? Math.abs(Math.sin(p.talk * 19)) * 0.07 : 0;
  if (say > 0.015) r.box(0.1, 0.02 + say, 0.02, '#6b2b30', 0, m, -z);
  else if (p.cross) r.box(0.13, 0.025, 0.02, '#7c3a3a', 0, m, -z);
  else
    r.box(0.11, 0.022, 0.02, '#8a4742', 0, m, -z)
      .box(0.03, 0.03, 0.02, '#8a4742', 0.06, m + 0.012, -z)
      .box(0.03, 0.03, 0.02, '#8a4742', -0.06, m + 0.012, -z);
}

/** Round the neck, with an end that hangs down and stirs. */
function scarf(r: Rig, k: Look, p: Pose) {
  const c = k.scarf;
  const dk = tint(c, 0.75);
  const y = k.neck + 0.02;
  const w = 0.47;
  r.box(w, 0.13, w, c, 0, y + 0.02, 0);
  if (p.far) return;
  r.push()
    .move(0.12, y - 0.02, -k.deep - 0.02)
    .rz(Math.sin(p.t * 2.3) * 0.08);
  for (let i = 0; i < 4; i++) r.box(0.14, 0.09, 0.04, i % 2 ? dk : c, 0, -0.05 - i * 0.09, 0);
  r.box(0.14, 0.05, 0.02, tint(c, 1.5), 0, -0.41, 0).pop();
}
/** Held up over them in the left hand, whatever the right is doing. */
function brolly(r: Rig, k: Look, p: Pose) {
  const c = k.brolly!;
  const alt = tint(c, 1.55);
  const y = k.neck + 0.98;
  r.push()
    .move(-0.2, 0, -0.1)
    .rz(0.06 + Math.sin(p.t * 1.3) * 0.03);
  r.limb(-0.12, k.chest - 0.2, -0.16, 0, y + 0.16, 0, 0.035, '#7a5a3c');
  if (p.far > 1) {
    r.box(1.25, 0.2, 1.25, c, 0, y, 0).pop();
    return;
  }
  for (let i = 0; i < 2; i++) {
    r.push().ry((i * Math.PI) / 4);
    const q = i ? alt : c;
    r.box(1.28, 0.05, 1.28, q, 0, y - 0.07 - i * 0.004, 0)
      .box(1.02, 0.07, 1.02, q, 0, y - 0.005, 0)
      .box(0.66, 0.07, 0.66, q, 0, y + 0.06, 0)
      .box(0.3, 0.06, 0.3, q, 0, y + 0.115, 0)
      .pop();
  }
  r.box(0.05, 0.14, 0.05, '#7a5a3c', 0, y + 0.2, 0).pop();
}
/** For the hand that has one: a lantern on a ring, lit. */
export function lantern(r: Rig, p: Pose, c = '#5a4a3a') {
  r.push()
    .rx(-p.j[LL] - p.j[LB])
    .move(0, -0.06, 0)
    .box(0.03, 0.12, 0.03, c, 0, 0, 0)
    .box(0.2, 0.05, 0.2, c, 0, -0.08, 0)
    .box(0.22, 0.04, 0.22, c, 0, -0.32, 0);
  p.glow(true);
  r.box(0.14, 0.2, 0.14, '#ffd98a', 0, -0.2, 0);
  p.glow(false);
  if (!p.far) {
    for (const [x, z] of [
      [0.085, 0.085],
      [-0.085, 0.085],
      [0.085, -0.085],
      [-0.085, -0.085],
    ])
      r.box(0.025, 0.2, 0.025, c, x, -0.2, z);
  }
  r.pop();
}

/**
 * Paint, where it landed: a blot flat against whichever side of them that was, and what has run down from it. Each is
 * told as one number (server.ts stain).
 */
function stains(r: Rig, k: Look, p: Pose) {
  const top = k.hip + k.neck + 0.44;
  const all = p.far > 1 ? 3 : 10;
  let i = 0;
  for (const m of p.coat) {
    const c = m % 32;
    const side = (m >> 5) & 7;
    const up = (m >> 8) & 15;
    const who = m >> 12;
    if (who !== p.n || i++ >= all) continue;
    const y = 0.12 + (up / 15) * (top - 0.12);
    const on = y > k.hip + k.neck;
    const low = y < k.hip * 0.7;
    const w = on ? 0.27 : low ? k.apart + 0.12 : k.wide - 0.04;
    const d = on ? 0.26 : low ? 0.14 : k.deep;
    const q = (side * Math.PI) / 4;
    const s = Math.sin(q);
    const z = -Math.cos(q);
    const flat = Math.abs(z) * w >= Math.abs(s) * d;
    // On the face of the box they are, more or less, that the ball came at.
    const x = flat ? clamp(-s * w * 0.8 + (((i * 7) % 5) - 2) * 0.03, -w, w) : -Math.sign(s) * w;
    const zz = flat ? Math.sign(z) * d : z * d * 0.8;
    const h = 0.15 + (i % 3) * 0.035;
    r.push()
      .move(x, y, zz)
      .ry(flat ? 0 : Math.PI / 2)
      .box(h * 1.3, h, 0.05, p.paint(c))
      .box(h * 0.8, h * 1.5, 0.045, p.paint(c), 0.01, -0.02, 0);
    if (!p.far)
      r.box(0.045, 0.16, 0.05, p.paint(c), h * 0.4, -h * 0.8, 0).box(
        0.05,
        0.05,
        0.05,
        p.paint(c),
        -h * 0.9,
        h * 0.5,
        0,
      );
    r.pop();
  }
}
