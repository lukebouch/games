// Guns as they are held: against a fighter's shoulder, and in your own hands as your eye sees them.
import type { Rig } from '../../../kit/three/rig.ts';
import { C, handFov } from '../../look.ts';
import type { Sleeve } from './clothes.ts';
import { SOCKET, TOP, arm } from './limbs.ts';

const { yellow } = C;
type Point = readonly [number, number, number];
/** Where the right hand and the left go on a gun, from its middle. */
export type Grips = { grip: Point; fore: Point };

// ---- a fighter's ----

/** How big a gun is in a fighter's hands, of what it is drawn as, and where its middle is from their shoulders. */
export const IN_ARMS = 0.68;
const GUN_Y = -0.04;
const GUN_Z = -0.34;
/** How high the shoulders are above the gun's turning point. */
const ON_GUN = 0.04;
export type Aiming = {
  pitch: number;
  /** 0 to 1 through a reload, or -1. */
  reload: number;
  /** 0 to 1, just fired. */
  kick: number;
  /** What their left hand holds on to, from the middle of their hips, while the right keeps the gun. */
  grip?: Point;
};
/**
 * Both arms and the gun, which `model` draws from `pose` with the rig at its middle. Leaning forward by `lean` they
 * still aim where they look. `fill` is the colour of what goes into it for a reload.
 */
export function armsAiming<Pose extends Aiming>(
  r: Rig,
  pose: Pose,
  { grip, fore }: Grips,
  model: (r: Rig, pose: Pose) => void,
  sleeve: Sleeve,
  lean: number,
  fill: string,
) {
  const re = pose.reload >= 0 ? Math.sin(Math.min(1, pose.reload) * Math.PI) : 0;
  r.push()
    .move(0, TOP - 0.08, 0)
    .rx(pose.pitch + lean - re * 0.35)
    .move(0, 0, pose.kick * 0.06);
  if (!pose.grip) {
    const x = fore[0] * IN_ARMS - 0.02;
    const y = GUN_Y + fore[1] * IN_ARMS + re * 0.3;
    arm(r, -1, ON_GUN, x, y, Math.max(-0.5, GUN_Z + fore[2] * IN_ARMS) + re * 0.14, sleeve);
  }
  r.push().move(0, GUN_Y, GUN_Z).scale(IN_ARMS);
  model(r, pose);
  r.pop();
  const x = grip[0] * IN_ARMS + 0.02;
  arm(r, 1, ON_GUN, x, GUN_Y + grip[1] * IN_ARMS + 0.03, GUN_Z + grip[2] * IN_ARMS, sleeve);
  if (re > 0.2) r.box(0.12, 0.2, 0.12, fill, -0.02, GUN_Y + 0.36 + (1 - re) * 0.2, GUN_Z + 0.02);
  r.pop();
  if (pose.grip) arm(r, -1, SOCKET, pose.grip[0], pose.grip[1], pose.grip[2], sleeve);
}

// ---- your own ----

/**
 * How your own gun is held. `reload` is 0 to 1, or -1, `kick` is 1 just fired, `draw` is 1 before it is brought up, and
 * `aim` is 0 at the hip to 1 looking down it. It sways by `bob` as you walk, and lags behind as you turn.
 */
export type Held = {
  reload: number;
  kick: number;
  bobX: number;
  bobY: number;
  lagX: number;
  lagY: number;
  /** The screen is taller than it is wide. */
  tall: boolean;
  draw: number;
  aim: number;
};
/** Turns the rig to the middle of a gun as they hold it. */
export function holdGun(r: Rig, h: Held) {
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
/**
 * Where a barrel of that length ends, from the eye. It matches the hands' projection even when the world's camera
 * zooms.
 */
export function muzzleOf(r: Rig, h: Held, barrel: number, yaw: number, pitch: number, fov: number) {
  holdGun(r.reset(), h);
  const m = r.move(0, 0.03, -barrel).m;
  const scale = Math.tan((fov * Math.PI) / 360) / Math.tan((handFov(h.tall) * Math.PI) / 360);
  const x = m[9] * scale;
  const y = m[10] * scale;
  const z = m[11];
  return r.reset().ry(yaw).rx(pitch).move(x, y, z).m;
}

/** The left hand under the barrel. */
export function leftHand(r: Rig, { fore: [x, y, z] }: Grips, a: Sleeve) {
  r.limb(x - 0.02, y - 0.04, z + 0.04, -0.6, -0.4, 0.42, 0.2, a.fore).box(0.2, 0.15, 0.2, a.glove, x - 0.02, y, z);
}
/** The right hand round the grip. */
export function rightHand(r: Rig, { grip: [x, y, z] }: Grips, a: Sleeve) {
  r.box(0.2, 0.17, 0.2, a.glove, x, y + 0.02, z - 0.02).box(0.21, 0.21, 0.8, a.fore, 0.08, -0.22, 0.62);
}
/** The right hand under something that isn't a gun. */
export function underHand(r: Rig, a: Sleeve) {
  r.box(0.2, 0.17, 0.2, a.glove, 0, -0.17, 0.02).box(0.21, 0.21, 0.8, a.fore, 0.08, -0.22, 0.5);
}
/** What is in a gun that holds `holds`, `u` of the way through a reload, as it fills. */
export const filling = (ammo: number, holds: number, u: number) =>
  u < 0 ? ammo : Math.max(ammo, Math.floor(Math.max(0, (u - 0.3) / 0.5) * holds));
/** How far a bottle is tipped before it pours, and how many drops are falling at once. */
const TIPPED = 0.8;
const FALLING = 3;
/**
 * The left hand tips a bottle into the gun, `u` of the way through a reload. What pours is `c`, but for one drop in
 * three that is `alt`.
 */
export function pouring(r: Rig, u: number, a: Sleeve, bottle: string, c: string, alt: string) {
  const tip = Math.min(1, Math.max(0, (u - 0.16) / 0.14)) * Math.min(1, (1 - u) / 0.2);
  r.push()
    .move(-0.17 - (1 - tip) * 0.35, 0.5 - (1 - tip) * 0.5, 0)
    .rz(-2 * tip);
  r.box(0.15, 0.34, 0.15, bottle).box(0.17, 0.05, 0.17, yellow, 0, 0.16, 0).box(0.21, 0.16, 0.21, a.glove, 0, -0.06, 0);
  r.pop();
  r.limb(-0.25 - (1 - tip) * 0.35, 0.44 - (1 - tip) * 0.45, 0.02, -1, -0.28, 0.05, 0.16, a.fore);
  if (tip <= TIPPED) return;
  for (let i = 0; i < FALLING; i++) {
    const f = (u * 9 + i / FALLING) % 1;
    r.box(0.055, 0.055, 0.055, i ? c : alt, 0.02 + i * 0.012, 0.46 - f * 0.2, -0.04 + i * 0.07);
  }
}
