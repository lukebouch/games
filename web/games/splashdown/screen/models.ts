// How everyone stands, moves and holds what they carry.
import { HOODIE, badge, type Outfit, type Sleeve } from '../../../engine/screen/figure/clothes.ts';
import {
  armsAiming,
  filling,
  holdGun,
  leftHand,
  muzzleOf,
  pouring,
  rightHand,
  underHand,
  type Held,
} from '../../../engine/screen/figure/gun-in-hand.ts';
import {
  SIZE,
  SOCKET,
  TOP,
  arm,
  armsClimbing,
  armsFlung,
  armsSwinging,
  elytra,
  splatOnChest,
  splatOnFace,
  thrown,
} from '../../../engine/screen/figure/limbs.ts';
import { sentry } from '../../../engine/screen/figure/sentry.ts';
import { C } from '../../../engine/look.ts';
import type { Frame, Rig } from '../../../kit/three/rig.ts';
import { HELD } from '../arms/held.ts';
import { WATER, thrownBalloon } from '../arms/soakers.ts';
import { isGun } from '../fight/guns.ts';
import { GRENADE, RED, RIFLE, SENTRY, isThing, specOf, type Gun, type Item } from '../fight/numbers.ts';
import { gunModel } from './guns.ts';
import { GOLD } from './look.ts';

export { badge, sentry, type Outfit, type Sleeve };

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
/** The middle of the back of the last fighter drawn, and their left and right feet, for what else they wear there. */
export const BACK: Frame = new Float64Array(12);
export const FEET: readonly [left: Frame, right: Frame] = [new Float64Array(12), new Float64Array(12)];
/** The bottom of the head of the last fighter drawn, turned as it is, for what lands on it. */
export const HEAD: Frame = new Float64Array(12);

/** How far out the legs of someone astride something are, in radians, or 0 for anyone else. */
const astride = (p: Pose) => (typeof p.sit === 'number' && p.out < 0 ? p.sit : 0);
/** Whoever sits stays in their seat, and a swimmer has no use for crouching. */
const squatOf = (p: Pose) => (p.swim || (p.sit && p.out < 0) ? 0 : p.crouch);
/** How far a thigh is forward, seated on a chair or with a leg down either side, and how far back the shin from that. */
const SEATED = { thigh: 1.42, knee: -1.4 };
const ASTRIDE = { thigh: 0.95, knee: -1.05 };

/** Feet at the rig, looking along -z. */
export function fighter(r: Rig, p: Pose) {
  const { c } = p;
  const o = p.wear ?? HOODIE;
  const dead = p.out >= 0;
  const sleeve = o.sleeve(c);
  r.push().scale(SIZE);
  if (dead) thrown(r, p.out);
  const hip = 0.72 - squatOf(p) * 0.34;
  // Whoever sits only bends low.
  const bend = p.sit && !dead ? 0.85 : 0.42;
  const lean = (p.swim ? 0 : p.crouch) * bend + (p.pace > 0.6 ? 0.06 : 0);
  for (const s of [-1, 1]) leg(r, p, o, hip, s);
  r.push().move(0, hip - 0.05, 0);
  if (p.twist) r.ry(p.twist);
  r.rx(-lean);
  o.torso(r, c, p.team);
  if (p.wings && !dead) elytra(r, c, p.air);
  r.push().move(0, 0.34, 0.2);
  BACK.set(r.m);
  r.pop();
  if (dead) splatOnChest(r, WATER, o.chest ?? -0.21);
  arms(r, p, sleeve, lean);
  r.move(0, TOP + 0.05, 0);
  if (p.turn && !dead) r.ry(p.turn);
  // The head follows a little of the pitch.
  r.rx(lean + (dead ? 0.3 : Math.max(-0.5, Math.min(0.6, p.pitch * 0.6))) - (dead ? 0 : (p.nod ?? 0)));
  HEAD.set(r.m);
  o.head(r, c, p.team);
  if (dead) splatOnFace(r, WATER, o.eyes, o.face ?? -0.28);
  r.pop();
  r.pop();
}
function leg(r: Rig, p: Pose, o: Outfit, hip: number, s: number) {
  const { c, swim } = p;
  const dead = p.out >= 0;
  const wide = astride(p);
  const side = s < 0 ? 0 : 1;
  const held = dead ? undefined : p.legs?.[side];
  const thigh = held ? held[0] : thighOf(p, s);
  const knee = held ? held[1] : kneeOf(p, s);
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
  FEET[side].set(r.m);
  o.foot(r, c, s);
  r.pop();
}
/** How far forward the thigh on side `s` is, and how far back the shin from that. */
function thighOf(p: Pose, s: number) {
  const { swim } = p;
  const phase = s > 0 ? 0 : Math.PI;
  const squat = squatOf(p) * 1.15;
  if (p.out >= 0) return -s * 0.25 + squat;
  if (swim) {
    const kick = Math.sin(swim.stroke + phase);
    return (0.6 + kick * 0.4) * (1 - swim.flat) + kick * 0.5 * swim.hard * swim.flat;
  }
  if (p.sit) return (astride(p) ? ASTRIDE : SEATED).thigh + squat;
  const go = Math.sin(p.stride + phase);
  if (p.climb) return 0.5 + go * 0.5 + squat;
  return (p.air ? s * 0.45 : go * 0.75 * p.pace) + squat;
}
function kneeOf(p: Pose, s: number) {
  const { swim } = p;
  const phase = s > 0 ? 0 : Math.PI;
  if (p.out >= 0) return 0;
  if (swim) {
    const kick = Math.sin(swim.stroke + phase);
    const late = Math.max(0, -Math.cos(swim.stroke + phase));
    return -(0.95 - kick * 0.4) * (1 - swim.flat) - (0.16 + late * 0.6 * swim.hard) * swim.flat;
  }
  if (p.sit) return (astride(p) ? ASTRIDE : SEATED).knee;
  if (p.climb) return -0.9;
  if (p.air) return -0.7;
  return -Math.max(0, -Math.cos(p.stride + phase)) * 0.8 * p.pace - squatOf(p) * 1.75;
}
function arms(r: Rig, p: Pose, sleeve: Sleeve, lean: number) {
  if (p.out >= 0) armsFlung(r, sleeve);
  else if (p.climb) armsClimbing(r, p.stride, sleeve);
  else if (p.hands) {
    const [left, right] = p.hands;
    arm(r, -1, SOCKET, left[0], left[1], left[2], sleeve);
    arm(r, 1, SOCKET, right[0], right[1], right[2], sleeve);
  } else if (p.bare) armsSwinging(r, p.stride, p.air ? 0.3 : p.pace, sleeve);
  else armsAiming(r, p, HELD[p.gun], drawGun, sleeve, lean, WATER);
}
const drawGun = (r: Rig, p: Pose) => gunModel(r, p.gun, p.c, undefined, p.kick);

export type Hold = Held & {
  /** The left hand is busy elsewhere. */
  one?: boolean;
  c: string;
  /** The clothes they have on, for their sleeves, or a ranger's. */
  wear?: Outfit | null;
  ammo: number;
  /** The gun is made of gold. */
  gold?: boolean;
  item: Item;
  /** Draws what there is to throw or set down, while that is in hand. */
  thing?: (r: Rig, c: string) => void;
};
/** Offset from the eye. */
export const muzzle = (r: Rig, h: Hold, gun: Gun, yaw: number, pitch: number, fov: number) =>
  muzzleOf(r, h, HELD[gun].barrel, yaw, pitch, fov);

/** Your own hands and what is in them, as the camera sees them. */
export function hands(r: Rig, h: Hold) {
  const { item } = h;
  const sleeve = (h.wear ?? HOODIE).sleeve(h.c);
  holdGun(r, h);
  if (item === GRENADE || item === SENTRY || isThing(item)) carrying(r, h, sleeve);
  else gunning(r, h, isGun(item) ? item : RIFLE, sleeve);
  r.pop();
}
function carrying(r: Rig, h: Hold, a: Sleeve) {
  const { c, item } = h;
  if (isThing(item)) {
    r.push().move(0, 0.02, -0.1);
    h.thing?.(r, c);
  } else if (item === GRENADE) thrownBalloon(r.push().move(0, 0.08, -0.1).scale(1.7), c);
  else sentry(r.push().move(0, -0.1, -0.2).scale(0.4), c, 0, 0, 0);
  r.pop();
  underHand(r, a);
}
function gunning(r: Rig, h: Hold, gun: Gun, a: Sleeve) {
  const { reload } = h;
  const held = HELD[gun];
  if (reload < 0 && !h.one) leftHand(r, held, a);
  gunModel(r, gun, h.gold ? GOLD : h.c, filling(h.ammo, specOf(gun).hopper, reload), h.kick);
  if (reload >= 0) pouring(r, reload, a, WATER, WATER, C.lens);
  rightHand(r, held, a);
}
