// The fighters, what they carry and the flags, out of boxes.
import { BLUE, GRENADE, RED, SENTRY, RIFLE, THERMAL, isBring, specOf, type Gun, type Item } from './rules.ts';
import { isGun } from './physics.ts';
import { HELD, gunModel, skinned, STEEL } from './guns.ts';
import { C, GOLD } from './look.ts';
import type { Frame, Rig } from '../../kit/three/rig.ts';

const { ink, cream, yellow, skin, pants, shoe, lens } = C;
const HOT = '#8c2f39', GLINT = '#e58a8a', HAIR = '#5a3b28', SOLE = '#d9d2bd';
const Q = Math.PI / 4;

const tints = new Map<string, string>();
/** Darker below 1, and nearer to white above it. */
export function tint(c: string, k: number) {
  const key = c + k;
  let t = tints.get(key);
  if (!t) tints.set(key, t = '#' + [1, 3, 5].map(i => { const n = parseInt(c.slice(i, i + 2), 16); return Math.round(k < 1 ? n * k : n + (255 - n) * (k - 1)).toString(16).padStart(2, '0'); }).join(''));
  return t;
}
/** Eight sides out of two boxes, lying along z. */
function tube(r: Rig, t: number, l: number, c: string, x = 0, y = 0, z = 0) { r.box(t, t, l, c, x, y, z).push().move(x, y, z).rz(Q).box(t * 0.82, t * 0.82, l, c).pop(); return r; }
/** A team's badge, so red and blue differ by more than colour: a square for red, two bars for blue. */
export function badge(r: Rig, team: number, w: number, x: number, y: number, z: number, d = 0.04) {
  if (team === RED) r.box(w, w, d, cream, x, y, z);
  else if (team === BLUE) for (const i of [-1, 1]) r.box(w * 1.25, w * 0.34, d, cream, x, y + i * w * 0.36, z);
}

/** Where a light goes under the barrel. */
export const UNDER = [0, -0.13, -0.36] as const;

// What else is on the hotbar.

/** A ball of paint with a fuse, about its middle. */
export function grenade(r: Rig, c: string) {
  const other = skinned()?.grenade;
  if (other) { other(r, c); return; }
  r.box(0.23, 0.14, 0.14, c).box(0.14, 0.23, 0.14, c).box(0.14, 0.14, 0.23, c).box(0.18, 0.18, 0.18, c);
  r.box(0.235, 0.04, 0.145, ink).box(0.145, 0.04, 0.235, ink).box(0.185, 0.04, 0.185, ink);
  r.box(0.08, 0.06, 0.08, STEEL, 0, 0.14, 0).limb(0, 0.17, 0, 0.05, 0.25, 0.02, 0.022, cream).box(0.045, 0.045, 0.045, yellow, 0.06, 0.27, 0.025);
}
/** A gun on three legs. Feet at the rig. `yaw` is the way its legs face and `aim` the way its head does. */
export function sentry(r: Rig, c: string, yaw: number, aim: number, pitch: number) {
  if (r.smooth && round.sentry) { round.sentry(r, c, yaw, aim, pitch); return; }
  r.push().ry(yaw);
  for (const [x, z] of [[0, -0.42], [-0.36, 0.3], [0.36, 0.3]]) r.limb(0, 0.6, 0, x, 0.05, z, 0.07, STEEL).box(0.15, 0.04, 0.15, ink, x, 0.02, z);
  r.box(0.18, 0.14, 0.18, ink, 0, 0.63, 0);
  r.pop();
  r.push().move(0, 0.85, 0).ry(aim).box(0.42, 0.04, 0.16, ink, 0, -0.15, 0.02);
  for (const s of [-1, 1]) r.box(0.04, 0.2, 0.14, ink, s * 0.19, -0.06, 0.02);
  r.rx(pitch);
  r.box(0.08, 0.08, 0.36, STEEL, 0, 0, -0.52).box(0.1, 0.1, 0.06, c, 0, 0, -0.71).box(0.14, 0.14, 0.16, ink, 0, 0, -0.3);
  r.box(0.3, 0.22, 0.44, c).box(0.31, 0.05, 0.2, cream, 0, -0.02, 0.06).box(0.07, 0.07, 0.02, lens, 0.1, 0.04, -0.225);
  r.box(0.2, 0.14, 0.22, yellow, 0, 0.18, 0.06).box(0.2, 0.14, 0.06, ink, 0, 0, 0.25);
  r.pop();
}
/** Thermal ones, a block with a big eye and a little one, about their middle, looking along -z. */
export function binoculars(r: Rig, c: string) {
  if (r.smooth && round.binoculars) { round.binoculars(r, c); return; }
  r.box(0.03, 0.03, 0.01, GLINT, -0.1, 0.025, -0.197).box(0.11, 0.11, 0.02, HOT, -0.08, 0, -0.185); tube(r, 0.15, 0.08, STEEL, -0.08, 0, -0.14);
  r.box(0.05, 0.05, 0.02, lens, 0.11, 0.02, -0.16).box(0.08, 0.08, 0.05, STEEL, 0.11, 0.02, -0.13).box(0.03, 0.03, 0.02, yellow, 0.11, -0.05, -0.115);
  r.box(0.36, 0.16, 0.22, ink).box(0.365, 0.05, 0.225, c, 0, -0.06, 0);
  for (const s of [-1, 1]) r.box(0.03, 0.12, 0.16, c, s * 0.19, 0.01, 0);
  r.box(0.2, 0.03, 0.14, STEEL, -0.04, 0.09, 0).box(0.04, 0.02, 0.04, yellow, 0.12, 0.09, 0.03).box(0.04, 0.02, 0.04, c, 0.12, 0.09, -0.04).box(0.025, 0.14, 0.025, ink, 0.16, 0.13, 0.08);
  r.box(0.3, 0.1, 0.02, STEEL, 0, 0.01, 0.115);
  for (const s of [-1, 1]) r.box(0.11, 0.11, 0.05, ink, s * 0.085, 0.01, 0.14);
}
/** A flashlight, or the light under a gun. Its lens is drawn apart, as it glows. */
export function torch(r: Rig): Rig { return r.smooth && round.torch ? round.torch(r) : r.box(0.07, 0.07, 0.22, ink).box(0.1, 0.1, 0.06, STEEL, 0, 0, -0.12); }

// The fighters. One skeleton moves them all, and an outfit dresses it.

export type Sleeve = { t: number; up: string; fore: string; pad?: string; glove: string };
export type Outfit = {
  /** Each is drawn about its own joint: hip, knee and ankle. */
  thigh(r: Rig, c: string, s: number): void; shin(r: Rig, c: string, s: number): void; foot(r: Rig, c: string, s: number): void;
  /** From the belt up to the shoulders, at 0.62. */
  torso(r: Rig, c: string, team: number): void;
  sleeve(c: string): Sleeve;
  /** From the bottom of the neck. */
  head(r: Rig, c: string, team: number): void;
  /** How high its eyes are, for the binoculars. */
  eyes: number;
  /** How far forward its chest and its face reach, for paint to land on, where that is not as far as on the first of OUTFITS. */
  chest?: number; face?: number;
};
/** In the order of OUTFIT_NAMES. */
export const OUTFITS: readonly Outfit[] = [
  {
    // Out of the back garden: a hoodie, shorts and trainers, a cap on backwards, goggles and a bandana, and a rucksack.
    eyes: 0.25,
    thigh(r) { r.box(0.18, 0.4, 0.18, skin, 0, -0.16, 0).box(0.22, 0.3, 0.22, pants, 0, -0.1, 0); },
    shin(r) { r.box(0.16, 0.36, 0.16, skin, 0, -0.14, 0).box(0.17, 0.12, 0.17, cream, 0, -0.25, 0); },
    foot(r, c) { r.box(0.23, 0.12, 0.33, c, 0, -0.31, -0.05).box(0.24, 0.05, 0.34, cream, 0, -0.375, -0.05); },
    torso(r, c, team) {
      const dk = tint(c, 0.72);
      r.up(0.5, 0.1, 0.3, pants).up(0.66, 0.07, 0.36, dk, 0, 0.08, 0).up(0.64, 0.56, 0.35, c, 0, 0.14, 0);
      r.box(0.38, 0.16, 0.03, dk, 0, 0.26, -0.18).box(0.44, 0.14, 0.2, dk, 0, 0.7, 0.14);
      for (const s of [-1, 1]) r.box(0.02, 0.14, 0.02, cream, s * 0.06, 0.6, -0.185);
      badge(r, team, 0.17, 0, 0.48, -0.167);
      r.box(0.4, 0.36, 0.14, ink, 0, 0.42, 0.24).box(0.3, 0.14, 0.05, pants, 0, 0.34, 0.33);
      badge(r, team, 0.14, 0, 0.52, 0.292, 0.04);
      for (const s of [-1, 1]) r.box(0.07, 0.3, 0.38, ink, s * 0.2, 0.53, 0);
    },
    sleeve: c => ({ t: 0.17, up: c, fore: c, glove: skin }),
    head(r, c, team) {
      const dk = tint(c, 0.72);
      r.up(0.2, 0.1, 0.2, skin, 0, -0.05, 0).up(0.42, 0.4, 0.42, skin, 0, 0.03, 0);
      r.box(0.44, 0.17, 0.3, dk, 0, 0.105, -0.08).box(0.12, 0.12, 0.06, dk, 0.06, 0.1, 0.23);
      r.box(0.44, 0.07, 0.44, ink, 0, 0.26, 0).box(0.42, 0.15, 0.08, ink, 0, 0.26, -0.2).box(0.16, 0.1, 0.03, lens, -0.1, 0.26, -0.245).box(0.16, 0.1, 0.03, lens, 0.1, 0.26, -0.245);
      r.box(0.3, 0.05, 0.04, HAIR, 0, 0.37, -0.2).box(0.44, 0.1, 0.2, HAIR, 0, 0.36, 0.12);
      r.up(0.46, 0.13, 0.46, c, 0, 0.4, 0).up(0.4, 0.035, 0.2, c, 0, 0.4, 0.31).box(0.2, 0.07, 0.02, cream, 0, 0.45, -0.235);
      badge(r, team, 0.08, 0, 0.45, 0.236, 0.02);
    },
  },
  {
    // A tournament player: jersey, mask and goggles under a cap, pads at the knees and elbows, and a pack of paint pods on the back.
    eyes: 0.27,
    thigh(r, c, s) { r.box(0.2, 0.4, 0.2, pants, 0, -0.16, 0).box(0.02, 0.34, 0.08, c, s * 0.105, -0.16, 0); },
    shin(r, c) { r.box(0.18, 0.36, 0.18, pants, 0, -0.14, 0).box(0.2, 0.15, 0.07, ink, 0, 0, -0.09); },
    foot(r) { r.box(0.2, 0.1, 0.2, shoe, 0, -0.24, 0).box(0.24, 0.11, 0.34, shoe, 0, -0.315, -0.05).box(0.25, 0.04, 0.35, SOLE, 0, -0.38, -0.05); },
    torso(r, c, team) {
      const dk = tint(c, 0.72), hi = tint(c, 1.3);
      r.up(0.52, 0.12, 0.32, ink);
      r.up(0.55, 0.22, 0.3, c, 0, 0.12, 0).up(0.68, 0.38, 0.36, c, 0, 0.32, 0);
      r.box(0.78, 0.07, 0.38, dk, 0, 0.69, 0).up(0.3, 0.05, 0.3, ink, 0, 0.7, 0);
      badge(r, team, 0.2, 0, 0.5, -0.172); badge(r, team, 0.22, 0, 0.53, 0.172);
      r.box(0.5, 0.18, 0.08, ink, 0, 0.2, 0.18);
      for (let i = -1; i < 2; i++) r.box(0.11, 0.24, 0.11, hi, i * 0.15, 0.25, 0.25);
      r.box(0.44, 0.04, 0.12, yellow, 0, 0.36, 0.25);
    },
    sleeve: c => ({ t: 0.16, up: c, fore: c, pad: ink, glove: cream }),
    head(r, c, team) {
      r.up(0.2, 0.1, 0.2, skin, 0, -0.05, 0).up(0.42, 0.4, 0.42, skin, 0, 0.03, 0);
      r.box(0.46, 0.08, 0.44, ink, 0, 0.27, 0).box(0.46, 0.2, 0.1, ink, 0, 0.26, -0.2).box(0.38, 0.12, 0.04, lens, 0, 0.27, -0.245);
      for (const s of [-1, 1]) r.box(0.06, 0.14, 0.2, c, s * 0.2, 0.1, -0.13);
      r.box(0.4, 0.16, 0.14, ink, 0, 0.1, -0.2).box(0.24, 0.1, 0.06, ink, 0, 0.09, -0.29).box(0.19, 0.06, 0.02, cream, 0, 0.09, -0.325);
      r.up(0.46, 0.13, 0.46, c, 0, 0.41, 0).up(0.4, 0.035, 0.2, c, 0, 0.41, -0.31);
      badge(r, team, 0.09, 0, 0.46, -0.235, 0.02);
    },
  },
  {
    // In armour: a helmet with a wide visor, chest plate and shoulder guards, shin guards and an air tank on the back.
    eyes: 0.26,
    thigh(r, c) { r.box(0.2, 0.4, 0.2, pants, 0, -0.16, 0).box(0.14, 0.2, 0.03, c, 0, -0.14, -0.1); },
    shin(r, c) { r.box(0.18, 0.36, 0.18, ink, 0, -0.14, 0).box(0.16, 0.26, 0.05, c, 0, -0.15, -0.1).box(0.21, 0.12, 0.09, c, 0, 0.01, -0.08); },
    foot(r, c) { r.box(0.21, 0.12, 0.21, ink, 0, -0.24, 0).box(0.26, 0.13, 0.36, ink, 0, -0.325, -0.05).box(0.27, 0.05, 0.12, c, 0, -0.33, -0.18); },
    torso(r, c, team) {
      r.up(0.54, 0.12, 0.34, ink);
      for (const s of [-1, 1]) r.box(0.14, 0.13, 0.06, pants, s * 0.16, 0.07, -0.19);
      r.up(0.54, 0.24, 0.3, c, 0, 0.1, 0).up(0.66, 0.38, 0.36, pants, 0, 0.32, 0);
      r.box(0.56, 0.34, 0.44, ink, 0, 0.5, 0);
      for (const s of [-1, 1]) r.box(0.28, 0.12, 0.42, c, s * 0.34, 0.69, 0);
      r.up(0.3, 0.06, 0.3, ink, 0, 0.7, 0);
      badge(r, team, 0.18, 0, 0.47, -0.222); badge(r, team, 0.16, -0.17, 0.56, 0.222);
      r.box(0.16, 0.4, 0.16, STEEL, 0.1, 0.42, 0.29).box(0.17, 0.08, 0.17, c, 0.1, 0.5, 0.29).box(0.07, 0.07, 0.07, yellow, 0.1, 0.65, 0.29);
    },
    sleeve: c => ({ t: 0.16, up: pants, fore: c, pad: ink, glove: ink }),
    head(r, c, team) {
      r.up(0.2, 0.1, 0.2, ink, 0, -0.05, 0).up(0.42, 0.2, 0.42, skin, 0, 0.03, 0);
      r.up(0.5, 0.36, 0.5, c, 0, 0.17, 0).box(0.08, 0.05, 0.5, cream, 0, 0.54, 0.01);
      r.box(0.46, 0.15, 0.06, lens, 0, 0.27, -0.235).box(0.52, 0.05, 0.1, ink, 0, 0.37, -0.23);
      for (const s of [-1, 1]) r.box(0.06, 0.2, 0.2, ink, s * 0.25, 0.22, 0.04);
      r.box(0.44, 0.18, 0.12, ink, 0, 0.1, -0.2).box(0.2, 0.1, 0.06, c, 0, 0.09, -0.28);
      badge(r, team, 0.1, 0, 0.45, -0.258, 0.02);
    },
  },
];
const outfitOf = (n: number) => OUTFITS[n] ?? OUTFITS[0];
const PRO = 1, TROOPER = 2;

const ARM = 0.34;
/** Rank shows as bands round the arms, in a yellow that stands out on any outfit in either team's colour: round the upper arms from rank 2, and the forearms too from rank 3. */
const BAND = yellow;
/** A shoulder to a hand, bent at the elbow, which hangs down and out, with `bands` round the upper arm. */
function arm(r: Rig, sx: number, sy: number, sz: number, hx: number, hy: number, hz: number, s: number, a: Sleeve, bands = 0) {
  const dx = hx - sx, dy = hy - sy, dz = hz - sz, d = Math.hypot(dx, dy, dz) || 1, half = Math.min(d, ARM * 2 - 0.01) / 2, out = Math.sqrt(ARM * ARM - half * half);
  let bx = s * 0.7, by = -1, bz = 0.3;
  const along = (bx * dx + by * dy + bz * dz) / (d * d);
  bx -= along * dx; by -= along * dy; bz -= along * dz;
  const l = Math.hypot(bx, by, bz) || 1, ex = sx + dx / 2 + bx / l * out, ey = sy + dy / 2 + by / l * out, ez = sz + dz / 2 + bz / l * out;
  r.limb(sx, sy, sz, ex, ey, ez, a.t, a.up).limb(ex, ey, ez, hx, hy, hz, a.t * 0.9, a.fore);
  // The first round the upper arm, the second round the forearm.
  for (let i = 0; i < bands; i++) { const [ax, ay, az, bx, by, bz] = i ? [ex, ey, ez, hx, hy, hz] : [sx, sy, sz, ex, ey, ez], f = 0.38, g = 0.6; r.limb(ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f, ax + (bx - ax) * g, ay + (by - ay) * g, az + (bz - az) * g, a.t * (i ? 1.12 : 1.25), BAND); }
  if (a.pad) r.box(a.t * 1.1, a.t * 1.1, a.t * 1.1, a.pad, ex, ey, ez);
  const fx = hx - ex, fy = hy - ey, fz = hz - ez, fl = Math.hypot(fx, fy, fz) || 1;
  r.box(a.t + 0.01, a.t, a.t + 0.01, a.glove, hx + fx / fl * 0.04, hy + fy / fl * 0.04, hz + fz / fl * 0.04);
}

export type Pose = {
  /** Their colour, and team for the badge. */
  c: string; team: number;
  /** Which of OUTFITS they wear: in a match, the one for their rank (rules.ts outfitOf). */
  outfit: number;
  /** Clothes of their own instead, in a game on this engine that has them. */
  wear?: Outfit | null;
  /** How far through a stride, and how fast, 0 to 1. */
  stride: number; pace: number;
  /** 0 standing to 1 crouched. */
  crouch: number;
  pitch: number; climb: boolean; air: boolean;
  /** 0 to 1 through a reload, or -1. */
  reload: number;
  /** 0 to 1, just fired. */
  kick: number;
  /** Seconds since they were splatted, or -1, and in what colour. */
  out: number; paint: string;
  gun: Gun;
  /** Holding up their binoculars. */
  peer?: boolean;
  /** Their gun is put down, so their arms swing free. */
  bare?: boolean;
  /** Their match rank, which shows: see BAND and BEACON. */
  rank?: number;
  /** Wearing the elytra, which the match's settings give everyone or no one. */
  wings?: boolean;
  /** Where their left and right hands are, from the middle of their hips, with no gun in them. */
  hands?: readonly [left: Point, right: Point];
  /** Sitting down, their knees bent before them, or, for a number, with a leg down either side of what they sit on, that far out in radians. */
  sit?: boolean | number;
  /** How far round to their left they have turned from the hips up, their legs staying as they are, in radians. */
  twist?: number;
  /** Just how each leg is held, left and right: how far forward the thigh is, and how far back the shin from that, in radians. */
  legs?: readonly [left: readonly [thigh: number, knee: number], right: readonly [thigh: number, knee: number]];
  /** How far down their head is nodded, and how far it is turned to their left, besides where they look. */
  nod?: number; turn?: number;
  /** What their left hand holds on to, from the middle of their hips, while the right keeps the gun. */
  grip?: Point;
  /** Swimming: how far through a stroke, how hard they kick, and from 0 upright, treading water, to 1 stretched out. */
  swim?: Readonly<{ stroke: number; hard: number; flat: number }>;
};
export type Point = readonly [x: number, y: number, z: number];
export const POSE: Pose = { c: '#f0503c', team: RED, outfit: 0, stride: 0, pace: 0, crouch: 0, pitch: 0, climb: false, air: false, reload: -1, kick: 0, out: -1, paint: '#2f7de0', gun: RIFLE };
/** How long a splatted fighter stays. */
export const OUT_FOR = 1.5;
/** Where the last fighter drawn carries a light, looking along -z: under their gun's barrel, or else on their chest. */
export const LAMP: Frame = new Float64Array(12);
/** The middle of the back of the last fighter drawn, and their left and right feet, for what else they wear there. */
export const BACK: Frame = new Float64Array(12), FEET: readonly [left: Frame, right: Frame] = [new Float64Array(12), new Float64Array(12)];
/** The bottom of the head of the last fighter drawn, turned as it is, for what lands on it. */
export const HEAD: Frame = new Float64Array(12);
/** From BEACON_RANK, a short stalk rises behind the head of the last fighter drawn, and the light on its top is here, to be drawn glowing (beacon). */
export const BEACON: Frame = new Float64Array(12);
export const BEACON_RANK = 4;
/** The light on the beacon's stalk, at BEACON, drawn as glowing by whoever draws it. */
export function beacon(r: Rig) { r.box(0.12, 0.12, 0.12, yellow).push().ry(Q).box(0.09, 0.16, 0.09, yellow).pop(); }

/** Two swept panels with striped tips, folded down the back between jumps. */
function elytra(r: Rig, c: string, open: boolean) {
  for (const s of [-1, 1]) {
    r.push().move(s * 0.12, 0.54, 0.26).rz(s * (open ? 1.45 : 0.08)).ry(s * (open ? 1.2 : 0));
    const span = open ? 1.12 : 0.62;
    r.box(0.24, span, 0.08, ink, 0, -span / 2, 0)
      .box(0.2, span * 0.8, 0.09, c, 0, -span * 0.42, 0)
      .box(0.22, 0.065, 0.095, yellow, 0, -span * 0.85, 0);
    if (open) r.box(0.21, 0.82, 0.065, tint(c, 0.7), -s * 0.21, -0.48, 0);
    r.pop();
  }
}

/** Figures of its own, for a look that has them (splashdown/poster/body.ts), drawn wherever a rig makes smooth shapes. Paintball has none. */
export const round: { fighter?(r: Rig, p: Pose): void; hands?(r: Rig, h: Hold): void; sentry?(r: Rig, c: string, yaw: number, aim: number, pitch: number): void; binoculars?(r: Rig, c: string): void; torch?(r: Rig): Rig } = {};

/** Feet at the rig, looking along -z. */
export function fighter(r: Rig, p: Pose) {
  if (r.smooth && round.fighter) { round.fighter(r, p); return; }
  const { c, swim } = p, crouch = swim ? 0 : p.crouch, o = p.wear ?? outfitOf(p.outfit), dead = p.out >= 0, fall = dead ? Math.min(1, p.out / 0.35) : 0, a = o.sleeve(c), paint = skinned()?.filling ?? p.paint, rank = p.rank ?? 1, bands = rank >= 3 ? 2 : rank >= 2 ? 1 : 0;
  r.push().scale(0.94);
  if (dead) {
    // Thrown back onto the grass, then gone.
    const gone = Math.max(0, Math.min(1, (p.out - OUT_FOR + 0.3) / 0.3));
    r.move(0, Math.sin(Math.min(1, p.out / 0.5) * Math.PI) * 0.35 + 0.16 * fall, 0.5 * fall).scale(1 - gone).rx(fall * fall * 1.42);
  }
  // Whoever sits stays in their seat, and only bends low.
  const sit = !!p.sit && !dead, wide = sit && typeof p.sit === 'number' ? p.sit : 0, squat = sit ? 0 : crouch, hip = 0.72 - squat * 0.34, lean = crouch * (sit ? 0.85 : 0.42) + (p.pace > 0.6 ? 0.06 : 0);
  for (const s of [-1, 1]) {
    const go = Math.sin(p.stride + (s > 0 ? 0 : Math.PI)), swing = dead ? -s * 0.25 : sit ? wide ? 0.95 : 1.42 : p.climb ? 0.5 + go * 0.5 : p.air ? s * 0.45 : go * 0.75 * p.pace;
    const kick = swim ? Math.sin(swim.stroke + (s > 0 ? 0 : Math.PI)) : 0, late = swim ? Math.max(0, -Math.cos(swim.stroke + (s > 0 ? 0 : Math.PI))) : 0;
    const held = dead ? undefined : p.legs?.[s < 0 ? 0 : 1], thigh = held ? held[0] : swim && !dead ? (0.6 + kick * 0.4) * (1 - swim.flat) + kick * 0.5 * swim.hard * swim.flat : swing + squat * 1.15, knee = held ? held[1] : dead ? 0 : swim ? -(0.95 - kick * 0.4) * (1 - swim.flat) - (0.16 + late * 0.6 * swim.hard) * swim.flat : sit ? wide ? -1.05 : -1.4 : p.climb ? -0.9 : p.air ? -0.7 : -Math.max(0, -Math.cos(p.stride + (s > 0 ? 0 : Math.PI))) * 0.8 * p.pace - squat * 1.75;
    r.push().move(s * 0.16, hip, 0);
    if (wide) r.rz(s * wide);
    r.rx(thigh);
    o.thigh(r, c, s);
    r.move(0, -0.32, 0);
    // Down past the flanks of whatever is between them.
    if (wide) r.rx(-thigh).rz(-s * wide * 0.9).rx(thigh);
    r.rx(knee);
    o.shin(r, c, s);
    // A swimmer's toes point, and where a leg is held just so its foot goes with it.
    r.rx(swim && !dead ? -0.5 - 0.7 * swim.flat : -(thigh + knee) * (dead || held ? 0 : 0.8));
    FEET[s < 0 ? 0 : 1].set(r.m);
    o.foot(r, c, s);
    r.pop();
  }
  r.push().move(0, hip - 0.05, 0);
  if (p.twist) r.ry(p.twist);
  r.rx(-lean);
  o.torso(r, c, p.team);
  if (p.wings && !dead) elytra(r, c, p.air);
  r.push().move(0, 0.34, 0.2); BACK.set(r.m); r.pop();
  // A big blocky splat, like the ones on the walls: a dark edge, fingers with balls on the end, a dot, a drip and a shine. It follows the jersey even when the player was crouching.
  if (dead) {
    const z = o.chest ?? (p.outfit === TROOPER ? -0.25 : -0.21), c = paint, edge = tint(c, 0.64);
    r.box(0.34, 0.3, 0.06, edge, 0, 0.42, z + 0.005).box(0.3, 0.26, 0.066, c, 0, 0.42, z);
    r.box(0.06, 0.12, 0.066, c, 0.12, 0.58, z).box(0.12, 0.12, 0.072, c, 0.15, 0.66, z);
    r.box(0.14, 0.07, 0.066, c, -0.2, 0.48, z).box(0.1, 0.1, 0.072, c, -0.28, 0.48, z);
    r.box(0.06, 0.18, 0.066, c, 0.07, 0.24, z).box(0.1, 0.1, 0.072, c, 0.07, 0.15, z).box(0.06, 0.06, 0.066, c, -0.2, 0.26, z);
    r.box(0.1, 0.04, 0.012, tint(c, 1.8), -0.07, 0.5, z - 0.035).box(0.04, 0.04, 0.012, tint(c, 1.8), 0.01, 0.52, z - 0.035);
  }
  const top = 0.62, sx = 0.4, sy = top - 0.04;
  r.push().move(0, top - 0.12, -0.24); LAMP.set(r.m); r.pop();
  if (rank >= BEACON_RANK && !dead) { r.box(0.04, 0.62, 0.04, STEEL, 0.14, top + 0.4, 0.24); r.push().move(0.14, top + 0.76, 0.24); BEACON.set(r.m); r.pop(); }
  if (dead) for (const s of [-1, 1]) arm(r, s * sx, sy, 0, s * 0.72, top + 0.3, -0.12, s, a, bands);
  else if (p.climb) for (const s of [-1, 1]) arm(r, s * sx, sy, 0, s * 0.26, top + 0.25 + Math.sin(p.stride + (s > 0 ? Math.PI : 0)) * 0.2, -0.36, s, a, bands);
  else if (p.peer) for (const s of [-1, 1]) arm(r, s * sx, sy, 0, s * 0.2, top + o.eyes + 0.02, -0.4, s, a, bands);
  else if (p.hands) for (const s of [-1, 1]) { const [x, y, z] = p.hands[s < 0 ? 0 : 1]; arm(r, s * sx, sy, 0, x, y, z, s, a, bands); }
  // Running empty-handed, each arm swings against its leg.
  else if (p.bare) for (const s of [-1, 1]) { const go = Math.sin(p.stride + (s > 0 ? Math.PI : 0)) * (p.air ? 0.3 : p.pace); arm(r, s * sx, sy, 0, s * 0.44, top - 0.5 + Math.abs(go) * 0.12, -go * 0.32, s, a, bands); }
  else {
    const re = p.reload >= 0 ? Math.sin(Math.min(1, p.reload) * Math.PI) : 0, g = HELD[p.gun], G = 0.68, gy = -0.04, gz = -0.34;
    r.push().move(0, top - 0.08, 0).rx(p.pitch + lean - re * 0.35).move(0, 0, p.kick * 0.06);
    if (!p.grip) arm(r, -sx, 0.04, 0, g.fore[0] * G - 0.02, gy + g.fore[1] * G + re * 0.3, Math.max(-0.5, gz + g.fore[2] * G) + re * 0.14, -1, a, bands);
    r.push().move(0, gy, gz).scale(G); gunModel(r, p.gun, c, undefined, p.kick); r.move(...UNDER); LAMP.set(r.m); r.pop();
    arm(r, sx, 0.04, 0, g.grip[0] * G + 0.02, gy + g.grip[1] * G + 0.03, gz + g.grip[2] * G, 1, a, bands);
    if (re > 0.2) r.box(0.12, 0.2, 0.12, skinned()?.filling ?? c, -0.02, gy + 0.36 + (1 - re) * 0.2, gz + 0.02);
    r.pop();
    if (p.grip) arm(r, -sx, sy, 0, p.grip[0], p.grip[1], p.grip[2], -1, a, bands);
  }
  // Head: a little of the pitch.
  r.move(0, top + 0.05, 0);
  if (p.turn && !dead) r.ry(p.turn);
  r.rx(lean + (dead ? 0.3 : Math.max(-0.5, Math.min(0.6, p.pitch * 0.6))) - (dead ? 0 : p.nod ?? 0));
  HEAD.set(r.m);
  o.head(r, c, p.team);
  if (p.peer) { r.push().move(0, o.eyes, -0.42); binoculars(r, c); r.pop(); }
  if (dead) {
    const z = o.face ?? (p.outfit === PRO ? -0.3 : -0.28);
    r.box(0.22, 0.18, 0.06, tint(paint, 0.64), -0.08, o.eyes, z + 0.005).box(0.19, 0.15, 0.066, paint, -0.08, o.eyes, z);
    r.box(0.09, 0.09, 0.066, paint, 0.1, o.eyes + 0.04, z).box(0.06, 0.12, 0.066, paint, -0.03, o.eyes - 0.1, z);
    r.box(0.06, 0.03, 0.012, tint(paint, 1.8), -0.12, o.eyes + 0.035, z - 0.035);
  }
  r.pop();
  r.pop();
}

export type Hold = { /** The left hand is busy elsewhere. */ one?: boolean; c: string; /** Which of OUTFITS they wear, for their sleeves. */ outfit: number; /** Clothes of their own instead. */ wear?: Outfit | null; ammo: number; /** The gun is made of gold. */ gold?: boolean; reload: number; kick: number; bobX: number; bobY: number; lagX: number; lagY: number; tall: boolean; draw: number; item: Item; /** Draws what another game brings to throw or set down, while that is in hand. */ thing?: (r: Rig, c: string) => void; /** 0 at the hip to 1 looking down it. */ aim: number; /** There is a light under the barrel. */ torch?: boolean };
export const handFov = (tall: boolean) => tall ? 74 : 62;

/** Turns the rig to the middle of a gun as they hold it. */
export function holdGun(r: Rig, h: Hold) {
  const u = h.reload, re = u < 0 ? 0 : Math.min(1, u / 0.18, (1 - u) / 0.16);
  r.push().move((h.tall ? 0.2 : 0.36) * (1 - h.aim) + h.bobX + h.lagX, -0.38 - h.aim * 0.06 + h.bobY + h.lagY - h.draw * 0.5, -0.8 + h.kick * 0.07).rx(0.03 + h.kick * 0.05 - re * 0.16 - h.draw * 0.6).ry(0.1 * (1 - h.aim) + re * 0.22).rz(-re * 0.2).move(-re * 0.1, re * 0.05, 0).scale(h.tall ? 0.6 : 0.68);
}

/** Offset from the eye. Match the hands' projection even when the world camera zooms. */
export function muzzle(r: Rig, h: Hold, gun: Gun, yaw: number, pitch: number, fov: number) {
  holdGun(r.reset(), h);
  const m = r.move(0, 0.03, -HELD[gun].barrel).m;
  const scale = Math.tan(fov * Math.PI / 360) / Math.tan(handFov(h.tall) * Math.PI / 360);
  const x = m[9] * scale, y = m[10] * scale, z = m[11];
  return r.reset().ry(yaw).rx(pitch).move(x, y, z).m;
}

/** Your own hands and what is in them, as the camera sees them, furthest first for the tutorial, which paints them in that order. `reload` is 0 to 1, or -1. */
export function hands(r: Rig, h: Hold) {
  if (r.smooth && round.hands) { round.hands(r, h); return; }
  const { c } = h, u = h.reload, alt = tint(c, 1.24), a = (h.wear ?? outfitOf(h.outfit)).sleeve(c);
  holdGun(r, h);
  if (h.item === THERMAL) {
    r.move(-0.1, 0.1 + h.aim * 0.3, 0.05);
    for (const s of [-1, 1]) r.limb(s * 0.24, -0.05, 0.1, s * 0.6, -0.4, 0.8, 0.2, a.fore).box(0.15, 0.2, 0.22, a.glove, s * 0.24, -0.02, 0.02);
    binoculars(r.push().scale(1.7), c); r.pop();
    r.pop();
    return;
  }
  if (h.item === GRENADE || h.item === SENTRY || isBring(h.item)) {
    if (isBring(h.item)) { r.push().move(0, 0.02, -0.1); h.thing?.(r, c); }
    else if (h.item === GRENADE) grenade(r.push().move(0, 0.08, -0.1).scale(1.7), c); else sentry(r.push().move(0, -0.1, -0.2).scale(0.4), c, 0, 0, 0);
    r.pop();
    r.box(0.2, 0.17, 0.2, a.glove, 0, -0.17, 0.02).box(0.21, 0.21, 0.8, a.fore, 0.08, -0.22, 0.5);
    r.pop();
    return;
  }
  const gun = isGun(h.item) ? h.item : RIFLE, g = HELD[gun];
  if (u < 0 && !h.one) r.limb(g.fore[0] - 0.02, g.fore[1] - 0.04, g.fore[2] + 0.04, -0.6, -0.4, 0.42, 0.2, a.fore).box(0.2, 0.15, 0.2, a.glove, g.fore[0] - 0.02, g.fore[1], g.fore[2]);
  if (h.torch) torch(r.push().move(...UNDER)).pop();
  gunModel(r, gun, h.gold ? GOLD : c, u < 0 ? h.ammo : Math.max(h.ammo, Math.floor(Math.max(0, (u - 0.3) / 0.5) * specOf(gun).hopper)), h.kick);
  if (u >= 0) {
    // The left hand tips a pod of paint over the hopper, or a bottle of whatever else the guns hold.
    const fluid = skinned()?.filling, tip = Math.min(1, Math.max(0, (u - 0.16) / 0.14)) * Math.min(1, (1 - u) / 0.2);
    r.push().move(-0.17 - (1 - tip) * 0.35, 0.5 - (1 - tip) * 0.5, 0).rz(-2 * tip);
    r.box(0.15, 0.34, 0.15, fluid ?? ink).box(0.17, 0.05, 0.17, yellow, 0, 0.16, 0).box(0.21, 0.16, 0.21, a.glove, 0, -0.06, 0); r.pop();
    r.limb(-0.25 - (1 - tip) * 0.35, 0.44 - (1 - tip) * 0.45, 0.02, -1, -0.28, 0.05, 0.16, a.fore);
    if (tip > 0.8) for (let i = 0; i < 3; i++) { const f = (u * 9 + i / 3) % 1; r.box(0.055, 0.055, 0.055, fluid ? (i ? fluid : lens) : i ? c : alt, 0.02 + i * 0.012, 0.46 - f * 0.2, -0.04 + i * 0.07); }
  }
  r.box(0.2, 0.17, 0.2, a.glove, g.grip[0], g.grip[1] + 0.02, g.grip[2] - 0.02).box(0.21, 0.21, 0.8, a.fore, 0.08, -0.22, 0.62);
  r.pop();
}

/** A flag small enough to carry, from the foot of its pole at the rig. */
export function banner(r: Rig, c: string, team: number, now: number, k = 1) {
  r.up(0.1, 2.5, 0.1, cream, 0, 0, 0).up(0.16, 0.16, 0.16, yellow, 0, 2.5, 0);
  for (let i = 0; i < 4; i++) r.box(0.32, 0.8, 0.07, c, 0.2 + i * 0.31, 2.05, Math.sin(now * 3.2 - i * 0.9) * 0.03 * (i + 1) * k);
  for (const s of [-1, 1]) badge(r, team, 0.3, 0.66, 2.05, Math.sin(now * 3.2 - 1.4) * 0.08 * k + s * 0.05, 0.04);
}
export const POLE = 4.6;
/** The cloth of a flag whose pole stands at the rig. It hangs lower once it isn't anyone's. */
export function cloth(r: Rig, c: string, team: number, now: number, k = 1) {
  const n = 5, wide = 1.8 / n;
  for (let i = 0; i < n; i++) {
    const a = Math.sin(now * 3.2 - i * 0.9) * 0.06 * (i + 1) * k;
    r.box(wide + 0.01, 1.05, 0.1, c, 0.1 + wide * (i + 0.5), POLE - 0.65, a);
  }
  const a = Math.sin(now * 3.2 - 1.8) * 0.18 * k;
  for (const s of [-1, 1]) badge(r, team, 0.4, 0.98, POLE - 0.65, a + s * 0.07, 0.04);
}
