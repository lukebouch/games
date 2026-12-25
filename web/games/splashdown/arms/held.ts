// How far each gun reaches and where it is held, and how one is drawn. The bore runs along -z, 3 cm above the middle of the receiver, and each fits in a pair of hands.
import type { Rig } from '../../../kit/three/rig.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, DROPS, SLINGSHOT } from './guns.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from '../fight/numbers.ts';

type Point = readonly [number, number, number];
/** How far it reaches forward, back and up, and where the hands go. */
export type Reach = { barrel: number; grip: Point; fore: Point; stock: number; top: number };
export const HELD: Record<Gun, Reach> = {
  [RIFLE]:   { barrel: 0.87, grip: [0, -0.2, 0.17], fore: [0, -0.12, -0.3], stock: 0.68, top: 0.34 },
  [SNIPER]:  { barrel: 1.52, grip: [0, -0.2, 0.17], fore: [0, -0.12, -0.4], stock: 0.8, top: 0.27 },
  [PISTOL]:  { barrel: 0.55, grip: [0, -0.2, 0.17], fore: [0, -0.24, 0.08], stock: 0.25, top: 0.25 },
  [MACHINE]: { barrel: 1.06, grip: [0, -0.2, 0.17], fore: [0, -0.19, -0.4], stock: 0.68, top: 0.38 },
  [RPG]:     { barrel: 1.02, grip: [0, -0.2, 0.17], fore: [0, -0.21, -0.36], stock: 0.6, top: 0.24 },
  [BLUNDERBUSS]: { barrel: 0.76, grip: [0, -0.16, 0.17], fore: [0, -0.13, -0.26], stock: 0.6, top: 0.27 },
  [BOUNCER]:     { barrel: 0.86, grip: [0, -0.2, 0.17], fore: [0, -0.17, -0.28], stock: 0.46, top: 0.33 },
  [BUBBLES]:     { barrel: 0.5, grip: [0, -0.2, 0.13], fore: [0, -0.27, -0.12], stock: 0.2, top: 0.24 },
  [SLINGSHOT]:   { barrel: 0.5, grip: [0, -0.02, 0.24], fore: [0, -0.26, -0.42], stock: 0.3, top: 0.22 },
  // Only ever a sprinkler's.
  [DROPS]:       { barrel: 0.5, grip: [0, -0.2, 0.17], fore: [0, -0.2, -0.2], stock: 0.3, top: 0.2 },
};
/** Draws a gun in a colour, `fill` full, from 0 to 1, with `ammo` balls left. */
export type Model = (r: Rig, c: string, fill: number, ammo: number, kick: number) => void;
