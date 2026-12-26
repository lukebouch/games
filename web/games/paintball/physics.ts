// What the guns do, and how whoever carries one runs. How bodies move and balls fly is the engine's (engine/body.ts,
// engine/ball.ts).
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { baseAt, cast, type World } from '../../engine/world.ts';
import { eyeOf, newBody as body, step as walk, type Body as Moving } from '../../engine/body.ts';
import type { Ball as Flying } from '../../engine/ball.ts';

export * from '../../engine/body.ts';
export * from '../../engine/ball.ts';

export type Ball = Flying;
/** Somebody on the field. */
export type Body = Moving;
export const newBody: (x: number, y: number, z: number, side?: number) => Body = body;
/** One tick on foot, on a ladder or in the air, at the pace of the gun they carry, or with none if it is null. */
export const step = (w: World, b: Body, k: K.Control, gun: G.Gun | null = G.RIFLE, wings = false, tick?: number) =>
  walk(w, b, k, gun === null ? G.BARE_PACE : G.specOf(gun).pace, wings, tick);

/**
 * The gun they came in with: ticks until it can fire again, and until its hopper is full. `loose` is how far it may
 * stray for how they stand. `hopper` and `refill` are how many balls it holds and how many ticks a reload takes. `down`
 * is where it lies while they have put it down.
 */
export type Weapon = {
  gun: G.Gun;
  ammo: number;
  cool: number;
  reload: number;
  loose: number;
  hopper: number;
  refill: number;
  down?: [x: number, y: number, z: number];
};
export const newWeapon = (gun: G.Gun = G.RIFLE): Weapon => ({
  gun,
  ammo: G.specOf(gun).hopper,
  cool: 0,
  reload: 0,
  loose: G.LOOSE.still,
  hopper: G.specOf(gun).hopper,
  refill: G.specOf(gun).reload,
});
/** Whether something is a gun, rather than thrown or placed. */
export const isGun = (i: G.Item): i is G.Gun => i < G.GRENADE;
/** How far a ball may stray once they have held this for a while. */
export function looseOf(b: Body, gun: G.Gun, zoom: boolean): number {
  const L = G.LOOSE;
  // A light gun keeps less of what moving adds.
  const { sway } = G.specOf(gun);
  const moved = (l: number) => L.still + (l - L.still) * sway;
  if (!b.ground || b.climb) return moved(L.air);
  const still = Math.hypot(b.vx, b.vz) < G.STILL;
  if (gun === G.SNIPER && still) return zoom ? 0 : L.still;
  return (still ? L.still : moved(L.move)) * (zoom ? G.ZOOM_STEADY : 1);
}
/** How far a ball fired now may stray. */
export const spreadOf = (m: Weapon) => m.loose * G.specOf(m.gun).tight;
/** Runs the gun for one tick. True if a ball leaves it now, and then `fire` makes the ball. Call after step(). */
export function trigger(m: Weapon, k: K.Control, b: Body): boolean {
  const to = looseOf(b, m.gun, !!(k.b & K.ZOOM) && !m.reload && isGun(K.itemOf(k)));
  m.loose = m.loose - to < 0.0005 ? to : m.loose + (to - m.loose) * G.STEADY;
  if (m.cool > 0) m.cool--;
  const item = K.itemOf(k);
  const g = G.specOf(m.gun);
  if (m.reload > 0 && --m.reload === 0) m.ammo = m.hopper;
  if (!m.reload && !m.down && m.ammo < m.hopper && (m.ammo === 0 || k.b & K.RELOAD)) m.reload = m.refill;
  if (!(k.b & K.FIRE) || !isGun(item) || m.down || m.cool || m.reload || !m.ammo) return false;
  m.cool = g.fire;
  if (--m.ammo === 0) m.reload = m.refill;
  return true;
}

/** Whether they are near enough their gun, lying where they put it, to pick it up. */
export const reaches = (b: Body, m: Weapon) =>
  !!m.down && Math.hypot(b.x - m.down[0], b.z - m.down[2]) < G.GUN_REACH && Math.abs(b.y - m.down[1]) < 1.5;
/**
 * DROP puts their gun down at their feet, or picks it up again if they are by it. Anywhere else it does nothing. Their
 * own base gives them another (see stepAndTrigger).
 */
function putDown(w: World, b: Body, m: Weapon) {
  if (!m.down) {
    const floor = cast(w, b.x, b.y + 0.5, b.z, 0, -1, 0, 40);
    m.down = [b.x, floor ? floor.y : b.y, b.z];
    m.reload = 0;
  } else if (reaches(b, m)) delete m.down;
}

/**
 * Shared by the match, local prediction and replay of unacknowledged inputs. `drops` is whether a gun may be put down,
 * as in Capture the Flag.
 */
export function stepAndTrigger(
  w: World,
  b: Body,
  m: Weapon,
  k: K.Control,
  wings: boolean,
  tick?: number,
  drops = false,
): boolean {
  if (drops && k.b & K.DROP) putDown(w, b, m);
  step(w, b, k, m.down ? null : m.gun, wings, tick);
  // Their own base hands them a new gun, full, and the one they put down is gone.
  if (m.down && b.side >= 0 && baseAt(w, b.x, b.y, b.z)?.side === b.side) {
    delete m.down;
    m.ammo = m.hopper;
    m.reload = 0;
    m.cool = 0;
  }
  if (!trigger(m, k, b)) return false;
  if (b.glide) {
    // Recoil pushes them opposite to where they fire: down lifts, ahead slows, behind speeds up, up drops.
    const kick = G.SHOT_KICK * G.specOf(m.gun).lift;
    const cp = Math.cos(k.pitch);
    b.vx += Math.sin(k.yaw) * cp * kick;
    b.vz += Math.cos(k.yaw) * cp * kick;
    const up = -Math.sin(k.pitch) * kick;
    if (up < 0) {
      b.vy += up;
    } else {
      // Leave a faster jump alone and allow room to coast to a stop below the sky.
      const limit = Math.min(
        G.MAX_RISE * G.specOf(m.gun).lift,
        Math.sqrt(2 * G.GRAVITY * Math.max(0, w.ceiling - eyeOf(b))),
      );
      if (b.vy < limit) b.vy = Math.min(limit, b.vy + up);
    }
  }
  return true;
}

/** A ball of a gun's at a place, going that way. */
export function ballOf(gun: G.Gun, x: number, y: number, z: number, vx: number, vy: number, vz: number): Ball {
  const { life, gravity } = G.specOf(gun);
  return { x, y, z, vx, vy, vz, t: life, g: gravity };
}
/**
 * A ball from a player's eye. Where in its spread it goes depends only on who fired it and on which control, so the
 * browser guesses it exactly.
 */
export function fire(b: Body, m: Weapon, k: K.Control, id: number, seq: number): Ball {
  return shot(b.x, eyeOf(b), b.z, k.yaw, k.pitch, id, seq, m.gun, spreadOf(m));
}
/** A ball from anywhere, spread by `id` and `seq`. */
export function shot(
  x: number,
  y: number,
  z: number,
  yaw0: number,
  pitch0: number,
  id: number,
  seq: number,
  gun: G.Gun,
  spread = 0,
): Ball {
  const { speed } = G.specOf(gun);
  // A rocket is only ever lobbed.
  if (gun === G.RPG) pitch0 = Math.max(pitch0, G.ROCKET_PITCH);
  const n = Math.imul(Math.imul(id + 77, 0x9e3779b1) ^ seq, 0x85ebca6b);
  const m = Math.imul(n ^ (n >>> 15), 0xc2b2ae35);
  const r = (m ^ (m >>> 13)) >>> 0;
  const yaw = yaw0 + ((r & 0xffff) / 0xffff - 0.5) * 2 * spread;
  const pitch = pitch0 + ((r >>> 16) / 0xffff - 0.5) * 2 * spread;
  const c = Math.cos(pitch) * speed;
  return ballOf(gun, x, y, z, -Math.sin(yaw) * c, Math.sin(pitch) * speed, -Math.cos(yaw) * c);
}
/**
 * Which way to look to lob a rocket from an eye `dx`, `dy`, `dz` short of where it should come down, on the high arc,
 * or null if it can't reach.
 */
export function lob(dx: number, dy: number, dz: number): { yaw: number; pitch: number } | null {
  const { speed: v, gravity: g } = G.specOf(G.RPG);
  const d = Math.hypot(dx, dz);
  const v2 = v * v;
  const disc = v2 * v2 - g * (g * d * d + 2 * dy * v2);
  if (disc < 0) return null;
  const pitch = Math.min(K.MAX_PITCH, Math.atan2(v2 + Math.sqrt(disc), g * d));
  return pitch < G.ROCKET_PITCH ? null : { yaw: Math.atan2(-dx, -dz), pitch };
}
