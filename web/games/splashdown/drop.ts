// Riding the balloon, jumping and gliding down. The server and browsers both run this for every control, around Paintball's own step.
import * as K from '../paintball/protocol.ts';
import * as P from '../paintball/physics.ts';
import type { World } from '../paintball/world.ts';
import { clamp } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';
import { BEYOND, PACE, RIM, balloonAt, secondsOf, standAt, type Flight } from './flight.ts';

export type Aboard = { f: Flight; /** Which of STANDS. */ n: number; /** Ticks since it set off. */ t: number };
export type Jumper = P.Body & { aboard?: Aboard; /** On the way down. Their wings are out until they land, and no longer. */ drop?: true };

/** Over the island, with room to jump. */
export const canJump = (a: Aboard) => { const s = a.t * TICK * PACE; return s > BEYOND + 4 && s < secondsOf(a.f) * PACE - BEYOND - 4; };
/** Whether it has got so far that whoever is still in is tipped out. */
const over = (a: Aboard) => a.t * TICK * PACE >= secondsOf(a.f) * PACE - BEYOND - 8;
export function board(b: Jumper, f: Flight, n: number) {
  const at = standAt(f, n, 0);
  b.x = at.x; b.y = at.y; b.z = at.z; b.vx = b.vy = b.vz = 0; b.ground = true; b.aboard = { f, n, t: 0 }; delete b.drop; delete b.glide;
  return at.yaw;
}
/** Like physics.ts stepAndTrigger, which it calls once nobody is being carried. */
export const step: typeof P.stepAndTrigger = (w, body, m, k, wings, tick, drops) => {
  const b = body as Jumper, a = b.aboard;
  if (a) {
    const press = !!(k.b & K.JUMP) && !b.jumping;
    if (k.b & K.JUMP) b.jumping = true; else delete b.jumping;
    a.t++;
    const at = standAt(a.f, a.n, a.t * TICK);
    b.x = at.x; b.y = at.y; b.z = at.z; b.vx = b.vy = b.vz = 0; b.ground = true;
    if (press && canJump(a) || over(a)) leap(w, b, a, k);
    return false;
  }
  if (!b.drop) return P.stepAndTrigger(w, b, m, k, wings, tick, drops);
  // Nobody fires on the way down: hands are full of wing.
  b.glide = true;
  P.stepAndTrigger(w, b, m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.CROUCH) }, true, tick, false);
  if (b.ground || b.climb || b.wade) { delete b.drop; delete b.glide; }
  return false;
};
/** Over the rim and clear of the basket, with its pace and a push the way they look. */
function leap(w: World, b: Jumper, a: Aboard, k: K.Control) {
  const m = balloonAt(a.f, a.t * TICK), dx = b.x - m.x, dz = b.z - m.z, l = Math.hypot(dx, dz) || 1, hx = -Math.sin(m.yaw) * PACE, hz = -Math.cos(m.yaw) * PACE;
  delete b.aboard;
  b.drop = b.glide = true; b.ground = false;
  b.x = clamp(b.x + dx / l * 2.2, 1 - w.w / 2, w.w / 2 - 1); b.z = clamp(b.z + dz / l * 2.2, 1 - w.d / 2, w.d / 2 - 1); b.y += RIM;
  b.vx = hx - Math.sin(k.yaw) * 5; b.vz = hz - Math.cos(k.yaw) * 5; b.vy = 3;
}
