// What is the same for whoever has been taken off their feet, whatever took them: water, wind or snow. The server and
// browsers both run it.
import { FIRE, JUMP, USE, ZOOM, type Control } from '../fight/messages.ts';
import type { Jumper } from '../jumper.ts';

/** They let go of all that they were getting about by. */
export function lose(b: Jumper) {
  delete b.swim;
  delete b.glide;
  delete b.line;
  delete b.rail;
  delete b.mount;
  delete b.perch;
}
/** Remembers whether Jump is down, so that holding it is one press. */
export function heldJump(b: Jumper, k: Control) {
  if (k.b & JUMP) b.jumping = true;
  else delete b.jumping;
}
/** The same control from someone who can't lift a gun. */
export const unarmed = (k: Control): Control => ({ ...k, b: k.b & ~(FIRE | USE | ZOOM) });

const way = { x: 0, z: 0 };
/** Which way they struggle, no longer than 1. The same object every time. */
export function struggle(k: Control): { readonly x: number; readonly z: number } {
  const sin = Math.sin(k.yaw);
  const cos = Math.cos(k.yaw);
  const long = Math.max(1, Math.sqrt(k.side * k.side + k.fwd * k.fwd));
  way.x = (cos * k.side - sin * k.fwd) / long;
  way.z = (-sin * k.side - cos * k.fwd) / long;
  return way;
}
