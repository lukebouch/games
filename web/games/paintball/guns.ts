// Toy paintball guns, with iron barrels and receivers and wooden furniture, like the maps around them. The bore runs along -z, 3 cm above the centre of the receiver.
// A few big blocks each: the same ones do in a player's hands, in the gun picker and across the field.
import type { Rig } from '../../kit/three/rig.ts';
import { C } from './look.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, isBrought, specOf, type Brought, type Gun } from './rules.ts';

export const HAND_BOXES = 64;
export const STEEL = '#444b63', IRON = '#383a3f';
const { ink, cream, lens } = C;
const wood = '#b0764a', dark = '#7a5232', glass = '#d5e6e4', brass = '#d9a441';
/** What is drawn with a grain: in the hands by gun-finish.ts and ultra/props.ts, and in the gun picker by Sketch. */
export const WOODS = [wood, dark] as const;

type Point = readonly [number, number, number];
/** How far it reaches forward, back and up, and where the hands go. */
export type Reach = { barrel: number; grip: Point; fore: Point; stock: number; top: number };
/** Every gun's. Those that are brought are added as they come. */
export const HELD = {
  [RIFLE]:   { barrel: 0.87, grip: [0, -0.2, 0.17], fore: [0, -0.12, -0.3], stock: 0.68, top: 0.34 },
  [SNIPER]:  { barrel: 1.52, grip: [0, -0.2, 0.17], fore: [0, -0.12, -0.4], stock: 0.8, top: 0.27 },
  [PISTOL]:  { barrel: 0.55, grip: [0, -0.2, 0.17], fore: [0, -0.24, 0.08], stock: 0.25, top: 0.25 },
  [MACHINE]: { barrel: 1.06, grip: [0, -0.2, 0.17], fore: [0, -0.19, -0.4], stock: 0.68, top: 0.38 },
  [RPG]:     { barrel: 1.02, grip: [0, -0.2, 0.17], fore: [0, -0.21, -0.36], stock: 0.6, top: 0.24 },
} as Record<number, Reach>;
/** Draws a gun in a colour, `fill` full, from 0 to 1, with `ammo` balls left. */
export type Model = (r: Rig, c: string, fill: number, ammo: number, kick: number) => void;
const BROUGHT_MODELS = new Map<Brought, Model>();
/** What a gun that another game on this engine brings looks like. */
export function bringModel(gun: Brought, held: Reach, model: Model) { HELD[gun] = held; BROUGHT_MODELS.set(gun, model); }

/** An iron barrel back to `back`, with a heavier block on its end and a band of the player's colour behind that. */
function barrel(r: Rig, gun: Gun, d: number, back: number, c: string) {
  const end = -HELD[gun].barrel;
  r.box(d * 1.5, d * 1.5, 0.1, IRON, 0, 0.03, end + 0.05)
    .box(d * 1.8, d * 1.8, 0.07, c, 0, 0.03, end + 0.135)
    .box(d, d, back - end - 0.17, IRON, 0, 0.03, (back + end + 0.17) / 2);
}
function grip(r: Rig) {
  r.box(0.03, 0.03, 0.17, IRON, 0, -0.16, 0.01).box(0.03, 0.09, 0.03, IRON, 0, -0.115, -0.06);
  r.push().move(0, -0.055, 0.136).rx(-0.23).box(0.1, 0.27, 0.12, dark, 0, -0.14).pop();
}
/** Stepped down from the receiver to the shoulder. */
function stock(r: Rig, from: number, to: number) {
  const step = from + (to - from) * 0.42;
  r.box(0.1, 0.11, step - from, wood, 0, -0.02, (from + step) / 2)
    .box(0.12, 0.2, to - 0.05 - step, wood, 0, -0.065, (step + to - 0.05) / 2)
    .box(0.13, 0.22, 0.05, dark, 0, -0.065, to - 0.025);
}
/** A glass tank whose paint goes down as it is fired, under a wooden lid with a hole to pour more in. */
function tank(r: Rig, w: number, h: number, d: number, y: number, z: number, c: string, fill: number) {
  const paint = h * Math.min(1, fill);
  r.up(w + 0.03, 0.035, d + 0.03, dark, 0, y, z);
  if (paint > 0) r.up(w, paint, d, c, 0, y + 0.035, z);
  if (paint < h) r.up(w - 0.004, h - paint, d - 0.004, glass, 0, y + 0.035 + paint, z);
  r.up(w + 0.03, 0.035, d + 0.03, wood, 0, y + 0.035 + h, z).up(w * 0.55, 0.004, d * 0.55, ink, 0, y + 0.07 + h, z);
}

function rifle(r: Rig, c: string, fill: number, kick: number) {
  barrel(r, RIFLE, 0.07, -0.42, c);
  r.box(0.13, 0.12, 0.3, wood, 0, 0, -0.37);
  grip(r);
  r.box(0.15, 0.17, 0.46, IRON, 0, 0, 0.01).box(0.05, 0.05, 0.05, ink, 0, 0.05, 0.255 + kick * 0.03);
  tank(r, 0.2, 0.17, 0.26, 0.09, -0.03, c, fill);
  stock(r, 0.24, HELD[RIFLE].stock);
}

/** A long hunting rifle. Its five shots stand in a rack on the left, clear of the brass spyglass on top. */
function sniper(r: Rig, c: string, left: number, kick: number) {
  barrel(r, SNIPER, 0.06, -0.66, c);
  r.box(0.12, 0.12, 0.5, wood, 0, -0.01, -0.45);
  r.box(0.09, 0.04, 0.42, dark, -0.12, 0, -0.01);
  for (let i = 0; i < Math.min(5, left); i++) r.up(0.065, 0.075, 0.06, c, -0.12, 0.02, (i - 2) * 0.08 - 0.01);
  grip(r);
  r.box(0.14, 0.16, 0.44, IRON, 0, 0, 0.02).box(0.1, 0.04, 0.04, ink, 0.11, 0.03, 0.14 + kick * 0.05);
  for (const z of [-0.12, 0.12]) r.box(0.05, 0.08, 0.05, IRON, 0, 0.12, z);
  r.box(0.13, 0.13, 0.1, brass, 0, 0.2, -0.27).box(0.09, 0.09, 0.4, dark, 0, 0.2, -0.02).box(0.12, 0.12, 0.1, brass, 0, 0.2, 0.22).box(0.08, 0.08, 0.01, lens, 0, 0.2, 0.275);
  stock(r, 0.24, HELD[SNIPER].stock);
}

function pistol(r: Rig, c: string, fill: number, kick: number) {
  barrel(r, PISTOL, 0.06, -0.18, c);
  grip(r);
  r.box(0.11, 0.07, 0.38, wood, 0, -0.045, 0).box(0.12, 0.09, 0.4, IRON, 0, 0.035, kick * 0.04);
  tank(r, 0.13, 0.1, 0.18, 0.08, -0.03, c, fill);
}

/** The widest barrel and the biggest tank. */
function machine(r: Rig, c: string, fill: number, kick: number) {
  const z = HELD[MACHINE].fore[2];
  barrel(r, MACHINE, 0.11, -0.54, c);
  r.box(0.1, 0.24, 0.1, dark, 0, -0.17, z).box(0.17, 0.16, 0.3, wood, 0, 0, -0.43);
  grip(r);
  r.box(0.2, 0.19, 0.58, IRON, 0, 0, 0.01).box(0.07, 0.07, 0.05, ink, 0, 0.04, 0.315 + kick * 0.03);
  tank(r, 0.29, 0.21, 0.38, 0.1, -0.04, c, fill);
  stock(r, 0.3, HELD[MACHINE].stock);
}

/** A stovepipe over the shoulder with a flared back, and the rocket's painted nose out of the front while it is loaded. */
function launcher(r: Rig, c: string, loaded: boolean, kick: number) {
  const end = -HELD[RPG].barrel, z = HELD[RPG].fore[2];
  if (loaded) r.box(0.07, 0.07, 0.06, cream, 0, 0.03, end + 0.03).box(0.13, 0.13, 0.16, c, 0, 0.03, end + 0.14);
  r.box(0.21, 0.21, 0.07, brass, 0, 0.03, -0.77).box(0.18, 0.18, 1.24, IRON, 0, 0.03, -0.12).box(0.2, 0.2, 0.2, c, 0, 0.03, -0.56);
  r.box(0.1, 0.22, 0.1, dark, 0, -0.15, z);
  grip(r);
  r.box(0.21, 0.21, 0.42, wood, 0, 0.03, 0.02).box(0.14, 0.08, 0.2, dark, 0, -0.1, 0.34);
  r.box(0.04, 0.12, 0.04, brass, -0.12, 0.13, -0.42);
  r.box(0.25, 0.25, 0.1, brass, 0, 0.03, 0.54 + kick * 0.03);
}

/** How Paintball's own guns look in a game that has others in their place, with what fills them in place of paint, and what is thrown in place of a grenade. */
export type Skin = Partial<Record<Gun, Model>> & { filling?: string; grenade?(r: Rig, c: string): void };
let worn: Skin | null = null;
/** Has every gun drawn from now on look as `skin` says, or as Paintball's do again. Gives back what it was. */
export function skin(next: Skin | null) { const was = worn; worn = next; return was; }
/** The one that is on. */
export const skinned = () => worn;

/** `ammo` is what is left in it, or full without. `kick` is 0 to 1, just fired. */
export function gunModel(r: Rig, gun: Gun, c: string, ammo: number = specOf(gun).hopper, kick = 0) {
  const fill = ammo / specOf(gun).hopper;
  const other = worn?.[gun];
  if (other) other(r, c, fill, ammo, kick);
  else if (isBrought(gun)) BROUGHT_MODELS.get(gun)?.(r, c, fill, ammo, kick);
  else if (gun === RIFLE) rifle(r, c, fill, kick);
  else if (gun === SNIPER) sniper(r, c, ammo, kick);
  else if (gun === PISTOL) pistol(r, c, fill, kick);
  else if (gun === MACHINE) machine(r, c, fill, kick);
  else launcher(r, c, ammo > 0, kick);
}
