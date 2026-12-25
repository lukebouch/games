// Sums that go with any gun: where in its spread a ball goes, how to lob one onto a spot, and what firing does to
// someone on wings. The server and browsers both run these, so that they agree.
import { eyeOf, type Body } from './body.ts';
import { MAX_PITCH, type Control } from './control.ts';
import { GRAVITY, MAX_RISE, SHOT_KICK } from './numbers.ts';
import type { World } from './world.ts';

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
