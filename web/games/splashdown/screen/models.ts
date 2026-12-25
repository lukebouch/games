// How everyone stands, moves and holds what they carry, and what clothes are made of. The figures themselves are the posters' (poster/body.ts).
import { BLUE, RED, RIFLE, type Gun, type Item } from '../fight/numbers.ts';
import { HELD } from '../arms/held.ts';
import { C, handFov } from '../../../engine/look.ts';
import type { Frame, Rig } from '../../../kit/three/rig.ts';

const { cream } = C;

/** A team's badge, so red and blue differ by more than colour: a square for red, two bars for blue. */
export function badge(r: Rig, team: number, w: number, x: number, y: number, z: number, d = 0.04) {
  if (team === RED) r.box(w, w, d, cream, x, y, z);
  else if (team === BLUE) for (const i of [-1, 1]) r.box(w * 1.25, w * 0.34, d, cream, x, y + i * w * 0.36, z);
}

export type Sleeve = { t: number; up: string; fore: string; pad?: string; glove: string };
export type Outfit = {
  /** Each is drawn about its own joint: hip, knee and ankle. */
  thigh(r: Rig, c: string, s: number): void; shin(r: Rig, c: string, s: number): void; foot(r: Rig, c: string, s: number): void;
  /** From the belt up to the shoulders, at 0.62. */
  torso(r: Rig, c: string, team: number): void;
  sleeve(c: string): Sleeve;
  /** From the bottom of the neck. */
  head(r: Rig, c: string, team: number): void;
  /** How high its eyes are. */
  eyes: number;
  /** How far forward its chest and its face reach, for water to land on, where that isn't as far as usual. */
  chest?: number; face?: number;
};
export type Pose = {
  /** Their colour, and team for the badge. */
  c: string; team: number;
  /** The clothes they have on, or a ranger's. */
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
  /** Seconds since they were splatted, or -1. */
  out: number;
  gun: Gun;
  /** They hold no gun, so their arms swing free. */
  bare?: boolean;
  /** Wearing wings. */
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
export const POSE: Pose = { c: '#f0503c', team: RED, stride: 0, pace: 0, crouch: 0, pitch: 0, climb: false, air: false, reload: -1, kick: 0, out: -1, gun: RIFLE };
/** How long someone soaked through stays. */
export const OUT_FOR = 1.5;
/** The middle of the back of the last fighter drawn, and their left and right feet, for what else they wear there. */
export const BACK: Frame = new Float64Array(12), FEET: readonly [left: Frame, right: Frame] = [new Float64Array(12), new Float64Array(12)];
/** The bottom of the head of the last fighter drawn, turned as it is, for what lands on it. */
export const HEAD: Frame = new Float64Array(12);
export type Hold = { /** The left hand is busy elsewhere. */ one?: boolean; c: string; /** The clothes they have on, for their sleeves, or a ranger's. */ wear?: Outfit | null; ammo: number; /** The gun is made of gold. */ gold?: boolean; reload: number; kick: number; bobX: number; bobY: number; lagX: number; lagY: number; tall: boolean; draw: number; item: Item; /** Draws what there is to throw or set down, while that is in hand. */ thing?: (r: Rig, c: string) => void; /** 0 at the hip to 1 looking down it. */ aim: number; };
/** Turns the rig to the middle of a gun as they hold it. */
export function holdGun(r: Rig, h: Hold) {
  const u = h.reload, re = u < 0 ? 0 : Math.min(1, u / 0.18, (1 - u) / 0.16);
  r.push().move((h.tall ? 0.2 : 0.36) * (1 - h.aim) + h.bobX + h.lagX, -0.38 - h.aim * 0.06 + h.bobY + h.lagY - h.draw * 0.5, -0.8 + h.kick * 0.07).rx(0.03 + h.kick * 0.05 - re * 0.16 - h.draw * 0.6).ry(0.1 * (1 - h.aim) + re * 0.22).rz(-re * 0.2).move(-re * 0.1, re * 0.05, 0).scale(h.tall ? 0.6 : 0.68);
}

/** Offset from the eye. Matches the hands' projection even when the world camera zooms. */
export function muzzle(r: Rig, h: Hold, gun: Gun, yaw: number, pitch: number, fov: number) {
  holdGun(r.reset(), h);
  const m = r.move(0, 0.03, -HELD[gun].barrel).m;
  const scale = Math.tan(fov * Math.PI / 360) / Math.tan(handFov(h.tall) * Math.PI / 360);
  const x = m[9] * scale, y = m[10] * scale, z = m[11];
  return r.reset().ry(yaw).rx(pitch).move(x, y, z).m;
}
