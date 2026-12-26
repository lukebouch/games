// A balloon as the browser draws it, which glides from one thing the server tells of it to the next.
import type { MeshLambertMaterial, Object3D } from 'three';
import { clamp, angle, lerp } from '../../../kit/math.ts';
import type { Spot } from '../parts.ts';
import { bags, type Bag } from './cloth.ts';
import { DESIGNS, fatOf } from './designs.ts';
import { SEATS } from './shape.ts';
import { EACH_ONE, WHO, type Stands } from './told.ts';

/** Someone in it, `r` to its right and `d` toward its back, and where that is on the field. */
type Aboard = { id: number; r: number; d: number; at: Spot & { vx: number; vz: number } };
export type Ship = Stands & {
  /** Its place among them. */ n: number;
  design: number;
  heat: number;
  gas: number;
  /** Its flags (told.ts). */ on: number;
  holes: number;
  flat: number;
  guest: number;
  who: Aboard[];
  vx: number;
  vy: number;
  vz: number;
  /** Its own light, and when that was last looked up. */ light: Float32Array;
  lit: number;
  /** How much of its flame shows in the cloth. */ glow: number;
  bag: readonly [near: Bag, far: Bag];
  /** The paint on it, as it was last put there. */ torn: readonly number[] | null;
  /** When the next piece of each noise is due. */ hum: number;
  hiss: number;
  creak: number;
  /** How fast it came down, and how far it leant, in the last frame. */ fell: number;
  lean: number;
  /** How small whoever odd is in it has made itself for whoever got in. */ low: number;
  /** When the next little balloon goes. */ next: number;
};

/** What the numbers of one are, from its first (Told.balloons). */
const X = 1;
const Y = 2;
const Z = 3;
const YAW = 4;
const LEAN_X = 5;
const LEAN_Z = 6;
const HEAT = 7;
const GAS = 8;
const FLAGS = 9;
const HOLES = 10;
const FLAT = 11;
const ALONG = 12;

/** One as told, whose numbers begin at `o`. */
export const newShip = (
  n: number,
  told: readonly number[],
  o: number,
  mat: MeshLambertMaterial,
  scene: Object3D,
): Ship => ({
  n,
  design: told[o],
  x: told[o + X],
  y: told[o + Y],
  z: told[o + Z],
  yaw: told[o + YAW],
  ax: told[o + LEAN_X],
  az: told[o + LEAN_Z],
  heat: told[o + HEAT],
  gas: told[o + GAS],
  on: told[o + FLAGS],
  holes: told[o + HOLES],
  flat: told[o + FLAT],
  guest: told[o + ALONG],
  who: Array.from({ length: SEATS }, () => ({ id: 0, r: 0, d: 0, at: { x: 0, y: 0, z: 0, vx: 0, vz: 0 } })),
  vx: 0,
  vy: 0,
  vz: 0,
  light: new Float32Array([0, 0, 0, 1]),
  lit: -9,
  glow: 0,
  bag: bags(DESIGNS[told[o]], fatOf(told[o]), mat, scene),
  torn: null,
  hum: 0,
  hiss: 0,
  creak: 1,
  fell: 0,
  lean: 0,
  low: 0,
  next: 2 + n * 3.3,
});
/** Two of the server's views, and how far it is from one to the other. */
export type Between = { from: readonly number[]; to: readonly number[]; share: number };
export function between<T extends { tick: number; told: readonly number[] }>(a: T, b: T, tick: number): Between {
  const share = b === a ? 0 : clamp((tick - a.tick) / (b.tick - a.tick || 1), 0, 1);
  return { from: a.told, to: b.told, share };
}
const mixed = ({ from, to, share }: Between, i: number) => lerp(from[i], to[i], share);
/** Puts it where it is then, unless it goes by your own controls. */
export function glide(s: Ship, o: number, moment: Between) {
  const { from, to, share } = moment;
  s.x = mixed(moment, o + X);
  s.y = mixed(moment, o + Y);
  s.z = mixed(moment, o + Z);
  s.yaw = from[o + YAW] + angle(to[o + YAW] - from[o + YAW]) * share;
  s.ax = mixed(moment, o + LEAN_X);
  s.az = mixed(moment, o + LEAN_Z);
  s.heat = mixed(moment, o + HEAT);
  s.gas = mixed(moment, o + GAS);
  s.on = from[o + FLAGS];
}
/** What the server alone knows of it. Whether it has just begun to go flat. */
export function hear(s: Ship, o: number, moment: Between): boolean {
  const { from } = moment;
  s.holes = from[o + HOLES];
  const falls = !s.flat && from[o + FLAT] > 0;
  s.flat = mixed(moment, o + FLAT);
  s.guest = from[o + ALONG];
  return falls;
}
/** Has everyone in it walk on to where they are in it then. */
export function walkAbout(s: Ship, o: number, { from, to, share }: Between, dt: number) {
  for (let i = 0; i < SEATS; i++) {
    const seat = s.who[i];
    const p = o + WHO + i * EACH_ONE;
    const id = from[p];
    const by = id && to[p] === id ? share : 0;
    if (seat.id !== id) {
      seat.id = id;
      seat.r = from[p + 1];
      seat.d = from[p + 2];
    }
    const r = lerp(from[p + 1], to[p + 1], by);
    const d = lerp(from[p + 2], to[p + 2], by);
    if (dt > 0) {
      seat.at.vx = (r - seat.r) / dt;
      seat.at.vz = (d - seat.d) / dt;
    }
    seat.r = r;
    seat.d = d;
  }
}
/** How fast it goes, from where it was a frame ago. */
export function gauge(s: Ship, x: number, y: number, z: number, dt: number) {
  if (Math.hypot(s.x - x, s.z - z) >= 4) return;
  const share = 1 - Math.exp(-dt * 6);
  s.vx += ((s.x - x) / dt - s.vx) * share;
  s.vy += ((s.y - y) / dt - s.vy) * share;
  s.vz += ((s.z - z) / dt - s.vz) * share;
}
