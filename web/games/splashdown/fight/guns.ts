// What the water guns do. How bodies move and balls fly is the engine's (engine/body.ts, engine/ball.ts).
import * as G from './numbers.ts';
import * as K from './messages.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import { eyeOf, step, type Body as Moving } from '../../../engine/body.ts';
import type { Ball as Flying } from '../../../engine/ball.ts';

export * from '../../../engine/body.ts';
export * from '../../../engine/ball.ts';

/** A ball from a gun. */
export type Ball = Flying<G.GunSpec>;
/** Somebody on the field. */
export type Body = Moving & {
  /** Something has steadied their hands, so that paint strays CALM_HANDS times as far. */ calm?: true;
};
/**
 * The gun in hand: ticks until it can fire again, and until its hopper is full. `loose` is how far it may stray for how
 * they stand. `hopper` and `refill` are how many balls it holds and how many ticks a reload takes.
 */
export type Weapon = {
  gun: G.Gun;
  ammo: number;
  cool: number;
  reload: number;
  loose: number;
  hopper: number;
  refill: number;
  /** Balls left to refill it from. Without it they never run out. */ spare?: number;
  /** Made of gold: it holds more and refills faster. */ gold?: true;
  /** Every gun they carry, this one among them as it was when it was last drawn. Never changed in place, as browsers keep what they were sent. */ bag?: readonly Held[];
};
/** A gun being carried, whether or not it is in hand. */
export type Held = {
  gun: G.Gun;
  ammo: number;
  spare: number;
  cool: number;
  hopper: number;
  refill: number;
  gold?: true;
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
/** Ticks before a gun just drawn can be fired. */
export const DRAW = G.ticks(0.3);
/** The one in hand, as it is now. */
export const inHand = (m: Weapon): Held => ({
  gun: m.gun,
  ammo: m.ammo,
  spare: m.spare ?? 0,
  cool: m.cool,
  hopper: m.hopper,
  refill: m.refill,
  ...(m.gold ? { gold: true as const } : {}),
});
/** All they carry as it is now, in the order of its slots. */
export const bagOf = (m: Weapon): readonly Held[] => m.bag?.map(h => (h.gun === m.gun ? inHand(m) : h)) ?? [];
/** Puts one of the guns in `bag` in hand. A reload under way is given up. */
export function draw(m: Weapon, bag: readonly Held[], gun: G.Gun) {
  const h = bag.find(h => h.gun === gun)!;
  m.bag = bag;
  m.gun = h.gun;
  m.ammo = h.ammo;
  m.spare = h.spare;
  m.hopper = h.hopper;
  m.refill = h.refill;
  m.reload = 0;
  m.cool = Math.max(DRAW, h.cool);
  m.loose = G.LOOSE.still;
  if (h.gold) m.gold = true;
  else delete m.gold;
}
/** Whether something is a gun, rather than thrown or placed. */
export const isGun = (i: G.Item): i is G.Gun => i < G.GRENADE || (i >= G.ODD && i < G.THING);
/** How far a ball may stray once they have held this for a while. */
export function looseOf(b: Body, gun: G.Gun, zoom: boolean): number {
  const L = G.LOOSE;
  const k = b.calm ? G.CALM_HANDS : 1;
  // A light gun keeps less of what moving adds.
  const { sway } = G.specOf(gun);
  const moved = (l: number) => L.still + (l - L.still) * sway;
  if (!b.ground || b.climb) return moved(L.air) * k;
  const still = Math.hypot(b.vx, b.vz) < G.STILL;
  if (gun === G.SNIPER && still) return zoom ? 0 : L.still * k;
  return (still ? L.still : moved(L.move)) * (zoom ? G.ZOOM_STEADY : 1) * k;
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
  if (m.reload > 0 && --m.reload === 0) {
    const n = Math.min(m.hopper - m.ammo, m.spare ?? Infinity);
    m.ammo += n;
    if (m.spare !== undefined) m.spare -= n;
  }
  if (!m.reload && m.spare !== 0 && m.ammo < m.hopper && (m.ammo === 0 || k.b & K.RELOAD)) m.reload = m.refill;
  if (!(k.b & K.FIRE) || !isGun(item) || m.cool || m.reload || !m.ammo) return false;
  m.cool = g.fire;
  if (--m.ammo === 0 && m.spare !== 0) m.reload = m.refill;
  return true;
}

/**
 * On foot, or flying on `wings`. Shared by the match, local prediction and replay of unacknowledged inputs. True if a
 * ball leaves their gun.
 */
export function stepAndTrigger(w: World, b: Body, m: Weapon, k: K.Control, wings: boolean, tick?: number): boolean {
  step(w, b, k, 1, wings, tick);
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

/**
 * A ball of a gun's at a place, going that way. That of an odd gun is rounded as it is sent, so that it goes the same
 * for whoever fired it, for the server and for everyone watching, however long it flies.
 */
export function ballOf(gun: G.Gun, x: number, y: number, z: number, vx: number, vy: number, vz: number): Ball {
  const as = G.specOf(gun);
  const ball: Ball = { x, y, z, vx, vy, vz, t: as.life, g: as.gravity };
  if (!G.isOdd(gun)) return ball;
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) ball[k] = K.mm(ball[k]);
  ball.as = as;
  if (as.hops) ball.hops = as.hops.n;
  return ball;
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
  // A balloon is only ever lobbed.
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
 * How far up to look to hit something `d` metres off and `up` metres higher with an odd gun, by its low arc, and how
 * many seconds that takes. As near as it gets if that is out of reach, and null for the rest, which shoot straight.
 */
export function arc(gun: G.Gun, d: number, up: number): { pitch: number; t: number } | null {
  if (!G.isOdd(gun)) return null;
  const { speed: v, gravity: g, drift } = G.specOf(gun);
  // Slowed by the air, it gets there late or never.
  if (drift)
    return {
      pitch: Math.atan2(up, Math.max(0.5, d)),
      t: (Math.log(Math.max(0.05, 1 - (d * drift.by) / (v * TICK))) / Math.log(1 - drift.by)) * TICK,
    };
  const x = Math.max(0.5, d);
  const v2 = v * v;
  const disc = Math.max(0, v2 * v2 - g * (g * x * x + 2 * up * v2));
  const pitch = Math.atan2(v2 - Math.sqrt(disc), g * x);
  return { pitch, t: x / (v * Math.cos(pitch)) };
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
