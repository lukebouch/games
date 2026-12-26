// What goes with any gun: how it steadies, fires and reloads, where in its spread a ball goes, how to lob one onto a
// spot, and what firing does to someone on wings. The server and browsers both run these, so that they agree.
import { eyeOf, type Body } from './body.ts';
import { MAX_PITCH, type Control } from './control.ts';
import { GRAVITY, MAX_RISE, SHOT_KICK } from './numbers.ts';
import type { World } from './world.ts';

/** A gun in hand. */
export type Weapon<Gun extends number = number> = {
  gun: Gun;
  ammo: number;
  /** Ticks until it can fire again, and until its hopper is full. */
  cool: number;
  reload: number;
  /** How far it may stray for how they stand, in radians. */
  loose: number;
  /** How many balls it holds, and how many ticks a reload takes. */
  hopper: number;
  refill: number;
  /** Balls left to refill it from. Without it they never run out. */
  spare?: number;
};
/** One nobody has fired yet. `still` is how far it strays for someone standing still. */
export const unfired = <Gun extends number>(
  gun: Gun,
  { hopper, reload }: { hopper: number; reload: number },
  still: number,
): Weapon<Gun> => ({ gun, ammo: hopper, cool: 0, reload: 0, loose: still, hopper, refill: reload });

/**
 * How far to either side a ball may stray, in radians, for someone still, on the move or in the air. Going slower than
 * `slow` is being still, and `zoomed` is what looking down it leaves of that, but in the air.
 */
export type Stray = { still: number; move: number; air: number; slow: number; zoomed: number };
/**
 * How far a ball may stray once they have held a gun like this for a while. One with less `sway` keeps less of what
 * moving adds, and a `scoped` one never strays while zoomed in and still.
 */
export function strayOf(b: Body, sway: number, scoped: boolean, zoom: boolean, stray: Stray): number {
  const { still } = stray;
  if (!b.ground || b.climb) return still + (stray.air - still) * sway;
  const isStill = Math.hypot(b.vx, b.vz) < stray.slow;
  if (scoped && isStill) return zoom ? 0 : still;
  return (isStill ? still : still + (stray.move - still) * sway) * (zoom ? stray.zoomed : 1);
}
/** A tick of holding a gun: it steadies towards straying by `to`, though looser is at once, and cools down. */
export function hold(m: Weapon, to: number, steady: number) {
  m.loose = m.loose - to < 0.0005 ? to : m.loose + (to - m.loose) * steady;
  if (m.cool > 0) m.cool--;
}
/** Loads a gun and fires it for a tick, one ball `every` so many. True if a ball leaves it now. Call after `hold`. */
export function pull(m: Weapon, every: number, isFiring: boolean, isReloading: boolean): boolean {
  if (m.reload > 0 && --m.reload === 0) {
    const n = Math.min(m.hopper - m.ammo, m.spare ?? Infinity);
    m.ammo += n;
    if (m.spare !== undefined) m.spare -= n;
  }
  const canLoad = m.spare !== 0;
  if (!m.reload && canLoad && m.ammo < m.hopper && (m.ammo === 0 || isReloading)) m.reload = m.refill;
  if (!isFiring || m.cool || m.reload || !m.ammo) return false;
  m.cool = every;
  if (--m.ammo === 0 && canLoad) m.reload = m.refill;
  return true;
}

/**
 * Which way a ball goes that strays by up to `spread` from there. Where in its spread depends only on who fired it and
 * on which control, so that browsers guess it exactly.
 */
export function strayed(yaw: number, pitch: number, id: number, seq: number, spread: number) {
  const seed = Math.imul(Math.imul(id + 77, 0x9e3779b1) ^ seq, 0x85ebca6b);
  const mixed = Math.imul(seed ^ (seed >>> 15), 0xc2b2ae35);
  const bits = (mixed ^ (mixed >>> 13)) >>> 0;
  return {
    yaw: yaw + ((bits & 0xffff) / 0xffff - 0.5) * 2 * spread,
    pitch: pitch + ((bits >>> 16) / 0xffff - 0.5) * 2 * spread,
  };
}

/** How fast something lobbed leaves, how hard it falls, and the lowest it can be pointed, in radians. */
export type Lobbed = { speed: number; gravity: number; least: number };
/**
 * Which way to look to lob a ball from an eye `dx`, `dy`, `dz` short of where it should come down, on the high arc, or
 * null if it can't reach.
 */
export function lobTo({ speed, gravity, least }: Lobbed, dx: number, dy: number, dz: number) {
  const d = Math.hypot(dx, dz);
  const v2 = speed * speed;
  const disc = v2 * v2 - gravity * (gravity * d * d + 2 * dy * v2);
  if (disc < 0) return null;
  const pitch = Math.min(MAX_PITCH, Math.atan2(v2 + Math.sqrt(disc), gravity * d));
  return pitch < least ? null : { yaw: Math.atan2(-dx, -dz), pitch };
}

/**
 * Recoil pushes someone gliding opposite to where they fire: down lifts, ahead slows, behind speeds up, up drops.
 * `lift` is how hard their gun does.
 */
export function recoil(w: World, b: Body, k: Control, lift: number) {
  const kick = SHOT_KICK * lift;
  const along = Math.cos(k.pitch);
  b.vx += Math.sin(k.yaw) * along * kick;
  b.vz += Math.cos(k.yaw) * along * kick;
  const up = -Math.sin(k.pitch) * kick;
  if (up < 0) {
    b.vy += up;
    return;
  }
  // Leave a faster jump alone and allow room to coast to a stop below the sky.
  const limit = Math.min(MAX_RISE * lift, Math.sqrt(2 * GRAVITY * Math.max(0, w.ceiling - eyeOf(b))));
  if (b.vy < limit) b.vy = Math.min(limit, b.vy + up);
}
