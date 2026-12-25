// What everyone is told of each player besides where they are, as the bits of one number.
import type { Vec } from '../control.ts';
import { mm } from '../control.ts';
import type { Fighter } from './fighters.ts';

export const ALIVE = 1;
export const CROUCHED = 2;
export const RELOADING = 4;
export const SHIELDED = 8;
export const GROUNDED = 16;
export const CLIMBING = 32;
export const AWAY = 64;
/** Set for views in which they fired. */
export const FIRING = 128;
export const WADING = 256;

/** The bits that go for anyone still in. */
export function stateOf({ body, weapon, shield, fired }: Fighter): number {
  let bits = ALIVE;
  if (body.crouch) bits |= CROUCHED;
  if (weapon.reload) bits |= RELOADING;
  if (shield) bits |= SHIELDED;
  if (body.ground) bits |= GROUNDED;
  if (body.climb) bits |= CLIMBING;
  if (fired) bits |= FIRING;
  if (body.wade) bits |= WADING;
  return bits;
}
/** Somewhere, as it is sent: rounded, so that it is short. */
export const sent = (at: { x: number; y: number; z: number }): Vec => [mm(at.x), mm(at.y), mm(at.z)];
/** Where they stand and look, likewise. */
export const stance = ({
  body,
  yaw,
  pitch,
}: Fighter): [x: number, y: number, z: number, yaw: number, pitch: number] => [
  mm(body.x),
  mm(body.y),
  mm(body.z),
  mm(yaw),
  mm(pitch),
];
