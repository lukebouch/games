// How everyone stands, moves and holds what they carry, and what clothes are made of.
import { BLUE, RED, RIFLE, type Gun, type Item, GRENADE, SENTRY, isThing, specOf } from '../fight/numbers.ts';
import { HELD } from '../arms/held.ts';
import { C, handFov, STEEL, tint } from '../../../engine/look.ts';
import type { Frame, Rig } from '../../../kit/three/rig.ts';

import { GOLD } from './look.ts';
import { gunModel } from './guns.ts';
import { WATER, thrownBalloon } from '../arms/soakers.ts';
import { isGun } from '../fight/guns.ts';
const { ink, cream, yellow, skin, pants, lens } = C;
const HAIR = '#5a3b28';

/** A team's badge, so red and blue differ by more than colour: a square for red, two bars for blue. */
export function badge(r: Rig, team: number, w: number, x: number, y: number, z: number, d = 0.04) {
  if (team === RED) r.box(w, w, d, cream, x, y, z);
  else if (team === BLUE) {
    for (const i of [-1, 1]) r.box(w * 1.25, w * 0.34, d, cream, x, y + i * w * 0.36, z);
  }
}

export type Sleeve = { t: number; up: string; fore: string; pad?: string; glove: string };
export type Outfit = {
  /** Each is drawn about its own joint: hip, knee and ankle. */
  thigh(r: Rig, c: string, s: number): void;
  shin(r: Rig, c: string, s: number): void;
  foot(r: Rig, c: string, s: number): void;
  /** From the belt up to the shoulders, at 0.62. */
  torso(r: Rig, c: string, team: number): void;
  sleeve(c: string): Sleeve;
  /** From the bottom of the neck. */
  head(r: Rig, c: string, team: number): void;
  /** How high its eyes are. */
  eyes: number;
  /** How far forward its chest and its face reach, for water to land on, where that isn't as far as usual. */
  chest?: number;
  face?: number;
};
export type Pose = {
  /** Their colour, and team for the badge. */
  c: string;
  team: number;
  /** The clothes they have on, or a ranger's. */
  wear?: Outfit | null;
  /** How far through a stride, and how fast, 0 to 1. */
  stride: number;
  pace: number;
  /** 0 standing to 1 crouched. */
  crouch: number;
  pitch: number;
  climb: boolean;
  air: boolean;
  /** 0 to 1 through a reload, or -1. */
  reload: number;
  /** 0 to 1, just fired. */
  kick: number;
  /** Seconds since they were splatted, or -1. */
  out: number;
  gun: Gun;
  /** They hold no gun, so their arms swing free. */
  bare?: boolean;
  /** Wearing wings. */
  wings?: boolean;
  /** Where their left and right hands are, from the middle of their hips, with no gun in them. */
  hands?: readonly [left: Point, right: Point];
  /**
   * Sitting down, their knees bent before them, or, for a number, with a leg down either side of what they sit on, that
   * far out in radians.
   */
  sit?: boolean | number;
  /** How far round to their left they have turned from the hips up, their legs staying as they are, in radians. */
  twist?: number;
  /**
   * Just how each leg is held, left and right: how far forward the thigh is, and how far back the shin from that, in
   * radians.
   */
  legs?: readonly [left: readonly [thigh: number, knee: number], right: readonly [thigh: number, knee: number]];
  /** How far down their head is nodded, and how far it is turned to their left, besides where they look. */
  nod?: number;
  turn?: number;
  /** What their left hand holds on to, from the middle of their hips, while the right keeps the gun. */
  grip?: Point;
  /** Swimming: how far through a stroke, how hard they kick, and from 0 upright, treading water, to 1 stretched out. */
  swim?: Readonly<{ stroke: number; hard: number; flat: number }>;
};
export type Point = readonly [x: number, y: number, z: number];
export const POSE: Pose = {
  c: '#f0503c',
  team: RED,
  stride: 0,
  pace: 0,
  crouch: 0,
  pitch: 0,
  climb: false,
  air: false,
  reload: -1,
  kick: 0,
  out: -1,
  gun: RIFLE,
};
/** How long someone soaked through stays. */
export const OUT_FOR = 1.5;
/** The middle of the back of the last fighter drawn, and their left and right feet, for what else they wear there. */
export const BACK: Frame = new Float64Array(12);
export const FEET: readonly [left: Frame, right: Frame] = [new Float64Array(12), new Float64Array(12)];
/** The bottom of the head of the last fighter drawn, turned as it is, for what lands on it. */
export const HEAD: Frame = new Float64Array(12);
export type Hold = {
  /** The left hand is busy elsewhere. */ one?: boolean;
  c: string;
  /** The clothes they have on, for their sleeves, or a ranger's. */ wear?: Outfit | null;
  ammo: number;
  /** The gun is made of gold. */ gold?: boolean;
  reload: number;
  kick: number;
  bobX: number;
  bobY: number;
  lagX: number;
  lagY: number;
  tall: boolean;
  draw: number;
  item: Item;
  /** Draws what there is to throw or set down, while that is in hand. */ thing?: (r: Rig, c: string) => void;
  /** 0 at the hip to 1 looking down it. */ aim: number;
};
/** Turns the rig to the middle of a gun as they hold it. */
export function holdGun(r: Rig, h: Hold) {
  const u = h.reload;
  const re = u < 0 ? 0 : Math.min(1, u / 0.18, (1 - u) / 0.16);
  r.push()
    .move(
      (h.tall ? 0.2 : 0.36) * (1 - h.aim) + h.bobX + h.lagX,
      -0.38 - h.aim * 0.06 + h.bobY + h.lagY - h.draw * 0.5,
      -0.8 + h.kick * 0.07,
    )
    .rx(0.03 + h.kick * 0.05 - re * 0.16 - h.draw * 0.6)
    .ry(0.1 * (1 - h.aim) + re * 0.22)
    .rz(-re * 0.2)
    .move(-re * 0.1, re * 0.05, 0)
    .scale(h.tall ? 0.6 : 0.68);
}

/** Offset from the eye. Matches the hands' projection even when the world camera zooms. */
export function muzzle(r: Rig, h: Hold, gun: Gun, yaw: number, pitch: number, fov: number) {
  holdGun(r.reset(), h);
  const m = r.move(0, 0.03, -HELD[gun].barrel).m;
  const scale = Math.tan((fov * Math.PI) / 360) / Math.tan((handFov(h.tall) * Math.PI) / 360);
  const x = m[9] * scale;
  const y = m[10] * scale;
  const z = m[11];
  return r.reset().ry(yaw).rx(pitch).move(x, y, z).m;
}

export function sentry(r: Rig, c: string, yaw: number, aim: number, pitch: number) {
  r.push().ry(yaw);
  for (const [x, z] of [
    [0, -0.42],
    [-0.36, 0.3],
    [0.36, 0.3],
  ])
    r.limb(0, 0.6, 0, x, 0.05, z, 0.07, STEEL).box(0.15, 0.04, 0.15, ink, x, 0.02, z);
  r.box(0.18, 0.14, 0.18, ink, 0, 0.63, 0);
  r.pop();
  r.push().move(0, 0.85, 0).ry(aim).box(0.42, 0.04, 0.16, ink, 0, -0.15, 0.02);
  for (const s of [-1, 1]) r.box(0.04, 0.2, 0.14, ink, s * 0.19, -0.06, 0.02);
  r.rx(pitch);
  r.box(0.08, 0.08, 0.36, STEEL, 0, 0, -0.52)
    .box(0.1, 0.1, 0.06, c, 0, 0, -0.71)
    .box(0.14, 0.14, 0.16, ink, 0, 0, -0.3);
  r.box(0.3, 0.22, 0.44, c).box(0.31, 0.05, 0.2, cream, 0, -0.02, 0.06).box(0.07, 0.07, 0.02, lens, 0.1, 0.04, -0.225);
  r.box(0.2, 0.14, 0.22, yellow, 0, 0.18, 0.06).box(0.2, 0.14, 0.06, ink, 0, 0, 0.25);
  r.pop();
}

const RANGER: Outfit = {
  // Out of the back garden: a hoodie, shorts and trainers, a cap on backwards, goggles and a bandana, and a rucksack.
  eyes: 0.25,
  thigh(r) {
    r.box(0.18, 0.4, 0.18, skin, 0, -0.16, 0).box(0.22, 0.3, 0.22, pants, 0, -0.1, 0);
  },
  shin(r) {
    r.box(0.16, 0.36, 0.16, skin, 0, -0.14, 0).box(0.17, 0.12, 0.17, cream, 0, -0.25, 0);
  },
  foot(r, c) {
    r.box(0.23, 0.12, 0.33, c, 0, -0.31, -0.05).box(0.24, 0.05, 0.34, cream, 0, -0.375, -0.05);
  },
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
    r.box(0.44, 0.07, 0.44, ink, 0, 0.26, 0)
      .box(0.42, 0.15, 0.08, ink, 0, 0.26, -0.2)
      .box(0.16, 0.1, 0.03, lens, -0.1, 0.26, -0.245)
      .box(0.16, 0.1, 0.03, lens, 0.1, 0.26, -0.245);
    r.box(0.3, 0.05, 0.04, HAIR, 0, 0.37, -0.2).box(0.44, 0.1, 0.2, HAIR, 0, 0.36, 0.12);
    r.up(0.46, 0.13, 0.46, c, 0, 0.4, 0)
      .up(0.4, 0.035, 0.2, c, 0, 0.4, 0.31)
      .box(0.2, 0.07, 0.02, cream, 0, 0.45, -0.235);
    badge(r, team, 0.08, 0, 0.45, 0.236, 0.02);
  },
};
const ARM = 0.34;
function arm(r: Rig, sx: number, sy: number, sz: number, hx: number, hy: number, hz: number, s: number, a: Sleeve) {
  const dx = hx - sx;
  const dy = hy - sy;
  const dz = hz - sz;
  const d = Math.hypot(dx, dy, dz) || 1;
  const half = Math.min(d, ARM * 2 - 0.01) / 2;
  const out = Math.sqrt(ARM * ARM - half * half);
  let bx = s * 0.7;
  let by = -1;
  let bz = 0.3;
  const along = (bx * dx + by * dy + bz * dz) / (d * d);
  bx -= along * dx;
  by -= along * dy;
  bz -= along * dz;
  const l = Math.hypot(bx, by, bz) || 1;
  const ex = sx + dx / 2 + (bx / l) * out;
  const ey = sy + dy / 2 + (by / l) * out;
  const ez = sz + dz / 2 + (bz / l) * out;
  r.limb(sx, sy, sz, ex, ey, ez, a.t, a.up).limb(ex, ey, ez, hx, hy, hz, a.t * 0.9, a.fore);
  if (a.pad) r.box(a.t * 1.1, a.t * 1.1, a.t * 1.1, a.pad, ex, ey, ez);
  const fx = hx - ex;
  const fy = hy - ey;
  const fz = hz - ez;
  const fl = Math.hypot(fx, fy, fz) || 1;
  r.box(a.t + 0.01, a.t, a.t + 0.01, a.glove, hx + (fx / fl) * 0.04, hy + (fy / fl) * 0.04, hz + (fz / fl) * 0.04);
}

/** Two swept panels with striped tips, folded down the back between jumps. */
function elytra(r: Rig, c: string, open: boolean) {
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.12, 0.54, 0.26)
      .rz(s * (open ? 1.45 : 0.08))
      .ry(s * (open ? 1.2 : 0));
    const span = open ? 1.12 : 0.62;
    r.box(0.24, span, 0.08, ink, 0, -span / 2, 0)
      .box(0.2, span * 0.8, 0.09, c, 0, -span * 0.42, 0)
      .box(0.22, 0.065, 0.095, yellow, 0, -span * 0.85, 0);
    if (open) r.box(0.21, 0.82, 0.065, tint(c, 0.7), -s * 0.21, -0.48, 0);
    r.pop();
  }
}

/** Feet at the rig, looking along -z. */
export function fighter(r: Rig, p: Pose) {
  const { c, swim } = p;
  const crouch = swim ? 0 : p.crouch;
  const o = p.wear ?? RANGER;
  const dead = p.out >= 0;
  const fall = dead ? Math.min(1, p.out / 0.35) : 0;
  const a = o.sleeve(c);
  const paint = WATER;
  r.push().scale(0.94);
  if (dead) {
    // Thrown back onto the grass, then gone.
    const gone = Math.max(0, Math.min(1, (p.out - OUT_FOR + 0.3) / 0.3));
    r.move(0, Math.sin(Math.min(1, p.out / 0.5) * Math.PI) * 0.35 + 0.16 * fall, 0.5 * fall)
      .scale(1 - gone)
      .rx(fall * fall * 1.42);
  }
  // Whoever sits stays in their seat, and only bends low.
  const sit = !!p.sit && !dead;
  const wide = sit && typeof p.sit === 'number' ? p.sit : 0;
  const squat = sit ? 0 : crouch;
  const hip = 0.72 - squat * 0.34;
  const lean = crouch * (sit ? 0.85 : 0.42) + (p.pace > 0.6 ? 0.06 : 0);
  for (const s of [-1, 1]) {
    const go = Math.sin(p.stride + (s > 0 ? 0 : Math.PI));
    const swing = dead
      ? -s * 0.25
      : sit
        ? wide
          ? 0.95
          : 1.42
        : p.climb
          ? 0.5 + go * 0.5
          : p.air
            ? s * 0.45
            : go * 0.75 * p.pace;
    const kick = swim ? Math.sin(swim.stroke + (s > 0 ? 0 : Math.PI)) : 0;
    const late = swim ? Math.max(0, -Math.cos(swim.stroke + (s > 0 ? 0 : Math.PI))) : 0;
    const held = dead ? undefined : p.legs?.[s < 0 ? 0 : 1];
    const thigh = held
      ? held[0]
      : swim && !dead
        ? (0.6 + kick * 0.4) * (1 - swim.flat) + kick * 0.5 * swim.hard * swim.flat
        : swing + squat * 1.15;
    const knee = held
      ? held[1]
      : dead
        ? 0
        : swim
          ? -(0.95 - kick * 0.4) * (1 - swim.flat) - (0.16 + late * 0.6 * swim.hard) * swim.flat
          : sit
            ? wide
              ? -1.05
              : -1.4
            : p.climb
              ? -0.9
              : p.air
                ? -0.7
                : -Math.max(0, -Math.cos(p.stride + (s > 0 ? 0 : Math.PI))) * 0.8 * p.pace - squat * 1.75;
    r.push().move(s * 0.16, hip, 0);
    if (wide) r.rz(s * wide);
    r.rx(thigh);
    o.thigh(r, c, s);
    r.move(0, -0.32, 0);
    // Down past the flanks of whatever is between them.
    if (wide)
      r.rx(-thigh)
        .rz(-s * wide * 0.9)
        .rx(thigh);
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
  r.push().move(0, 0.34, 0.2);
  BACK.set(r.m);
  r.pop();
  // A big blocky splat, like the ones on the walls: a dark edge, fingers with balls on the end, a dot, a drip and a
  // shine. It follows the jersey even when the player was crouching.
  if (dead) {
    const z = o.chest ?? -0.21;
    const c = paint;
    const edge = tint(c, 0.64);
    r.box(0.34, 0.3, 0.06, edge, 0, 0.42, z + 0.005).box(0.3, 0.26, 0.066, c, 0, 0.42, z);
    r.box(0.06, 0.12, 0.066, c, 0.12, 0.58, z).box(0.12, 0.12, 0.072, c, 0.15, 0.66, z);
    r.box(0.14, 0.07, 0.066, c, -0.2, 0.48, z).box(0.1, 0.1, 0.072, c, -0.28, 0.48, z);
    r.box(0.06, 0.18, 0.066, c, 0.07, 0.24, z)
      .box(0.1, 0.1, 0.072, c, 0.07, 0.15, z)
      .box(0.06, 0.06, 0.066, c, -0.2, 0.26, z);
    r.box(0.1, 0.04, 0.012, tint(c, 1.8), -0.07, 0.5, z - 0.035).box(
      0.04,
      0.04,
      0.012,
      tint(c, 1.8),
      0.01,
      0.52,
      z - 0.035,
    );
  }
  const top = 0.62;
  const sx = 0.4;
  const sy = top - 0.04;
  if (dead) {
    for (const s of [-1, 1]) arm(r, s * sx, sy, 0, s * 0.72, top + 0.3, -0.12, s, a);
  } else if (p.climb) {
    for (const s of [-1, 1])
      arm(r, s * sx, sy, 0, s * 0.26, top + 0.25 + Math.sin(p.stride + (s > 0 ? Math.PI : 0)) * 0.2, -0.36, s, a);
  } else if (p.hands) {
    for (const s of [-1, 1]) {
      const [x, y, z] = p.hands[s < 0 ? 0 : 1];
      arm(r, s * sx, sy, 0, x, y, z, s, a);
    }
  }
  // Running empty-handed, each arm swings against its leg.
  else if (p.bare) {
    for (const s of [-1, 1]) {
      const go = Math.sin(p.stride + (s > 0 ? Math.PI : 0)) * (p.air ? 0.3 : p.pace);
      arm(r, s * sx, sy, 0, s * 0.44, top - 0.5 + Math.abs(go) * 0.12, -go * 0.32, s, a);
    }
  } else {
    const re = p.reload >= 0 ? Math.sin(Math.min(1, p.reload) * Math.PI) : 0;
    const g = HELD[p.gun];
    const G = 0.68;
    const gy = -0.04;
    const gz = -0.34;
    r.push()
      .move(0, top - 0.08, 0)
      .rx(p.pitch + lean - re * 0.35)
      .move(0, 0, p.kick * 0.06);
    if (!p.grip)
      arm(
        r,
        -sx,
        0.04,
        0,
        g.fore[0] * G - 0.02,
        gy + g.fore[1] * G + re * 0.3,
        Math.max(-0.5, gz + g.fore[2] * G) + re * 0.14,
        -1,
        a,
      );
    r.push().move(0, gy, gz).scale(G);
    gunModel(r, p.gun, c, undefined, p.kick);
    r.pop();
    arm(r, sx, 0.04, 0, g.grip[0] * G + 0.02, gy + g.grip[1] * G + 0.03, gz + g.grip[2] * G, 1, a);
    if (re > 0.2) r.box(0.12, 0.2, 0.12, WATER, -0.02, gy + 0.36 + (1 - re) * 0.2, gz + 0.02);
    r.pop();
    if (p.grip) arm(r, -sx, sy, 0, p.grip[0], p.grip[1], p.grip[2], -1, a);
  }
  // Head: a little of the pitch.
  r.move(0, top + 0.05, 0);
  if (p.turn && !dead) r.ry(p.turn);
  r.rx(lean + (dead ? 0.3 : Math.max(-0.5, Math.min(0.6, p.pitch * 0.6))) - (dead ? 0 : (p.nod ?? 0)));
  HEAD.set(r.m);
  o.head(r, c, p.team);
  if (dead) {
    const z = o.face ?? -0.28;
    r.box(0.22, 0.18, 0.06, tint(paint, 0.64), -0.08, o.eyes, z + 0.005).box(
      0.19,
      0.15,
      0.066,
      paint,
      -0.08,
      o.eyes,
      z,
    );
    r.box(0.09, 0.09, 0.066, paint, 0.1, o.eyes + 0.04, z).box(0.06, 0.12, 0.066, paint, -0.03, o.eyes - 0.1, z);
    r.box(0.06, 0.03, 0.012, tint(paint, 1.8), -0.12, o.eyes + 0.035, z - 0.035);
  }
  r.pop();
  r.pop();
}
export function hands(r: Rig, h: Hold) {
  const { c } = h;
  const u = h.reload;
  const a = (h.wear ?? RANGER).sleeve(c);
  holdGun(r, h);
  if (h.item === GRENADE || h.item === SENTRY || isThing(h.item)) {
    if (isThing(h.item)) {
      r.push().move(0, 0.02, -0.1);
      h.thing?.(r, c);
    } else if (h.item === GRENADE) thrownBalloon(r.push().move(0, 0.08, -0.1).scale(1.7), c);
    else sentry(r.push().move(0, -0.1, -0.2).scale(0.4), c, 0, 0, 0);
    r.pop();
    r.box(0.2, 0.17, 0.2, a.glove, 0, -0.17, 0.02).box(0.21, 0.21, 0.8, a.fore, 0.08, -0.22, 0.5);
    r.pop();
    return;
  }
  const gun = isGun(h.item) ? h.item : RIFLE;
  const g = HELD[gun];
  if (u < 0 && !h.one)
    r.limb(g.fore[0] - 0.02, g.fore[1] - 0.04, g.fore[2] + 0.04, -0.6, -0.4, 0.42, 0.2, a.fore).box(
      0.2,
      0.15,
      0.2,
      a.glove,
      g.fore[0] - 0.02,
      g.fore[1],
      g.fore[2],
    );
  gunModel(
    r,
    gun,
    h.gold ? GOLD : c,
    u < 0 ? h.ammo : Math.max(h.ammo, Math.floor(Math.max(0, (u - 0.3) / 0.5) * specOf(gun).hopper)),
    h.kick,
  );
  if (u >= 0) {
    // The left hand tips a bottle of water into the tank.
    const tip = Math.min(1, Math.max(0, (u - 0.16) / 0.14)) * Math.min(1, (1 - u) / 0.2);
    r.push()
      .move(-0.17 - (1 - tip) * 0.35, 0.5 - (1 - tip) * 0.5, 0)
      .rz(-2 * tip);
    r.box(0.15, 0.34, 0.15, WATER)
      .box(0.17, 0.05, 0.17, yellow, 0, 0.16, 0)
      .box(0.21, 0.16, 0.21, a.glove, 0, -0.06, 0);
    r.pop();
    r.limb(-0.25 - (1 - tip) * 0.35, 0.44 - (1 - tip) * 0.45, 0.02, -1, -0.28, 0.05, 0.16, a.fore);
    if (tip > 0.8) {
      for (let i = 0; i < 3; i++) {
        const f = (u * 9 + i / 3) % 1;
        r.box(0.055, 0.055, 0.055, i ? WATER : lens, 0.02 + i * 0.012, 0.46 - f * 0.2, -0.04 + i * 0.07);
      }
    }
  }
  r.box(0.2, 0.17, 0.2, a.glove, g.grip[0], g.grip[1] + 0.02, g.grip[2] - 0.02).box(
    0.21,
    0.21,
    0.8,
    a.fore,
    0.08,
    -0.22,
    0.62,
  );
  r.pop();
}
