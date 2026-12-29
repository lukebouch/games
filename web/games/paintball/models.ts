// The fighters, and your own hands with what is in them, out of boxes.
import { C, STEEL, tint } from '../../engine/look.ts';
import type { Sleeve } from '../../engine/screen/figure/clothes.ts';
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
} from '../../engine/screen/figure/gun-in-hand.ts';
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
} from '../../engine/screen/figure/limbs.ts';
import { sentry } from '../../engine/screen/figure/sentry.ts';
import type { Frame, Rig } from '../../kit/three/rig.ts';
import { UNDER, binoculars, bucket, grenade, swung, torch } from './gear-models.ts';
import { brush, strokeOf } from './brush-model.ts';
import { HELD, gunModel } from './guns.ts';
import { outfitOf } from './outfits.ts';
import { isGun } from './physics.ts';
import { BUCKET, GRENADE, RED, RIFLE, SENTRY, THERMAL, specOf, type Gun, type Item, type Shooter } from './rules.ts';

export { banner, cloth } from './flag-models.ts';
export { grenade, sentry };

const { ink } = C;

export type Pose = {
  /** Their colour, and team for the badge. */
  c: string;
  team: number;
  /** Which of OUTFITS they wear: in a match, the one for their rank (rules.ts outfitOf). */
  outfit: number;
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
  /** Seconds since they were splatted, or -1, and in what colour. */
  out: number;
  paint: string;
  gun: Gun;
  /** Holding up their binoculars. */
  peer?: boolean;
  /** 0 to 1 through a swing of their bucket, or -1. */
  slosh?: number;
  /** Their gun is put down, so their arms swing free. */
  bare?: boolean;
  /** Seconds since a swipe of their paintbrush landed, below 0 before it does. */
  swipe?: number;
  /** Their match rank, which shows: see BAND and BEACON. */
  rank?: number;
  /** Wearing the elytra, which the match's settings give everyone or no one. */
  wings?: boolean;
};
export const POSE: Pose = {
  c: '#f0503c',
  team: RED,
  outfit: 0,
  stride: 0,
  pace: 0,
  crouch: 0,
  pitch: 0,
  climb: false,
  air: false,
  reload: -1,
  kick: 0,
  out: -1,
  paint: '#2f7de0',
  gun: RIFLE,
};
/** Where the last fighter drawn carries a light, looking along -z: under their gun's barrel, or else on their chest. */
export const LAMP: Frame = new Float64Array(12);
/**
 * From BEACON_RANK, a short stalk rises behind the head of the last fighter drawn, and the light on its top is here, to
 * be drawn glowing (beacon).
 */
export const BEACON: Frame = new Float64Array(12);
export const BEACON_RANK = 4;

/** How many bands go round their arms: one from rank 2, two from rank 3. */
function bandsOf(rank: number) {
  if (rank >= 3) return 2;
  return rank === 2 ? 1 : 0;
}
/** Feet at the rig, looking along -z. */
export function fighter(r: Rig, p: Pose) {
  const { c, crouch } = p;
  const o = outfitOf(p.outfit);
  const dead = p.out >= 0;
  const sleeve = o.sleeve(c);
  const rank = p.rank ?? 1;
  sleeve.bands = bandsOf(rank);
  r.push().scale(SIZE);
  if (dead) thrown(r, p.out);
  const hip = 0.72 - crouch * 0.34;
  const lean = crouch * 0.42 + (p.pace > 0.6 ? 0.06 : 0);
  for (const s of [-1, 1]) {
    const thigh = thighOf(p, s) + crouch * 1.15;
    const knee = kneeOf(p, s);
    r.push().move(s * 0.16, hip, 0);
    r.rx(thigh);
    o.thigh(r, c, s);
    r.move(0, -0.32, 0);
    r.rx(knee);
    o.shin(r, c, s);
    r.rx(-(thigh + knee) * (dead ? 0 : 0.8));
    o.foot(r, c, s);
    r.pop();
  }
  r.push().move(0, hip - 0.05, 0);
  r.rx(-lean);
  o.torso(r, c, p.team);
  if (p.wings && !dead) elytra(r, c, p.air);
  if (dead) splatOnChest(r, p.paint, o.chest ?? -0.21);
  r.push().move(0, TOP - 0.12, -0.24);
  LAMP.set(r.m);
  r.pop();
  if (rank >= BEACON_RANK && !dead) {
    r.box(0.04, 0.62, 0.04, STEEL, 0.14, TOP + 0.4, 0.24);
    r.push().move(0.14, TOP + 0.76, 0.24);
    BEACON.set(r.m);
    r.pop();
  }
  arms(r, p, sleeve, lean, o.eyes);
  // The head follows a little of the pitch.
  r.move(0, TOP + 0.05, 0);
  r.rx(lean + (dead ? 0.3 : Math.max(-0.5, Math.min(0.6, p.pitch * 0.6))));
  o.head(r, c, p.team);
  if (p.peer) {
    r.push().move(0, o.eyes, -0.42);
    binoculars(r, c);
    r.pop();
  }
  if (dead) splatOnFace(r, p.paint, o.eyes, o.face ?? -0.28);
  r.pop();
  r.pop();
}
/** How far forward the thigh on side `s` is, besides what crouching adds, and how far back the shin from that. */
function thighOf(p: Pose, s: number) {
  if (p.out >= 0) return -s * 0.25;
  const go = Math.sin(p.stride + (s > 0 ? 0 : Math.PI));
  if (p.climb) return 0.5 + go * 0.5;
  return p.air ? s * 0.45 : go * 0.75 * p.pace;
}
function kneeOf(p: Pose, s: number) {
  if (p.out >= 0) return 0;
  if (p.climb) return -0.9;
  if (p.air) return -0.7;
  return -Math.max(0, -Math.cos(p.stride + (s > 0 ? 0 : Math.PI))) * 0.8 * p.pace - p.crouch * 1.75;
}
function arms(r: Rig, p: Pose, sleeve: Sleeve, lean: number, eyes: number) {
  if (p.out >= 0) armsFlung(r, sleeve);
  else if ((p.slosh ?? -1) >= 0) armsSloshing(r, p, p.slosh!, sleeve, lean);
  else if (p.swipe !== undefined) brushing(r, p, p.swipe, sleeve, lean);
  else if (p.climb) armsClimbing(r, p.stride, sleeve);
  else if (p.peer) {
    for (const s of [-1, 1]) arm(r, s, SOCKET, s * 0.2, TOP + eyes + 0.02, -0.4, sleeve);
  } else if (p.bare) armsSwinging(r, p.stride, p.air ? 0.3 : p.pace, sleeve);
  else armsAiming(r, p, HELD[p.gun], gunAndLamp, sleeve, lean, p.c);
}
/** Both hands on the bucket, which goes where they look. */
function armsSloshing(r: Rig, p: Pose, u: number, sleeve: Sleeve, lean: number) {
  const { tip, reach, thrown } = swung(u);
  r.push()
    .move(0, TOP - 0.12, 0)
    .rx(p.pitch + lean);
  const y = -0.12 + reach * 0.12;
  const z = -0.42 - reach * 0.14;
  for (const s of [-1, 1]) arm(r, s, 0.08, s * 0.19, y, z, sleeve);
  r.move(0, y, z).rx(tip).move(0, -0.16, 0);
  bucket(r, p.c, thrown);
  r.pop();
}

/** The right arm swipes the brush across, while the left keeps hold of the gun, low. */
function brushing(r: Rig, p: Pose, at: number, sleeve: Sleeve, lean: number) {
  if (p.bare) arm(r, -1, SOCKET, -0.44, TOP - 0.5, 0, sleeve);
  else {
    r.push().move(-0.2, 0.2, -0.34).rx(-0.5).scale(0.68);
    gunAndLamp(r, p);
    r.pop();
    arm(r, -1, SOCKET, -0.24, 0.16, -0.36, sleeve);
  }
  const { turn, out } = strokeOf(at);
  const x = 0.22 + 0.34 * Math.sin(turn);
  const y = -0.04 - (1 - out) * 0.4;
  const z = -0.16 - 0.34 * Math.cos(turn);
  r.push()
    .move(0, TOP - 0.08, 0)
    .rx(p.pitch + lean);
  arm(r, 1, 0.04, x, y, z, sleeve);
  r.move(x, y, z).ry(-turn);
  brush(r, p.c);
  r.pop();
}
function gunAndLamp(r: Rig, p: Pose) {
  gunModel(r, p.gun, p.c, undefined, p.kick);
  r.move(...UNDER);
  LAMP.set(r.m);
}

export type Hold = Held & {
  c: string;
  /** Which of OUTFITS they wear, for their sleeves. */
  outfit: number;
  ammo: number;
  item: Item;
  /** 0 to 1 through a swing of their bucket, or -1. */
  slosh?: number;
  /** There is a light under the barrel. */
  torch?: boolean;
  /** As in Pose, and `bare` is that there is nothing else in hand. */
  swipe?: number;
  bare?: boolean;
};
/** Offset from the eye. */
export const muzzle = (r: Rig, h: Hold, gun: Shooter, yaw: number, pitch: number, fov: number) =>
  gun === BUCKET
    ? // It is held in the middle, as a gun is to aim it.
      muzzleOf(r, { ...h, aim: 1, draw: 0, reload: -1 }, MOUTH, yaw, pitch, fov)
    : muzzleOf(r, h, HELD[gun].barrel, yaw, pitch, fov);
/** How far ahead of the hands the paint leaves the bucket. */
const MOUTH = 0.45;

/**
 * Your own hands and what is in them, as the camera sees them, furthest first for the tutorial, which paints them in
 * that order.
 */
export function hands(r: Rig, h: Hold) {
  const sleeve = outfitOf(h.outfit).sleeve(h.c);
  const u = h.slosh ?? -1;
  if (u >= 0) {
    sloshing(r, h, u, sleeve);
    return;
  }
  if (h.swipe !== undefined) swiping(r, h, h.swipe, sleeve);
  if (h.bare) return;
  // What else they hold is out of the brush's way.
  holdGun(r, h.swipe === undefined ? h : { ...h, draw: Math.max(h.draw, strokeOf(h.swipe).out * 0.7) });
  if (h.item === THERMAL) peering(r, h, sleeve);
  else if (h.item === GRENADE || h.item === SENTRY) carrying(r, h, sleeve);
  else gunning(r, h, isGun(h.item) ? h.item : RIFLE, sleeve);
  r.pop();
}
/** The bucket in both hands, brought up from below, back a little, and thrown out ahead. */
function sloshing(r: Rig, h: Hold, u: number, a: Sleeve) {
  const { tip, reach, down, thrown } = swung(u);
  r.push()
    .move(h.bobX + h.lagX, -0.32 + reach * 0.14 + h.bobY + h.lagY - down * 0.65, -0.78 - reach * 0.16)
    .scale(h.tall ? 0.75 : 0.95);
  for (const s of [-1, 1])
    r.limb(s * 0.2, -0.02, 0.02, s * 0.5, -0.45, 0.6, 0.15, a.fore).box(0.12, 0.15, 0.17, a.glove, s * 0.2, 0, 0);
  r.rx(tip).move(0, -0.16, 0);
  bucket(r, h.c, thrown);
  r.pop();
}

function swiping(r: Rig, { c, tall }: Hold, at: number, a: Sleeve) {
  const { turn, out } = strokeOf(at);
  r.push()
    .move((0.04 + 0.42 * Math.sin(turn)) * (tall ? 0.6 : 1), -0.34 - (1 - out) * 0.7, -0.62 - 0.2 * Math.cos(turn))
    .ry(-turn * 0.7)
    .rx(0.75)
    .rz(-turn * 0.35)
    .scale(tall ? 0.6 : 0.8);
  brush(r, c);
  r.box(0.19, 0.19, 0.2, a.glove).limb(0, -0.02, 0.08, 0.2, -0.95, 0.5, 0.18, a.fore);
  r.pop();
}
function peering(r: Rig, { c, aim }: Hold, a: Sleeve) {
  r.move(-0.1, 0.1 + aim * 0.3, 0.05);
  for (const s of [-1, 1])
    r.limb(s * 0.24, -0.05, 0.1, s * 0.6, -0.4, 0.8, 0.2, a.fore).box(0.15, 0.2, 0.22, a.glove, s * 0.24, -0.02, 0.02);
  binoculars(r.push().scale(1.7), c);
  r.pop();
}
function carrying(r: Rig, { c, item }: Hold, a: Sleeve) {
  if (item === GRENADE) grenade(r.push().move(0, 0.08, -0.1).scale(1.7), c);
  else sentry(r.push().move(0, -0.1, -0.2).scale(0.4), c, 0, 0, 0);
  r.pop();
  underHand(r, a);
}
function gunning(r: Rig, h: Hold, gun: Gun, a: Sleeve) {
  const { c, reload } = h;
  const held = HELD[gun];
  if (reload < 0) leftHand(r, held, a);
  if (h.torch) torch(r.push().move(...UNDER)).pop();
  gunModel(r, gun, c, filling(h.ammo, specOf(gun).hopper, reload), h.kick);
  if (reload >= 0) pouring(r, reload, a, ink, c, tint(c, 1.24));
  rightHand(r, held, a);
}
